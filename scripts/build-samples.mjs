#!/usr/bin/env node
/**
 * Tải mẫu thu thật có giấy phép mở (VSCO-2-CE CC0, Salamander Grand Piano CC-BY 3.0, OpenAIR CC-BY)
 * và chuyển đổi bằng ffmpeg sang .webm (Opus 96kbps) + .m4a (AAC) gọn nhẹ (< 15 MB tổng).
 */
import { execFileSync } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import ffmpegPath from "ffmpeg-static";

const ROOT = resolve(process.cwd());
const CACHE = join(ROOT, ".cache", "raw-samples");
const OUT = join(ROOT, "public", "samples");

if (!ffmpegPath) throw new Error("ffmpeg-static binary not found");

const NOTE_MAP = { C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, F: 5, "F#": 6, Gb: 6, G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11 };
const NAMES = ["C", "Cs", "D", "Ds", "E", "F", "Fs", "G", "Gs", "A", "As", "B"];

function noteToMidi(name) {
  const m = /^([A-Ga-g][#b]?)(-?\d+)$/.exec(name.trim());
  if (!m) return null;
  const pc = NOTE_MAP[m[1][0].toUpperCase() + m[1].slice(1)];
  return pc === undefined ? null : (Number(m[2]) + 1) * 12 + pc;
}

function midiToFileNote(midi) {
  const oct = Math.floor(midi / 12) - 1;
  return `${NAMES[midi % 12]}${oct}`;
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { "User-Agent": "Violit-Sample-Builder/1.0" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function download(url, dest) {
  if (existsSync(dest) && statSync(dest).size > 256) return dest;
  mkdirSync(join(dest, ".."), { recursive: true });
  const res = await fetch(url, { headers: { "User-Agent": "Violit-Sample-Builder/1.0" } });
  if (!res.ok || !res.body) throw new Error(`Download failed ${res.status}: ${url}`);
  await pipeline(res.body, createWriteStream(dest));
  return dest;
}

function runFfmpeg(args) {
  execFileSync(ffmpegPath, ["-y", "-hide_banner", "-loglevel", "error", ...args], { stdio: "inherit" });
}

function transcodeInstrument(srcPath, outBase, { maxDur = 3.2, fadeOut = 0.25, normalize = true, isStereo = false }) {
  mkdirSync(join(outBase, ".."), { recursive: true });
  const channels = isStereo ? "2" : "1";
  const filters = [
    "silenceremove=start_periods=1:start_duration=0:start_threshold=-50dB",
    `atrim=0:${maxDur}`,
    `afade=t=out:st=${Math.max(0.05, maxDur - fadeOut)}:d=${fadeOut}`,
    ...(normalize ? ["loudnorm=I=-16:TP=-1.5:LRA=11"] : []),
  ].join(",");

  runFfmpeg(["-i", srcPath, "-vn", "-ac", channels, "-ar", "48000", "-af", filters, "-c:a", "libopus", "-b:a", "96k", `${outBase}.webm`]);
  runFfmpeg(["-i", srcPath, "-vn", "-ac", channels, "-ar", "48000", "-af", filters, "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", `${outBase}.m4a`]);
}

function transcodeIR(srcPath, outBase, { maxDur, bFormat = false }) {
  mkdirSync(join(outBase, ".."), { recursive: true });
  const filters = [
    ...(bFormat ? ["pan=stereo|c0=c0+0.65*c1|c1=c0-0.65*c1"] : []),
    `atrim=0:${maxDur}`,
    `afade=t=out:st=${Math.max(0.1, maxDur - 0.35)}:d=0.35`,
    "volume=-6dB",
  ].join(",");

  runFfmpeg(["-i", srcPath, "-vn", "-ac", "2", "-ar", "48000", "-af", filters, "-c:a", "libopus", "-b:a", "96k", `${outBase}.webm`]);
  runFfmpeg(["-i", srcPath, "-vn", "-ac", "2", "-ar", "48000", "-af", filters, "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", `${outBase}.m4a`]);
}

function pickMinorThirdSet(entries, minMidi, maxMidi) {
  // Nhóm theo midi, ưu tiên khoảng cách ~3 bán cung
  const byMidi = new Map();
  for (const e of entries) {
    if (e.midi < minMidi || e.midi > maxMidi) continue;
    if (!byMidi.has(e.midi)) byMidi.set(e.midi, []);
    byMidi.get(e.midi).push(e);
  }
  const avail = [...byMidi.keys()].sort((a, b) => a - b);
  const picked = [];
  let last = -999;
  for (const m of avail) {
    if (m - last >= 3 || m === avail[avail.length - 1]) {
      picked.push(m);
      last = m;
    }
  }
  return picked.flatMap((m) => byMidi.get(m));
}

async function buildViolin(manifest) {
  console.log("🎻 Building Violin (VSCO-2-CE Solo Violin, CC0)...");
  const baseRaw = "https://raw.githubusercontent.com/sgossner/VSCO-2-CE/master/Strings/Solo%20Violin";
  const vibList = await fetchJson("https://api.github.com/repos/sgossner/VSCO-2-CE/contents/Strings/Solo%20Violin/Arco%20Vib");
  const spicList = await fetchJson("https://api.github.com/repos/sgossner/VSCO-2-CE/contents/Strings/Solo%20Violin/spic");
  const pizzList = await fetchJson("https://api.github.com/repos/sgossner/VSCO-2-CE/contents/Strings/Solo%20Violin/Pizz");

  const susEntries = [];
  for (const f of vibList) {
    const m = /^LLVln_ArcoVib_([A-G]#?\d+)_(p|f)\.wav$/i.exec(f.name);
    if (!m) continue;
    const midi = noteToMidi(m[1]);
    if (midi) susEntries.push({ midi, dyn: m[2].toLowerCase(), art: "sus", name: f.name, url: `${baseRaw}/Arco%20Vib/${encodeURIComponent(f.name)}` });
  }
  for (const e of pickMinorThirdSet(susEntries, 55, 100)) {
    const raw = await download(e.url, join(CACHE, "violin", e.name));
    const key = `${midiToFileNote(e.midi)}_${e.dyn}`;
    transcodeInstrument(raw, join(OUT, "violin", key), { maxDur: 3.0, fadeOut: 0.25 });
    manifest.instruments.violin.push({ midi: e.midi, note: midiToFileNote(e.midi), dyn: e.dyn, art: "sus", key, dur: 3.0, loopStart: 0.45, loopEnd: 2.3 });
  }

  // Staccato (spic) - lấy 1 lớp mỗi quãng 3 cung
  const spicEntries = [];
  for (const f of spicList) {
    const m = /^LLVln_spic_([A-G]#?\d+)_v2_rr1\.wav$/i.exec(f.name);
    if (!m) continue;
    const midi = noteToMidi(m[1]);
    if (midi) spicEntries.push({ midi, dyn: "f", art: "stac", name: f.name, url: `${baseRaw}/spic/${encodeURIComponent(f.name)}` });
  }
  for (const e of pickMinorThirdSet(spicEntries, 55, 96)) {
    const raw = await download(e.url, join(CACHE, "violin", e.name));
    const key = `${midiToFileNote(e.midi)}_stac`;
    transcodeInstrument(raw, join(OUT, "violin", key), { maxDur: 0.75, fadeOut: 0.12 });
    manifest.instruments.violin.push({ midi: e.midi, note: midiToFileNote(e.midi), dyn: "f", art: "stac", key, dur: 0.75 });
  }

  // Pizzicato - lấy 1 lớp mỗi quãng 3 cung
  const pizzEntries = [];
  for (const f of pizzList) {
    const m = /^LLVln_Pizz_([A-G]#?\d+)_f_RR1\.wav$/i.exec(f.name);
    if (!m) continue;
    const midi = noteToMidi(m[1]);
    if (midi) pizzEntries.push({ midi, dyn: "f", art: "pizz", name: f.name, url: `${baseRaw}/Pizz/${encodeURIComponent(f.name)}` });
  }
  for (const e of pickMinorThirdSet(pizzEntries, 55, 93)) {
    const raw = await download(e.url, join(CACHE, "violin", e.name));
    const key = `${midiToFileNote(e.midi)}_pizz`;
    transcodeInstrument(raw, join(OUT, "violin", key), { maxDur: 0.9, fadeOut: 0.15 });
    manifest.instruments.violin.push({ midi: e.midi, note: midiToFileNote(e.midi), dyn: "f", art: "pizz", key, dur: 0.9 });
  }
}

async function buildCello(manifest) {
  console.log("🎻 Building Cello (VSCO-2-CE Cello Section, CC0)...");
  const baseRaw = "https://raw.githubusercontent.com/sgossner/VSCO-2-CE/master/Strings/Cello%20Section/susvib";
  const list = await fetchJson("https://api.github.com/repos/sgossner/VSCO-2-CE/contents/Strings/Cello%20Section/susvib");
  const entries = [];
  for (const f of list) {
    const m = /^susvib_([A-G]#?\d+)_(v1|v3)_1\.wav$/i.exec(f.name);
    if (!m) continue;
    const midi = noteToMidi(m[1]);
    const dyn = m[2] === "v1" ? "p" : "f";
    if (midi) entries.push({ midi, dyn, art: "sus", name: f.name, url: `${baseRaw}/${encodeURIComponent(f.name)}` });
  }
  for (const e of pickMinorThirdSet(entries, 36, 69)) {
    const raw = await download(e.url, join(CACHE, "cello", e.name));
    const key = `${midiToFileNote(e.midi)}_${e.dyn}`;
    transcodeInstrument(raw, join(OUT, "cello", key), { maxDur: 3.0, fadeOut: 0.25 });
    manifest.instruments.cello.push({ midi: e.midi, note: midiToFileNote(e.midi), dyn: e.dyn, art: "sus", key, dur: 3.0, loopStart: 0.5, loopEnd: 2.3 });
  }
}

async function buildPiano(manifest) {
  console.log("🎹 Building Piano (Salamander Grand Piano, CC-BY 3.0)...");
  const baseRaw = "https://raw.githubusercontent.com/sfzinstruments/SalamanderGrandPiano/master/Samples";
  const list = await fetchJson("https://api.github.com/repos/sfzinstruments/SalamanderGrandPiano/contents/Samples");
  const entries = [];
  for (const f of list) {
    const m = /^([A-G]#?\d+)v(4|12)\.flac$/i.exec(f.name);
    if (!m) continue;
    const midi = noteToMidi(m[1]);
    const dyn = m[2] === "4" ? "p" : "f";
    if (midi) entries.push({ midi, dyn, art: "sus", name: f.name, url: `${baseRaw}/${encodeURIComponent(f.name)}` });
  }
  for (const e of pickMinorThirdSet(entries, 36, 96)) {
    const raw = await download(e.url, join(CACHE, "piano", e.name));
    const key = `${midiToFileNote(e.midi)}_${e.dyn}`;
    transcodeInstrument(raw, join(OUT, "piano", key), { maxDur: 2.6, fadeOut: 0.35, isStereo: false });
    manifest.instruments.piano.push({ midi: e.midi, note: midiToFileNote(e.midi), dyn: e.dyn, art: "sus", key, dur: 2.6 });
  }
}

async function buildWoodblock(manifest) {
  console.log("🪵 Building Woodblock metronome (VSCO-2-CE Temple Block, CC0)...");
  const baseRaw = "https://raw.githubusercontent.com/sgossner/VSCO-2-CE/master/Percussion";
  for (const [type, file] of [
    ["accent", "TB_hit_C5_v4_rr1.wav"],
    ["normal", "TB_hit_G4_v4_rr1.wav"],
  ]) {
    const raw = await download(`${baseRaw}/${file}`, join(CACHE, "woodblock", file));
    transcodeInstrument(raw, join(OUT, "woodblock", type), { maxDur: 0.35, fadeOut: 0.08 });
    manifest.instruments.woodblock.push({ key: type, dur: 0.35 });
  }
}

async function buildIRs(manifest) {
  console.log("🏛️ Building Reverb Impulse Responses (OpenAIR, CC-BY)...");
  const specs = [
    {
      id: "practice",
      nameVi: "Phòng tập",
      nameEn: "Practice room",
      url: "https://webfiles.york.ac.uk/OPENAIR/IRs/dixon-studio-theatre-university-york/b-format/r1_rir_bformat.wav",
      maxDur: 0.85,
      bFormat: true,
    },
    {
      id: "hall",
      nameVi: "Phòng hòa nhạc",
      nameEn: "Concert hall",
      url: "https://webfiles.york.ac.uk/OPENAIR/IRs/central-hall-university-york/b-format/ir_centre_stalls.wav",
      maxDur: 1.85,
      bFormat: true,
    },
    {
      id: "cathedral",
      nameVi: "Nhà thờ",
      nameEn: "Cathedral",
      url: "https://webfiles.york.ac.uk/OPENAIR/IRs/york-minster/stereo/minster1_000_ortf_48k.wav",
      maxDur: 3.1,
      bFormat: false,
    },
  ];
  for (const s of specs) {
    const raw = await download(s.url, join(CACHE, "ir", `${s.id}.wav`));
    transcodeIR(raw, join(OUT, "ir", s.id), { maxDur: s.maxDur, bFormat: s.bFormat });
    manifest.irs.push({ id: s.id, nameVi: s.nameVi, nameEn: s.nameEn, dur: s.maxDur });
  }
}

function dirSize(dir) {
  let total = 0;
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, f.name);
    total += f.isDirectory() ? dirSize(p) : statSync(p).size;
  }
  return total;
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const manifest = {
    version: 1,
    instruments: { violin: [], cello: [], piano: [], woodblock: [] },
    irs: [],
  };

  await buildViolin(manifest);
  await buildCello(manifest);
  await buildPiano(manifest);
  await buildWoodblock(manifest);
  await buildIRs(manifest);

  writeFileSync(join(OUT, "manifest.json"), JSON.stringify(manifest, null, 2));

  const licenses = `# Audio Sample & Impulse Response Credits

All bundled audio samples and acoustic impulse responses in \`public/samples/\` are derived from openly licensed recordings permitting redistribution in web applications:

1. **Solo Violin, Cello Section & Temple Block (Metronome)**
   - Source: **VSCO 2 Community Edition (Versilian Studios)** — \`https://github.com/sgossner/VSCO-2-CE\`
   - License: **CC0 1.0 Universal (Public Domain)**

2. **Acoustic Grand Piano**
   - Source: **Salamander Grand Piano V3** by **Alexander Holm** — \`https://github.com/sfzinstruments/SalamanderGrandPiano\`
   - License: **CC-BY 3.0 Unported** (\`https://creativecommons.org/licenses/by/3.0/\`)

3. **Room Impulse Responses (Practice Room, Concert Hall, Cathedral)**
   - Source: **OpenAIR (Open Acoustic Impulse Response Library)**, University of York — \`https://webfiles.york.ac.uk/OPENAIR/IRs/\`
     - Practice room: Dixon Studio Theatre, University of York
     - Concert hall: Central Hall, University of York
     - Cathedral: York Minster (ORTF stereo)
   - License: **CC-BY 4.0 / CC-BY** (University of York & OpenAIR contributors)
`;
  writeFileSync(join(OUT, "LICENSES.md"), licenses);

  const bytes = dirSize(OUT);
  console.log(`\n✅ Done! Total public/samples size: ${(bytes / (1024 * 1024)).toFixed(2)} MB`);
  for (const sub of ["violin", "cello", "piano", "woodblock", "ir"]) {
    const p = join(OUT, sub);
    if (existsSync(p)) console.log(`   - ${sub}: ${(dirSize(p) / (1024 * 1024)).toFixed(2)} MB`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

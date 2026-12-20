/**
 * Chuyển đổi Song nội bộ sang chuẩn MusicXML 3.1 (score-partwise)
 * để tải về hoặc hiển thị với OpenSheetMusicDisplay / phần mềm ký âm.
 */
import type { Song } from "@/content/songs";
import { parseSeq } from "@/lib/music";

function escXml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function splitNote(n: string): { step: string; alter: number; octave: number } | null {
  const m = /^([A-G])(#|b)?(\d)$/.exec(n.trim());
  if (!m) return null;
  return { step: m[1], alter: m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0, octave: Number(m[3]) };
}

function durType(beats: number): { type: string; dot: boolean; divisions: number } {
  const div = Math.max(1, Math.round(beats * 4));
  if (beats >= 4) return { type: "whole", dot: false, divisions: div };
  if (beats >= 3) return { type: "half", dot: true, divisions: div };
  if (beats >= 2) return { type: "half", dot: false, divisions: div };
  if (beats >= 1.5) return { type: "quarter", dot: true, divisions: div };
  if (beats >= 1) return { type: "quarter", dot: false, divisions: div };
  if (beats >= 0.75) return { type: "eighth", dot: true, divisions: div };
  if (beats >= 0.5) return { type: "eighth", dot: false, divisions: div };
  return { type: "16th", dot: false, divisions: div };
}

export function songToMusicXML(song: Song): string {
  const measuresXml = song.measures
    .map((m, idx) => {
      const attrs =
        idx === 0
          ? `<attributes>
          <divisions>4</divisions>
          <key><fifths>0</fifths></key>
          <time><beats>${song.beatsPerBar}</beats><beat-type>4</beat-type></time>
          <clef><sign>G</sign><line>2</line></clef>
        </attributes>
        <direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${song.bpm}</per-minute></metronome></direction-type></direction>`
          : "";
      const notesXml = parseSeq(m.n)
        .map((ev) => {
          const dt = durType(ev.beats);
          if (!ev.note) {
            return `<note><rest/><duration>${dt.divisions}</duration><type>${dt.type}</type>${dt.dot ? "<dot/>" : ""}</note>`;
          }
          const p = splitNote(ev.note);
          if (!p) return "";
          const acc = p.alter === 1 ? "<accidental>sharp</accidental>" : p.alter === -1 ? "<accidental>flat</accidental>" : "";
          return `<note>
          <pitch><step>${p.step}</step>${p.alter ? `<alter>${p.alter}</alter>` : ""}<octave>${p.octave}</octave></pitch>
          <duration>${dt.divisions}</duration>
          <type>${dt.type}</type>${dt.dot ? "<dot/>" : ""}${acc}
        </note>`;
        })
        .join("\n        ");
      return `      <measure number="${idx + 1}">
        ${attrs}
        ${notesXml}
      </measure>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1">
  <work><work-title>${escXml(song.title)}</work-title></work>
  <identification><creator type="composer">${escXml(song.composer)}</creator></identification>
  <part-list>
    <score-part id="P1"><part-name>Violin</part-name></score-part>
  </part-list>
  <part id="P1">
${measuresXml}
  </part>
</score-partwise>`;
}

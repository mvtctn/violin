/** Đo độ trễ từ lúc máy phát tiếng gõ tới lúc micro nghe lại, để chấm nhịp đúng trên từng thiết bị. */

/** Vị trí tiếng gõ trong đoạn thu: mẫu đầu tiên vượt hẳn nền nhiễu ngay trước đó. -1 nếu không nghe thấy. */
export function clickOnset(buf: Float32Array, noiseEnd: number): number {
  let floor = 0;
  for (let i = 0; i < noiseEnd; i++) floor = Math.max(floor, Math.abs(buf[i]));
  const gate = Math.max(0.006, floor * 3);
  for (let i = noiseEnd; i < buf.length; i++) if (Math.abs(buf[i]) > gate) return i;
  return -1;
}

/** Lấy trung vị khi đủ lần nghe và các lần khớp nhau; phòng ồn hoặc đeo tai nghe thì trả null. */
export function settleDelay(values: number[]): number | null {
  if (values.length < 4) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = s[s.length >> 1];
  return s.filter((v) => Math.abs(v - mid) <= 0.012).length >= Math.ceil(s.length * 0.6) ? mid : null;
}

/** Trả về giây trễ cả vòng loa → micro, null khi không đo được. Lỗi quyền micro được ném ra ngoài. */
export async function measureRoundTrip(clicks = 7): Promise<number | null> {
  const { audio, click, makeBus } = await import("./engine");
  const c = audio();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  const src = c.createMediaStreamSource(stream);
  const an = c.createAnalyser();
  an.fftSize = 32768;
  src.connect(an);
  const bus = makeBus(1.6, 0, undefined, 0);
  const buf = new Float32Array(an.fftSize);
  const span = an.fftSize / c.sampleRate;
  const wait = (sec: number) => new Promise((r) => setTimeout(r, Math.max(0, sec * 1000)));
  const got: number[] = [];
  try {
    await wait(0.4); // micro vừa bật thường có tiếng lụp bụp
    for (let k = 0; k < clicks; k++) {
      const at = c.currentTime + 0.12;
      click(bus, at, true);
      const listen = Math.min(0.5, span - 0.14);
      await wait(at + listen - c.currentTime);
      an.getFloatTimeDomainData(buf);
      const t0 = c.currentTime - span;
      const from = Math.floor((at - t0 - 0.01) * c.sampleRate);
      if (from < c.sampleRate * 0.02) continue; // hẹn giờ của trình duyệt trễ quá, bỏ lần này
      const i = clickOnset(buf, from);
      if (i >= 0) got.push(t0 + i / c.sampleRate - at);
      await wait(0.12);
    }
  } finally {
    stream.getTracks().forEach((t) => t.stop());
    src.disconnect();
    an.disconnect();
    bus.disconnect();
  }
  return settleDelay(got);
}

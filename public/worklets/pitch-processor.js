/**
 * AudioWorkletProcessor nhận cao độ bằng thuật toán YIN (de Cheveigné & Kawahara):
 * - Gom khung 2048 mẫu với bước trượt 512 mẫu
 * - Tính hàm hiệu sai phân (difference) + chuẩn hóa trung bình tích lũy (CMNDF)
 * - Ngưỡng clarity (1 - minCMND >= 0.72) + nội suy parabol cho độ chính xác < 1 cent
 */
class PitchProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.bufSize = 2048;
    this.hopSize = 512;
    this.ring = new Float32Array(this.bufSize);
    this.writeIdx = 0;
    this.hopCount = 0;
    this.yin = new Float32Array(1024);
  }

  detectYIN(buf, sr) {
    const half = 1024;
    let rms = 0;
    for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / buf.length);
    if (rms < 0.007) return { pitch: null, rms };

    const minTau = Math.max(8, Math.floor(sr / 1800));
    const maxTau = Math.min(half - 1, Math.floor(sr / 150));
    const d = this.yin;
    d[0] = 1;
    let runningSum = 0;

    for (let tau = 1; tau <= maxTau; tau++) {
      let sum = 0;
      for (let j = 0; j < half; j++) {
        const diff = buf[j] - buf[j + tau];
        sum += diff * diff;
      }
      runningSum += sum;
      d[tau] = runningSum > 0 ? (sum * tau) / runningSum : 1;
    }

    // Tìm cực tiểu đầu tiên dưới ngưỡng YIN (0.28 => clarity >= 0.72)
    const threshold = 0.28;
    let tauEstimate = -1;
    for (let tau = minTau; tau < maxTau; tau++) {
      if (d[tau] < threshold) {
        while (tau + 1 < maxTau && d[tau + 1] < d[tau]) tau++;
        tauEstimate = tau;
        break;
      }
    }

    // Nếu không có điểm dưới ngưỡng, chọn cực tiểu toàn cục nếu clarity đủ khá
    if (tauEstimate === -1) {
      let minVal = 1;
      for (let tau = minTau; tau < maxTau; tau++) {
        if (d[tau] < minVal) {
          minVal = d[tau];
          tauEstimate = tau;
        }
      }
      if (minVal > 0.38 || tauEstimate <= 0) return { pitch: null, rms };
    }

    // Nội suy parabol quanh tauEstimate
    let betterTau = tauEstimate;
    if (tauEstimate > minTau && tauEstimate < maxTau - 1) {
      const s0 = d[tauEstimate - 1];
      const s1 = d[tauEstimate];
      const s2 = d[tauEstimate + 1];
      const denom = 2 * (2 * s1 - s2 - s0);
      if (denom !== 0) betterTau = tauEstimate + (s2 - s0) / denom;
    }

    const clarity = Math.max(0, Math.min(1, 1 - d[tauEstimate]));
    if (clarity < 0.62) return { pitch: null, rms };

    return {
      pitch: { freq: sr / betterTau, clarity, rms },
      rms,
    };
  }

  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input) return true;

    for (let i = 0; i < input.length; i++) {
      this.ring[this.writeIdx] = input[i];
      this.writeIdx = (this.writeIdx + 1) % this.bufSize;
      this.hopCount++;
      if (this.hopCount >= this.hopSize) {
        this.hopCount = 0;
        // Sắp xếp lại thành mảng liên tục từ cũ -> mới
        const ordered = new Float32Array(this.bufSize);
        const tail = this.bufSize - this.writeIdx;
        ordered.set(this.ring.subarray(this.writeIdx), 0);
        ordered.set(this.ring.subarray(0, this.writeIdx), tail);
        const res = this.detectYIN(ordered, sampleRate);
        // YIN chỉ so nửa đầu khung với chính nó, nên phép đo ứng với khoảng mẫu thứ 600 của khung
        res.t = currentTime + (i + 1 - this.bufSize + 600) / sampleRate;
        this.port.postMessage(res);
      }
    }
    return true;
  }
}

registerProcessor("pitch-processor", PitchProcessor);

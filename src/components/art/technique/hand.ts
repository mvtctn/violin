import * as THREE from "three";
import { cone, meshSdf, paint, smin, type Sdf, type Vec } from "./mesh";

/**
 * Bàn tay có xương: mô tả theo tay trái (gốc ở cổ tay, +Y về phía ngón, +Z là mu bàn tay, +X là phía ngón cái);
 * tay phải là ảnh gương qua trục X. Lưới dựng một lần từ các khối bo tròn rồi gắn vào 17 xương.
 */
type Digit = { base: Vec; len: [number, number, number]; r: [number, number, number, number]; splay: number; couple: number };
const FINGERS: Digit[] = [
  { base: [2.7, 8.4, 0], len: [4.2, 2.6, 2.0], r: [0.95, 0.83, 0.76, 0.64], splay: 0.16, couple: 0.6 },
  { base: [0.85, 8.9, 0.22], len: [4.6, 2.9, 2.1], r: [0.98, 0.85, 0.78, 0.66], splay: 0.02, couple: 0.6 },
  { base: [-1.0, 8.5, 0.12], len: [4.3, 2.7, 2.1], r: [0.94, 0.81, 0.74, 0.62], splay: -0.13, couple: 0.6 },
  { base: [-2.7, 7.6, -0.15], len: [3.5, 2.1, 1.9], r: [0.84, 0.71, 0.64, 0.55], splay: -0.32, couple: 0.6 },
];
const THUMB: Digit = { base: [2.0, 2.0, -0.7], len: [3.5, 2.9, 2.3], r: [1.4, 0.98, 0.88, 0.7], splay: 0.85, couple: 0.7 };
const DIGITS = [...FINGERS, THUMB];
export const TIP_R = DIGITS.map((d) => d.r[3]);

const restDir = (d: Digit) => new THREE.Vector3(Math.sin(d.splay), Math.cos(d.splay), 0);

/** Lưới của tay trái ở tư thế xòe, kèm chỉ số xương và trọng số. */
function buildGeometry() {
  type Part = { sdf: Sdf; bone: number; digit: number };
  const parts: Part[] = [];
  const wrist: Vec = [0, 0, 0];
  // Xương bàn tay
  const palm: Sdf[] = FINGERS.map((d) => cone([d.base[0] * 0.55, 1.2, -0.1], d.base, 1.25, d.r[0] * 1.12));
  palm.push(cone([-1.6, 1.6, -0.5], [-2.3, 5.6, -0.5], 1.25, 1.0));
  const arm = cone([0, -9, 0], wrist, 2.75, 2.15);
  DIGITS.forEach((d, i) => {
    const dir = restDir(d);
    let a = new THREE.Vector3(...d.base);
    d.len.forEach((l, k) => {
      const b = a.clone().addScaledVector(dir, l);
      parts.push({ sdf: cone(a.toArray() as Vec, b.toArray() as Vec, d.r[k], d.r[k + 1]), bone: 1 + i * 3 + k, digit: i });
      a = b;
    });
  });
  const palmAt: Sdf = (x, y, z) => {
    let v = 1e9;
    for (const s of palm) v = smin(v, s(x, y, z), 0.9);
    // Bẹt theo chiều dày
    return v + Math.max(0, Math.abs(z) - 1.0) * 0.35;
  };
  const sdf: Sdf = (x, y, z) => {
    const core = smin(palmAt(x, y, z), arm(x, y, z + (y < 0 ? -y * 0.02 : 0)), 2.2);
    let all = core;
    for (let i = 0; i < DIGITS.length; i++) {
      let f = 1e9;
      for (let k = 0; k < 3; k++) f = smin(f, parts[i * 3 + k].sdf(x, y, z), 0.25);
      all = smin(all, f, i === 4 ? 1.4 : 0.55);
    }
    return all;
  };
  const g = meshSdf(sdf, [-7, -9.5, -3.6], [10.4, 19.6, 3.6], 0.3);
  const p = g.getAttribute("position");
  const si = new Uint16Array(p.count * 4);
  const sw = new Float32Array(p.count * 4);
  for (let v = 0; v < p.count; v++) {
    const x = p.getX(v), y = p.getY(v), z = p.getZ(v);
    // Ngón gần nhất; đỉnh chỉ theo xương của ngón đó và bàn tay
    let near = 0;
    let best = 1e9;
    for (const q of parts) {
      const d = q.sdf(x, y, z);
      if (d < best) {
        best = d;
        near = q.digit;
      }
    }
    const list: [number, number][] = [
      [0, palmAt(x, y, z)],
      [16, arm(x, y, z)],
      ...parts.filter((q) => q.digit === near).map((q): [number, number] => [q.bone, q.sdf(x, y, z)]),
    ];
    list.sort((a, b) => a[1] - b[1]);
    let sum = 0;
    const w = list.slice(0, 4).map(([, d]) => {
      const k = Math.exp(-(d - list[0][1]) * 4.5);
      sum += k;
      return k;
    });
    for (let k = 0; k < 4; k++) {
      si[v * 4 + k] = list[k][0];
      sw[v * 4 + k] = w[k] / sum;
    }
  }
  g.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4));
  g.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4));
  // Đầu ngón và khớp hồng hơn một chút như da thật
  const tips = DIGITS.map((d) => new THREE.Vector3(...d.base).addScaledVector(restDir(d), d.len[0] + d.len[1] + d.len[2]));
  const joints = FINGERS.flatMap((d) => [
    new THREE.Vector3(...d.base).setZ(1),
    new THREE.Vector3(...d.base).addScaledVector(restDir(d), d.len[0]).setZ(0.8),
  ]);
  const skin = new THREE.Color(SKIN), warm = new THREE.Color("#e58a72");
  const at = new THREE.Vector3();
  paint(g, (x, y, z, c) => {
    at.set(x, y, z);
    let k = 0;
    for (const t of tips) k = Math.max(k, 0.55 * Math.exp(-(at.distanceTo(t) ** 2) / 1.6));
    for (const t of joints) k = Math.max(k, 0.3 * Math.exp(-(at.distanceTo(t) ** 2) / 0.7));
    c.copy(skin).lerp(warm, k);
  });
  return g;
}
export const SKIN = "#eba77c";

function mirror(g: THREE.BufferGeometry) {
  const m = g.clone();
  for (const name of ["position", "normal"]) {
    const a = m.getAttribute(name);
    for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i));
  }
  const idx = m.getIndex()!;
  for (let i = 0; i < idx.count; i += 3) {
    const b = idx.getX(i + 1);
    idx.setX(i + 1, idx.getX(i + 2));
    idx.setX(i + 2, b);
  }
  return m;
}

let cached: [THREE.BufferGeometry, THREE.BufferGeometry] | null = null;

export type DigitTarget = {
  /** Tâm đầu ngón (chưa cộng bán kính thịt ngón) trong hệ thế giới */
  tip: THREE.Vector3;
  /** Hướng khớp ngón gồ lên */
  pole: THREE.Vector3;
};

const frame = (y: THREE.Vector3, z: THREE.Vector3, o: THREE.Vector3, out: THREE.Matrix4) => {
  const x = new THREE.Vector3().crossVectors(y, z);
  return out.makeBasis(x, y, z).setPosition(o);
};

export class Hand {
  readonly mesh: THREE.SkinnedMesh;
  readonly group = new THREE.Group();
  /** Vị trí các khớp của lần giải gần nhất: [ngón][gốc, giữa, ngoài, đầu] */
  readonly joints: THREE.Vector3[][] = DIGITS.map(() => [0, 1, 2, 3].map(() => new THREE.Vector3()));
  private bones: THREE.Bone[] = [];
  private rest: THREE.Matrix4[] = [];
  private nails: { mesh: THREE.Mesh; local: THREE.Matrix4; bone: number }[] = [];
  private sign: number;

  constructor(side: "left" | "right", material: THREE.Material, nailMaterial: THREE.Material) {
    if (!cached) {
      const g = buildGeometry();
      cached = [g, mirror(g)];
    }
    this.sign = side === "left" ? 1 : -1;
    const s = this.sign;
    this.mesh = new THREE.SkinnedMesh(cached[side === "left" ? 0 : 1], material);
    this.rest = Array.from({ length: 17 }, () => new THREE.Matrix4());
    DIGITS.forEach((d, i) => {
      const dir = restDir(d);
      dir.x *= s;
      const a = new THREE.Vector3(d.base[0] * s, d.base[1], d.base[2]);
      d.len.forEach((l, k) => {
        frame(dir, new THREE.Vector3(0, 0, 1), a, this.rest[1 + i * 3 + k]);
        a.addScaledVector(dir, l);
      });
    });
    for (let i = 0; i < 17; i++) {
      const b = new THREE.Bone();
      b.matrixAutoUpdate = false;
      b.matrixWorldAutoUpdate = false;
      this.bones.push(b);
    }
    this.mesh.bind(new THREE.Skeleton(this.bones, this.rest.map((m) => m.clone().invert())), new THREE.Matrix4());
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.group.add(this.mesh);
    DIGITS.forEach((d, i) => {
      const nail = new THREE.Mesh(NAIL, nailMaterial);
      const r = d.r[3];
      nail.matrixAutoUpdate = false;
      const local = new THREE.Matrix4()
        .makeTranslation(0, d.len[2] - r * 0.1, r * 0.72)
        .multiply(new THREE.Matrix4().makeRotationX(-0.14))
        .multiply(new THREE.Matrix4().makeScale(r * 0.6, r * 0.82, r * 0.34));
      this.nails.push({ mesh: nail, local, bone: 1 + i * 3 + 2 });
      this.group.add(nail);
    });
  }

  /** Gốc của một ngón khi bàn tay ở ma trận `palm`. */
  basePoint(digit: number, palm: THREE.Matrix4, out = new THREE.Vector3()) {
    const b = DIGITS[digit].base;
    return out.set(b[0] * this.sign, b[1], b[2]).applyMatrix4(palm);
  }

  /** Đặt bàn tay; mỗi ngón tự gập sao cho đầu ngón tới đúng đích. */
  pose(palm: THREE.Matrix4, elbow: THREE.Vector3, targets: DigitTarget[]) {
    this.bones[0].matrixWorld.copy(palm);
    const wrist = new THREE.Vector3().setFromMatrixPosition(palm);
    const up = new THREE.Vector3().setFromMatrixColumn(palm, 2);
    const fore = new THREE.Vector3().subVectors(wrist, elbow).normalize();
    up.addScaledVector(fore, -up.dot(fore)).normalize();
    frame(fore, up, wrist, this.bones[16].matrixWorld);

    DIGITS.forEach((d, i) => {
      const o = this.basePoint(i, palm);
      const { tip, pole } = targets[i];
      const e1 = new THREE.Vector3().subVectors(tip, o);
      const [l0, l1, l2] = d.len;
      const max = l0 + l1 + l2;
      const dist = Math.min(e1.length(), max * 0.999);
      e1.normalize();
      const e2 = pole.clone().addScaledVector(e1, -pole.dot(e1)).normalize();
      const reach = (c: number): [number, number] => {
        const a1 = -c, a2 = -c * (1 + d.couple);
        return [l0 + l1 * Math.cos(a1) + l2 * Math.cos(a2), l1 * Math.sin(a1) + l2 * Math.sin(a2)];
      };
      let lo = 0, hi = 2.05;
      for (let k = 0; k < 22; k++) {
        const c = (lo + hi) / 2;
        if (Math.hypot(...reach(c)) > dist) lo = c;
        else hi = c;
      }
      const curl = (lo + hi) / 2;
      const [ex, ey] = reach(curl);
      const start = -Math.atan2(ey, ex);
      const at = o.clone();
      d.len.forEach((l, k) => {
        const a = start - (k === 0 ? 0 : k === 1 ? curl : curl * (1 + d.couple));
        const dir = e1.clone().multiplyScalar(Math.cos(a)).addScaledVector(e2, Math.sin(a));
        const dorsal = e1.clone().multiplyScalar(-Math.sin(a)).addScaledVector(e2, Math.cos(a));
        frame(dir, dorsal, at, this.bones[1 + i * 3 + k].matrixWorld);
        this.joints[i][k].copy(at);
        at.addScaledVector(dir, l);
      });
      this.joints[i][3].copy(at);
    });
    for (const n of this.nails) n.mesh.matrix.multiplyMatrices(this.bones[n.bone].matrixWorld, n.local);
    for (const n of this.nails) n.mesh.matrixWorldNeedsUpdate = true;
  }
}
const NAIL = new THREE.SphereGeometry(1, 14, 10);

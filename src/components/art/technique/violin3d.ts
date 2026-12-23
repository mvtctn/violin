import * as THREE from "three";
import { FHOLE, VIOLIN_BODY } from "../Violin";
import { cone, meshSdf, SoftTube, type Vec } from "./mesh";
import { HAIR_LEN, STRING_LEN } from "./motion";

/**
 * Violin và vĩ 3D đúng kích thước thật (cm). Hệ trục của đàn: x sang phía dây Mi, y về cuộn đàn, z ra khỏi mặt đàn;
 * gốc ở chân ngựa đàn. Đường viền thân, lỗ F lấy từ hình vẽ 2D ở Violin.tsx.
 */
const PX = 0.0844;
const Y0 = 523;
const ARCH = 1.55;

const BRIDGE_X = [-1.68, -0.57, 0.57, 1.68];
const NUT_X = [-0.84, -0.28, 0.28, 0.84];
const BRIDGE_Z = [4.42, 4.78, 4.78, 4.42];
const NUT_Z = [1.52, 1.62, 1.62, 1.52];

/** Điểm trên dây i, cách ngựa đàn y; i có thể lẻ (giữa hai dây). */
export function stringAt(i: number, y: number, out = new THREE.Vector3()) {
  const a = Math.min(2, Math.max(0, Math.floor(i)));
  const f = i - a;
  const k = y / STRING_LEN;
  const at = (t: number[]) => t[a] + (t[a + 1] - t[a]) * f;
  return out.set(at(BRIDGE_X) + (at(NUT_X) - at(BRIDGE_X)) * k, y, at(BRIDGE_Z) + (at(NUT_Z) - at(BRIDGE_Z)) * k);
}
/** Độ dốc (rad) của vĩ khi nằm trên mặt phẳng dây i. */
export function planeAngle(i: number) {
  const s01 = 0.34, s12 = 0;
  const at = [s01 + 0.13, (s01 + s12) / 2, -(s01 + s12) / 2, -s01 - 0.13];
  const a = Math.min(2, Math.max(0, Math.floor(i)));
  return at[a] + (at[a + 1] - at[a]) * (i - a);
}
/** Mặt bàn phím ngay dưới dây i tại y. */
export function boardGap(y: number) {
  return 0.2 + 0.4 * (1 - y / STRING_LEN);
}

function outline(count: number) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", "path");
  el.setAttribute("d", VIOLIN_BODY);
  const len = el.getTotalLength();
  return Array.from({ length: count }, (_, i) => {
    const p = el.getPointAtLength((i / count) * len);
    return new THREE.Vector2((p.x - 150) * PX, (Y0 - p.y) * PX);
  });
}

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  draw(el.getContext("2d")!);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Vân gỗ: nhiều sợi mảnh, đậm nhạt ngẫu nhiên nhưng cố định. */
function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}
const TEX = { x: 14, y: 280, w: 272, h: 446 };

function topTexture() {
  const k = 4;
  return canvasTexture(TEX.w * k, TEX.h * k, (c) => {
    c.scale(k, k);
    c.translate(-TEX.x, -TEX.y);
    const g = c.createRadialGradient(150, 500, 20, 150, 500, 230);
    g.addColorStop(0, "#e2933c");
    g.addColorStop(0.55, "#c96a20");
    g.addColorStop(1, "#8a340f");
    c.fillStyle = g;
    c.fillRect(0, 270, 300, 470);
    const r = rng(11);
    for (let x = 14; x < 288; x += 1.1 + r() * 1.5) {
      c.strokeStyle = `rgba(70,22,4,${0.08 + r() * 0.2})`;
      c.lineWidth = 0.35 + r() * 0.5;
      c.beginPath();
      c.moveTo(x, 280);
      c.bezierCurveTo(x + r() * 2 - 1, 420, x + r() * 2 - 1, 580, x + r() * 2 - 1, 730);
      c.stroke();
    }
    const body = new Path2D(VIOLIN_BODY);
    c.save();
    c.clip(body);
    c.strokeStyle = "rgba(60,16,3,.55)";
    c.lineWidth = 7;
    c.stroke(body);
    for (const [w, col] of [[17.5, "#1d0a04"], [15.5, "#e9c891"], [13.6, "#1d0a04"]] as const) {
      c.lineWidth = w;
      c.strokeStyle = col;
      c.stroke(body);
    }
    c.lineWidth = 11.8;
    c.strokeStyle = "#a3481a";
    c.stroke(body);
    c.restore();
    const f = new Path2D(FHOLE);
    for (const s of [1, -1]) {
      c.save();
      c.translate(150 - s * 44, 482);
      c.scale(s, 1);
      c.lineCap = "round";
      c.strokeStyle = "#5a1f08";
      c.lineWidth = 7;
      c.stroke(f);
      c.strokeStyle = "#0b0302";
      c.lineWidth = 5;
      c.stroke(f);
      c.fillStyle = "#0b0302";
      for (const [x, y] of [[0, -1], [8, 93]]) {
        c.beginPath();
        c.arc(x, y, 5, 0, 7);
        c.fill();
      }
      c.lineWidth = 1.6;
      c.stroke(new Path2D("M-7,46 l11,-3"));
      c.restore();
    }
  });
}

/** Gỗ phong vân lửa cho hông, lưng và cần đàn. */
function mapleTexture() {
  const t = canvasTexture(512, 512, (c) => {
    c.fillStyle = "#b5561d";
    c.fillRect(0, 0, 512, 512);
    const r = rng(5);
    for (let x = -20; x < 530; x += 9 + r() * 14) {
      c.strokeStyle = r() > 0.5 ? `rgba(240,160,80,${0.12 + r() * 0.22})` : `rgba(70,22,5,${0.12 + r() * 0.25})`;
      c.lineWidth = 4 + r() * 9;
      c.beginPath();
      c.moveTo(x, 0);
      c.bezierCurveTo(x + r() * 26 - 13, 170, x + r() * 26 - 13, 340, x + r() * 20 - 10, 512);
      c.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Tấm mặt/lưng cong vòm: các vành đồng tâm co dần về sống đàn. */
function plate(pts: THREE.Vector2[], arch: number, up: boolean) {
  const rings = 14;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const top = Math.max(...pts.map((p) => p.y)), bot = Math.min(...pts.map((p) => p.y));
  for (let i = 0; i <= rings; i++) {
    const k = i / rings;
    // Lòng máng nông sát mép rồi mới vồng lên
    const z = arch * (k * k * (3 - 2 * k)) - 0.12 * Math.sin(Math.min(1, k * 5) * Math.PI);
    for (const p of pts) {
      const cy = Math.min(top - 6, Math.max(bot + 7, p.y));
      const x = p.x * (1 - k), y = p.y + (cy - p.y) * k;
      pos.push(x, y, up ? z : -z);
      uv.push((x / PX + 150 - TEX.x) / TEX.w, 1 - (Y0 - y / PX - TEX.y) / TEX.h);
    }
  }
  const n = pts.length;
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < n; j++) {
      const a = i * n + j, b = i * n + ((j + 1) % n), c = a + n, d = b + n;
      if (up) idx.push(a, c, b, b, c, d);
      else idx.push(a, b, c, b, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Khối quét theo trục y: mỗi mặt cắt là một đa giác kín (x, z). */
function loft(sections: { y: number; pts: [number, number][] }[]) {
  const n = sections[0].pts.length;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  sections.forEach((s, i) => s.pts.forEach(([x, z], j) => {
    pos.push(x, s.y, z);
    uv.push(j / n, i / sections.length);
  }));
  for (let i = 0; i < sections.length - 1; i++)
    for (let j = 0; j < n; j++) {
      const a = i * n + j, b = i * n + ((j + 1) % n), c = a + n, d = b + n;
      idx.push(a, c, b, b, c, d);
    }
  for (const [i, f] of [[0, false], [sections.length - 1, true]] as const) {
    const c = pos.length / 3;
    const s = sections[i];
    const m = s.pts.reduce((q, p) => [q[0] + p[0] / n, q[1] + p[1] / n], [0, 0]);
    pos.push(m[0], s.y, m[1]);
    uv.push(0.5, 0.5);
    for (let j = 0; j < n; j++) {
      const a = i * n + j, b = i * n + ((j + 1) % n);
      if (f) idx.push(a, c, b);
      else idx.push(a, b, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  const out = smoothNormals(flat);
  return out;
}

/** Gộp pháp tuyến ở các mặt gần phẳng nhau, giữ cạnh sắc. */
function smoothNormals(g: THREE.BufferGeometry, limit = 0.75) {
  const p = g.getAttribute("position"), n = g.getAttribute("normal");
  const map = new Map<string, number[]>();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    const l = map.get(key);
    if (l) l.push(i);
    else map.set(key, [i]);
  }
  const src = (n.array as Float32Array).slice();
  for (const l of map.values())
    for (const i of l) {
      let x = 0, y = 0, z = 0;
      for (const j of l) {
        const d = src[i * 3] * src[j * 3] + src[i * 3 + 1] * src[j * 3 + 1] + src[i * 3 + 2] * src[j * 3 + 2];
        if (d < limit) continue;
        x += src[j * 3];
        y += src[j * 3 + 1];
        z += src[j * 3 + 2];
      }
      const len = Math.hypot(x, y, z) || 1;
      n.setXYZ(i, x / len, y / len, z / len);
    }
  return g;
}

const mesh = (g: THREE.BufferGeometry, m: THREE.Material, shadow = true) => {
  const o = new THREE.Mesh(g, m);
  o.castShadow = shadow;
  o.receiveShadow = true;
  return o;
};

export type Materials = ReturnType<typeof makeMaterials>;
export function makeMaterials() {
  const maple = mapleTexture();
  return {
    top: new THREE.MeshPhysicalMaterial({ map: topTexture(), roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.22, envMapIntensity: 0.7 }),
    maple: new THREE.MeshPhysicalMaterial({ map: maple, roughness: 0.42, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
    edge: new THREE.MeshPhysicalMaterial({ color: "#8a3a12", roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
    ebony: new THREE.MeshPhysicalMaterial({ color: "#0f0b09", roughness: 0.55, specularIntensity: 0.45, envMapIntensity: 0.6 }),
    bridge: new THREE.MeshStandardMaterial({ color: "#e6c48a", roughness: 0.62 }),
    ivory: new THREE.MeshStandardMaterial({ color: "#efe3c8", roughness: 0.5 }),
    metal: new THREE.MeshStandardMaterial({ color: "#dcdce2", roughness: 0.24, metalness: 0.95 }),
    gold: new THREE.MeshStandardMaterial({ color: "#d9a650", roughness: 0.3, metalness: 0.9 }),
    stick: new THREE.MeshPhysicalMaterial({ color: "#8e3f17", roughness: 0.35, clearcoat: 0.9, clearcoatRoughness: 0.15 }),
    hair: new THREE.MeshStandardMaterial({ color: "#fbf4e4", roughness: 0.7, side: THREE.DoubleSide, emissive: "#b8ab90", emissiveIntensity: 0.55 }),
    pearl: new THREE.MeshPhysicalMaterial({ color: "#eaf6ff", roughness: 0.18, iridescence: 1, iridescenceIOR: 1.6, clearcoat: 1 }),
    leather: new THREE.MeshStandardMaterial({ color: "#2a1d16", roughness: 0.85 }),
  };
}

function bridgeGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-2.05, 0);
  s.lineTo(-1.15, 0);
  s.quadraticCurveTo(-0.95, 0.62, -0.45, 0.72);
  s.quadraticCurveTo(0, 0.86, 0.45, 0.72);
  s.quadraticCurveTo(0.95, 0.62, 1.15, 0);
  s.lineTo(2.05, 0);
  s.lineTo(2.0, 0.42);
  s.quadraticCurveTo(1.62, 0.75, 1.75, 1.25);
  s.quadraticCurveTo(2.15, 1.7, 1.98, 2.75);
  s.quadraticCurveTo(1.1, 3.28, 0, 3.32);
  s.quadraticCurveTo(-1.1, 3.28, -1.98, 2.75);
  s.quadraticCurveTo(-2.15, 1.7, -1.75, 1.25);
  s.quadraticCurveTo(-1.62, 0.75, -2.0, 0.42);
  const heart = new THREE.Path();
  heart.moveTo(0, 1.2);
  heart.bezierCurveTo(-0.2, 1.45, -0.55, 1.5, -0.5, 1.8);
  heart.bezierCurveTo(-0.45, 2.08, -0.08, 2.05, 0, 1.82);
  heart.bezierCurveTo(0.08, 2.05, 0.45, 2.08, 0.5, 1.8);
  heart.bezierCurveTo(0.55, 1.5, 0.2, 1.45, 0, 1.2);
  s.holes.push(heart);
  for (const k of [-1, 1]) {
    const h = new THREE.Path();
    h.absellipse(k * 1.22, 1.62, 0.3, 0.42, 0, Math.PI * 2, true, 0);
    s.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 14 });
  // Mặt phẳng (x, y) của hình → (x, z) của đàn
  g.rotateX(Math.PI / 2);
  g.translate(0, 0.15, ARCH - 0.12);
  return g;
}

const GOLD = new THREE.Color("#ffc65c");
const TEAL = new THREE.Color("#5df0d0");

export class Violin3D {
  readonly group = new THREE.Group();
  private strings: { tube: SoftTube; veil: THREE.Mesh; veilGeo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial }[] = [];

  constructor(m: Materials) {
    const g = this.group;
    const pts = outline(220);
    const DEPTH = 3.1;
    g.add(mesh(plate(pts, ARCH, true), m.top));
    const back = mesh(plate(pts, 1.3, false), m.maple);
    back.position.z = -DEPTH;
    g.add(back);
    // Hông đàn thụt vào một chút so với mép
    const inner = pts.map((p) => new THREE.Vector2(p.x * 0.97, (p.y - 1.8) * 0.985 + 1.8));
    const rib = new THREE.BufferGeometry();
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    inner.concat(inner[0]).forEach((p, i) => {
      pos.push(p.x, p.y, 0, p.x, p.y, -DEPTH);
      uv.push(i / 24, 0, i / 24, 0.25);
      if (i < inner.length) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    });
    rib.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    rib.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    rib.setIndex(idx);
    rib.computeVertexNormals();
    const ribMat = m.maple.clone();
    ribMat.side = THREE.DoubleSide;
    g.add(mesh(rib, ribMat));
    for (const z of [-0.08, -DEPTH + 0.08]) {
      const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x, p.y, z)), true);
      g.add(mesh(new THREE.TubeGeometry(c, 320, 0.19, 8, true), m.edge));
    }

    // Cần đàn: nửa tròn bên dưới, phình ra ở gót
    const neck: { y: number; pts: [number, number][] }[] = [];
    for (let i = 0; i <= 14; i++) {
      const k = i / 14;
      const y = 19 + k * 14.4;
      const w = 1.62 - 0.42 * k;
      const top = 2.62 - 1.42 * k - 0.35;
      const heel = Math.max(0, 1 - k * 5) ** 2;
      const d = 1.55 + heel * 3.4;
      neck.push({
        y,
        pts: Array.from({ length: 15 }, (_, j) => {
          const a = (j / 14) * Math.PI;
          return [Math.cos(a) * w * (1 - heel * 0.12), top - Math.sin(a) ** 0.8 * d] as [number, number];
        }),
      });
    }
    g.add(mesh(loft(neck), m.maple));

    // Bàn phím cong
    const board: { y: number; pts: [number, number][] }[] = [];
    for (let i = 0; i <= 10; i++) {
      const y = 6 + (i / 10) * 26.8;
      const w = 2.12 - (i / 10) * 0.92;
      const mid = stringAt(1.5, y).z - boardGap(y) + 0.02;
      const arc: [number, number][] = Array.from({ length: 13 }, (_, j) => {
        const x = w * (1 - (j / 12) * 2);
        return [x, mid - (x * x) / 9.4];
      });
      board.push({ y, pts: [...arc, [-w * 0.94, arc[12][1] - 0.5], [w * 0.94, arc[0][1] - 0.5]] });
    }
    g.add(mesh(loft(board), m.ebony));
    const nut = mesh(new THREE.BoxGeometry(2.4, 0.5, 0.75), m.ebony);
    nut.position.set(0, STRING_LEN + 0.2, 1.22);
    g.add(nut);

    // Hộp trục và cuộn đàn
    const box: { y: number; pts: [number, number][] }[] = [];
    for (let i = 0; i <= 8; i++) {
      const k = i / 8;
      const w = 1.25 - 0.3 * k;
      const top = 1.15 - 0.7 * k;
      const d = 2.5 - 0.7 * k;
      box.push({ y: 33.2 + k * 7, pts: [[w, top], [-w, top], [-w, top - d * 0.6], [-w * 0.6, top - d], [w * 0.6, top - d], [w, top - d * 0.6]] });
    }
    g.add(mesh(loft(box), m.maple));
    const slot = mesh(new THREE.BoxGeometry(1.35, 5.6, 0.3), m.ebony, false);
    slot.position.set(0, 36.6, 0.72);
    slot.rotation.x = -0.1;
    g.add(slot);
    const spiral = new THREE.CatmullRomCurve3(
      Array.from({ length: 46 }, (_, i) => {
        const k = i / 45;
        const a = -2.1 + k * Math.PI * 3.6;
        const r = 1.95 * (1 - k) ** 0.8 + 0.12;
        return new THREE.Vector3(0, 42.2 + Math.sin(a) * r, -0.7 - Math.cos(a) * r * -1);
      }),
    );
    const scroll = mesh(new THREE.TubeGeometry(spiral, 90, 0.62, 10), m.maple);
    scroll.scale.x = 1.7;
    g.add(scroll);
    for (const s of [-1, 1]) {
      const eye = mesh(new THREE.SphereGeometry(0.5, 14, 10), m.maple);
      eye.position.set(s * 1.05, 42.2, -0.7);
      g.add(eye);
    }
    [[34.6, -1], [36, 1], [37.4, -1], [38.8, 1]].forEach(([y, s]) => {
      const peg = new THREE.Group();
      const shaft = mesh(new THREE.CylinderGeometry(0.34, 0.27, 3.6, 12), m.ebony);
      const head = mesh(new THREE.SphereGeometry(0.95, 16, 12), m.ebony);
      head.scale.set(1, 1.15, 0.36);
      head.position.y = 2.6;
      const ring = mesh(new THREE.TorusGeometry(0.36, 0.08, 8, 16), m.gold);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.7;
      const dot = mesh(new THREE.SphereGeometry(0.17, 8, 8), m.gold);
      dot.position.y = 3.72;
      peg.add(shaft, head, ring, dot);
      peg.rotation.z = (-s * Math.PI) / 2;
      peg.rotation.y = 0.5 * s;
      peg.position.set(s * 1.4, y, 0.1);
      this.pegs.push({ peg, at: peg.quaternion.clone() });
      g.add(peg);
    });

    g.add(mesh(bridgeGeometry(), m.bridge));
    // Đuôi đàn
    const tail: { y: number; pts: [number, number][] }[] = [];
    for (let i = 0; i <= 8; i++) {
      const k = i / 8;
      const w = 2.05 - 1.0 * k;
      const z = 3.35 - 1.15 * k;
      tail.push({ y: -5.4 - k * 10.4, pts: Array.from({ length: 11 }, (_, j) => [w * Math.cos((j / 10) * Math.PI), z + Math.sin((j / 10) * Math.PI) * 0.55] as [number, number]) });
    }
    tail.reverse();
    g.add(mesh(loft(tail), m.ebony));
    for (let i = 0; i < 4; i++) {
      const x = BRIDGE_X[i] * 0.82;
      const screw = mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.7, 12), m.metal);
      screw.rotation.x = Math.PI / 2;
      screw.position.set(x, -6.9, 4.1);
      g.add(screw);
      const from = new THREE.Vector3(BRIDGE_X[i], 0, BRIDGE_Z[i]);
      const to = new THREE.Vector3(x, -6.3, 3.72);
      const after = mesh(new THREE.TubeGeometry(new THREE.LineCurve3(from, to), 1, 0.05, 6), m.metal, false);
      g.add(after);
    }
    // Tì cằm bên trái đuôi đàn
    const rest = meshSdf(
      (x, y, z) => {
        const cup = Math.hypot((x + 4.6) / 4.7, (y + 12.3) / 3.1, (z - 2.55) / 1.0) - 1;
        const hollow = 1 - Math.hypot((x + 4.8) / 4.3, (y + 12.3) / 2.8, (z - 3.9) / 1.35);
        return Math.max(cup, hollow);
      },
      [-10, -16, 1], [0.8, -8.6, 4], 0.22,
    );
    g.add(mesh(rest, m.ebony));
    const button = mesh(new THREE.SphereGeometry(0.55, 14, 10), m.ebony);
    button.position.set(0, -16.6, -1.4);
    g.add(button);

    const radii = [0.062, 0.056, 0.05, 0.042];
    const tints = ["#d8d8e0", "#e8d9b4", "#f1e6cf", "#ffffff"];
    for (let i = 0; i < 4; i++) {
      const tube = new SoftTube(56, 6);
      const mat = m.metal.clone();
      mat.color.set(tints[i]);
      mat.emissive.set("#e2b45b");
      mat.emissiveIntensity = 0;
      const line = mesh(tube.geometry, mat);
      line.frustumCulled = false;
      g.add(line);
      const veilGeo = new THREE.BufferGeometry();
      const n = 49;
      veilGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 9), 3));
      const col = new Float32Array(n * 12);
      const vi: number[] = [];
      for (let k = 0; k < n; k++) {
        for (let q = 0; q < 3; q++) col.set([1, 1, 1, q === 1 ? 0.22 : 0.95], (k * 3 + q) * 4);
        if (k < n - 1) {
          const a = k * 3;
          vi.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4);
        }
      }
      veilGeo.setAttribute("color", new THREE.BufferAttribute(col, 4));
      veilGeo.setIndex(vi);
      const veil = new THREE.Mesh(
        veilGeo,
        new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false }),
      );
      veil.frustumCulled = false;
      g.add(veil);
      this.strings.push({ tube, veil, veilGeo, mat });
      this.radii.push(radii[i]);
    }
  }
  private radii: number[] = [];
  private pegs: { peg: THREE.Group; at: THREE.Quaternion }[] = [];

  /** Xoay trục dây La quanh thân trục. */
  turnPeg(angle: number) {
    const { peg, at } = this.pegs[3];
    peg.quaternion.copy(at).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -angle));
  }

  /**
   * Cập nhật dây. `press` là điểm ngón ấn (dây gập xuống bàn phím), `pull` là chỗ ngón gẩy kéo lệch dây.
   * Biên độ rung được phóng đại khoảng 4 lần để mắt thấy được bụng sóng.
   */
  setString(i: number, o: { amp: number; mode: number; stop: number; press: number; pull?: { y: number; x: number }; clock: number }) {
    const { tube, veil, veilGeo, mat } = this.strings[i];
    const wide = 0.42 * o.amp;
    const shape = (y: number) => {
      if (y <= 0 || y >= o.stop) return 0;
      const a = (y / o.stop) * Math.PI;
      return (1 - o.mode) * Math.sin(a) + o.mode * Math.sin(2 * a) * 0.8;
    };
    const beat = Math.sin(o.clock * (52 + i * 7)) * wide;
    const p0 = new THREE.Vector3();
    const down = o.press * boardGap(o.stop);
    const rest = (y: number, out: THREE.Vector3) => {
      stringAt(i, y, out);
      if (down > 0) out.z -= y < o.stop ? (down * y) / o.stop : (down * (STRING_LEN - y)) / Math.max(0.01, STRING_LEN - o.stop);
      if (o.pull) {
        const q = o.pull;
        out.x += q.x * (y < q.y ? y / q.y : Math.max(0, (o.stop - y) / (o.stop - q.y)));
      }
      return out;
    };
    tube.update(
      (u, out) => {
        const y = u * STRING_LEN;
        rest(y, out);
        out.x += beat * shape(y);
      },
      () => this.radii[i],
      new THREE.Vector3(1, 0, 0),
    );
    mat.emissiveIntensity = 0.55 * o.amp;
    veil.visible = o.amp > 0.03;
    if (veil.visible) {
      const pos = veilGeo.getAttribute("position") as THREE.BufferAttribute;
      for (let k = 0; k < 49; k++) {
        const y = (k / 48) * o.stop;
        rest(y, p0);
        const w = Math.abs(shape(y)) * wide + 0.01;
        pos.setXYZ(k * 3, p0.x - w, p0.y, p0.z);
        pos.setXYZ(k * 3 + 1, p0.x, p0.y, p0.z);
        pos.setXYZ(k * 3 + 2, p0.x + w, p0.y, p0.z);
      }
      pos.needsUpdate = true;
      const vm = veil.material as THREE.MeshBasicMaterial;
      vm.opacity = Math.min(1, 0.35 + o.amp * 0.65);
      // Vàng khi rung một bụng, xanh ngọc khi dây chia đôi thành bồi âm
      vm.color.copy(GOLD).lerp(TEAL, o.mode);
    }
  }
}

/** Cây vĩ. Hệ trục riêng: x từ gót tới ngọn (0 = đầu lông vĩ ở khóa), y phía cán vĩ, z về phía cuộn đàn. */
export class Bow3D {
  readonly group = new THREE.Group();
  private stick = new SoftTube(48, 10);
  private hair = new THREE.BufferGeometry();
  static readonly STICK_Y = 2.0;

  constructor(m: Materials) {
    const g = this.group;
    g.matrixAutoUpdate = false;
    const stick = mesh(this.stick.geometry, m.stick);
    stick.frustumCulled = false;
    g.add(stick);
    this.hair.setAttribute("position", new THREE.BufferAttribute(new Float32Array(41 * 6), 3));
    const nor = new Float32Array(41 * 6);
    for (let i = 0; i < 82; i++) nor[i * 3 + 1] = -1;
    this.hair.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    const idx: number[] = [];
    for (let i = 0; i < 40; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    this.hair.setIndex(idx);
    const hair = mesh(this.hair, m.hair);
    hair.frustumCulled = false;
    g.add(hair);

    // Khóa vĩ
    const s = new THREE.Shape();
    s.moveTo(0, 1.55);
    s.lineTo(-4.6, 1.55);
    s.lineTo(-4.6, 0.35);
    s.quadraticCurveTo(-4.4, -0.32, -3.4, -0.32);
    s.lineTo(-0.2, -0.22);
    s.lineTo(0, 0.1);
    s.quadraticCurveTo(-1.0, 0.8, 0, 1.55);
    const frog = new THREE.ExtrudeGeometry(s, { depth: 0.9, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 3 });
    frog.translate(0, 0, -0.45);
    g.add(mesh(frog, m.ebony));
    const ferrule = mesh(new THREE.BoxGeometry(0.75, 0.42, 1.24), m.metal);
    ferrule.position.set(0, 0.02, 0);
    g.add(ferrule);
    const heel = mesh(new THREE.BoxGeometry(0.3, 1.5, 1.14), m.metal);
    heel.position.set(-4.68, 0.8, 0);
    g.add(heel);
    for (const k of [-1, 1]) {
      const eye = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 24), m.pearl, false);
      eye.rotation.x = Math.PI / 2;
      eye.position.set(-2.3, 0.68, k * 0.56);
      const ring = mesh(new THREE.TorusGeometry(0.46, 0.06, 8, 26), m.metal, false);
      ring.position.copy(eye.position);
      g.add(eye, ring);
    }
    const cyl = (r: number, len: number, x: number, mat: THREE.Material) => {
      const c = mesh(new THREE.CylinderGeometry(r, r, len, 16), mat);
      c.rotation.z = Math.PI / 2;
      c.position.set(x, Bow3D.STICK_Y, 0);
      g.add(c);
    };
    cyl(0.44, 0.35, -5.4, m.metal);
    cyl(0.42, 1.2, -6.1, m.ebony);
    cyl(0.44, 0.3, -6.8, m.metal);
    cyl(0.46, 2.2, 1.6, m.leather);
    for (let i = 0; i < 14; i++) cyl(0.43, 0.3, 3.0 + i * 0.36, i % 2 ? m.metal : m.gold);
    // Mũi vĩ
    const tip = meshSdf(
      (x, y, z) => {
        const a = cone([HAIR_LEN + 0.6, 1.75, 0] as Vec, [HAIR_LEN + 1.9, 0.4, 0] as Vec, 0.42, 0.34)(x, y, z);
        const b = cone([HAIR_LEN - 0.4, 0.22, 0] as Vec, [HAIR_LEN + 1.9, 0.35, 0] as Vec, 0.42, 0.28)(x, y, z);
        const c = cone([HAIR_LEN + 1.6, 0.4, 0] as Vec, [HAIR_LEN + 2.4, 1.2, 0] as Vec, 0.3, 0.12)(x, y, z);
        return Math.min(a, b, c);
      },
      [HAIR_LEN - 1.4, -0.5, -0.8], [HAIR_LEN + 3, 2.6, 0.8], 0.12,
    );
    g.add(mesh(tip, m.stick));
    const face = mesh(new THREE.BoxGeometry(2.4, 0.1, 0.66), m.ivory);
    face.position.set(HAIR_LEN + 0.8, -0.16, 0);
    g.add(face);
  }

  /** `s` là chỗ lông vĩ chạm dây, `press` là độ lõm của lông, `flex` là cán vĩ võng xuống khi ép. */
  bend(s: number, press: number, flex: number) {
    this.stick.update(
      (u, out) => {
        const x = -5.2 + u * (HAIR_LEN + 6.2);
        // Cán vĩ cong vào phía lông ở giữa; ép dây thì võng thêm
        const k = Math.sin(Math.min(1, Math.max(0, x / HAIR_LEN)) * Math.PI);
        out.set(x, Bow3D.STICK_Y - k * (0.85 + 0.35 * flex) - Math.max(0, x / HAIR_LEN) * 0.2, 0);
      },
      (u) => 0.44 - 0.17 * u,
      new THREE.Vector3(0, 1, 0),
    );
    const p = this.hair.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i <= 40; i++) {
      const x = (i / 40) * HAIR_LEN;
      const y = press * (x < s ? x / Math.max(s, 0.1) : (HAIR_LEN - x) / Math.max(HAIR_LEN - s, 0.1));
      p.setXYZ(i * 2, x, y, -0.52);
      p.setXYZ(i * 2 + 1, x, y, 0.52);
    }
    p.needsUpdate = true;
  }
}

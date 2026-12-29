import * as THREE from "three";
import { cone, ellipsoid, meshSdf, paint, smin, SoftTube, type Sdf, type Vec } from "./mesh";
import { SKIN } from "./hand";

/**
 * Nhân vật chơi đàn (cm). Gốc ở hõm cổ; mặt nhìn về +Z, tay trái của nhân vật ở phía +X.
 * Đầu, tóc, thân dựng từ khối bo tròn; tay áo là ống mềm nối vai – khuỷu – cổ tay theo từng khung hình.
 */
const V = THREE.Vector3;

/** Nặn khối tốn thời gian nên giữ lại cho lần mở sau. */
const built = new Map<string, THREE.BufferGeometry>();
const once = (name: string, make: () => THREE.BufferGeometry) => {
  const g = built.get(name) ?? make();
  built.set(name, g);
  return g;
};

function headSdf(): Sdf {
  const skull = ellipsoid([0, 3, -0.6], [8.3, 8.8, 8.9]);
  const jaw = ellipsoid([0, -2.6, 1.6], [6.7, 7.0, 6.9]);
  const chin = ellipsoid([0, -7.9, 4.9], [2.7, 1.9, 2.2]);
  const cheeks = [-1, 1].map((s) => ellipsoid([s * 4.1, -3.0, 4.7], [2.9, 2.6, 2.7]));
  const nose = cone([0, 0.6, 7.7], [0, -1.7, 9.3], 0.5, 0.92);
  const wings = [-1, 1].map((s) => ellipsoid([s * 0.85, -2.0, 8.4], [0.62, 0.52, 0.72]));
  const ears = [-1, 1].map((s) => ellipsoid([s * 8.1, -0.6, -0.4], [1.1, 2.3, 1.6]));
  const sockets = [-1, 1].map((s) => ellipsoid([s * 3.25, 0.9, 9.2], [2.3, 1.7, 1.7]));
  const lips = ellipsoid([0, -4.9, 7.6], [1.7, 0.62, 0.9]);
  return (x, y, z) => {
    let v = smin(skull(x, y, z), jaw(x, y, z), 3.5);
    v = smin(v, chin(x, y, z), 2.6);
    for (const c of cheeks) v = smin(v, c(x, y, z), 2.2);
    for (const c of sockets) v = -smin(-v, c(x, y, z), 1.6);
    v = smin(v, nose(x, y, z), 1.1);
    for (const w of wings) v = smin(v, w(x, y, z), 0.5);
    for (const e of ears) v = smin(v, e(x, y, z), 0.7);
    return smin(v, lips(x, y, z), 0.7);
  };
}

function hairSdf(): Sdf {
  const cap = ellipsoid([0, 3.9, -1.5], [9.25, 9.5, 9.6]);
  const nape = ellipsoid([0, -2.5, -5.2], [7.0, 5.6, 4.6]);
  // Lọn tóc: [gốc, giữa, đuôi, to, nhỏ]
  const locks: [Vec, Vec, Vec, number, number][] = [
    [[-3.6, 11.4, 4.6], [1.4, 10.6, 8.4], [6.6, 6.4, 7.6], 2.7, 1.1],
    [[-3.8, 11.2, 3.6], [3.8, 11.6, 5.6], [8.8, 5.2, 4.2], 2.8, 1.2],
    [[-3.6, 11.2, 5.0], [-0.6, 9.8, 9.2], [3.2, 6.2, 9.3], 2.2, 0.6],
    [[-4.0, 11.0, 4.4], [-7.0, 9.0, 6.6], [-8.6, 4.0, 5.0], 2.4, 0.9],
    [[-4.0, 11.4, 2.0], [-8.4, 8.4, 1.6], [-9.2, 0.6, 1.6], 2.7, 0.9],
    [[2.0, 12.2, 0.0], [8.0, 9.6, 0.6], [9.3, 0.8, 1.4], 2.9, 0.9],
    [[0.0, 12.8, -3.0], [7.4, 8.8, -5.0], [8.2, -1.4, -4.0], 3.4, 1.4],
    [[-1.0, 12.8, -3.0], [-7.6, 8.8, -5.0], [-8.2, -1.4, -4.0], 3.4, 1.4],
    [[0.5, 12.6, -5.0], [1.5, 7.0, -11.4], [1.5, -3.6, -8.8], 3.8, 1.8],
    [[-2.6, 12.4, 1.0], [-1.0, 14.8, -1.0], [3.4, 14.4, -3.0], 1.9, 0.7],
  ];
  const parts = locks.map(([a, b, c, r0, r1]) => {
    const m = (r0 + r1) / 2 + 0.3;
    const p = cone(a, b, r0, m), q = cone(b, c, m, r1);
    return (x: number, y: number, z: number) => smin(p(x, y, z), q(x, y, z), 1);
  });
  // Khoét phần mặt để lộ trán và má
  const face = ellipsoid([0.4, -2.4, 10], [7.6, 9.6, 9.8]);
  return (x, y, z) => {
    let v = smin(cap(x, y, z), nape(x, y, z), 2);
    v = -smin(-v, face(x, y, z), 0.8);
    for (const p of parts) v = smin(v, p(x, y, z), 0.45);
    // Rãnh tóc mảnh chạy theo chiều chải
    return v + 0.13 * Math.sin(x * 2.1 + y * 1.5 + Math.sin(z * 0.5) * 2) * Math.sin(z * 1.7 - x * 0.6);
  };
}

function torsoSdf(): Sdf {
  const chest = ellipsoid([0, -18, -1.5], [15, 17, 9.6]);
  const waist = ellipsoid([0, -46, -1], [14, 34, 9.2]);
  const shoulders = cone([-13.2, -5.4, -1.6], [13.2, -5.4, -1.6], 5.3, 5.3);
  const trap = cone([-5, -1.8, -2], [5, -1.8, -2], 4.4, 4.4);
  return (x, y, z) => smin(smin(chest(x, y, z), waist(x, y, z), 6), smin(shoulders(x, y, z), trap(x, y, z), 4), 5) + 0.07 * Math.sin(x * 2.4);
}

export class Player3D {
  readonly group = new THREE.Group();
  readonly head = new THREE.Group();
  readonly torso = new THREE.Group();
  private lids: THREE.Object3D[] = [];
  private eyes: THREE.Object3D[] = [];
  private brows: THREE.Object3D[] = [];
  private sleeves = [new SoftTube(44, 22), new SoftTube(44, 22)];
  private cuffs: THREE.Mesh[] = [];
  readonly elbows = [new V(), new V()];
  readonly shoulders = [new V(15.4, -5.6, -1), new V(-15.4, -5.6, -1)];

  constructor(skin: THREE.Material) {
    const shadow = (o: THREE.Mesh) => {
      o.castShadow = o.receiveShadow = true;
      return o;
    };
    const cloth = new THREE.MeshPhysicalMaterial({ color: "#1d6f66", roughness: 0.95, sheen: 0.45, sheenRoughness: 0.5, sheenColor: new THREE.Color("#7fd0c0") });
    const linen = new THREE.MeshStandardMaterial({ color: "#f5ead6", roughness: 0.85 });
    const hairMat = new THREE.MeshPhysicalMaterial({ color: "#4a2a19", roughness: 0.48, clearcoat: 0.25, clearcoatRoughness: 0.5, sheen: 0.6, sheenColor: new THREE.Color("#c9854e"), sheenRoughness: 0.4 });
    const dark = new THREE.MeshStandardMaterial({ color: "#2a1610", roughness: 0.6 });

    const face = once("face", () => {
    const g0 = meshSdf(headSdf(), [-10, -11, -10.4], [10, 12.8, 11], 0.42);
    const base = new THREE.Color(SKIN), blush = new THREE.Color("#ec8a73"), lip = new THREE.Color("#c9605a");
    return paint(g0, (x, y, z, c) => {
      const g = (cx: number, cy: number, cz: number, r: number) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / (r * r));
      c.copy(base);
      c.lerp(blush, Math.min(0.62, 0.6 * (g(4.7, -2.8, 6.6, 2.5) + g(-4.7, -2.8, 6.6, 2.5)) + 0.4 * g(0, -1.9, 10, 1.4) + 0.5 * (g(8.8, -0.6, 0, 2) + g(-8.8, -0.6, 0, 2))));
      c.lerp(lip, 0.75 * Math.exp(-((x / 1.7) ** 4) - ((y + 4.9) / 0.6) ** 4) * (z > 5 ? 1 : 0));
    });
    });
    this.head.add(shadow(new THREE.Mesh(face, skin)));
    this.head.add(shadow(new THREE.Mesh(once("hair", () => meshSdf(hairSdf(), [-13.5, -10, -15.5], [13.5, 17.5, 12.4], 0.42)), hairMat)));

    const white = new THREE.MeshPhysicalMaterial({ color: "#fdfaf5", roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 });
    const iris = new THREE.MeshPhysicalMaterial({ color: "#6b3a1c", roughness: 0.3, clearcoat: 1 });
    const pupil = new THREE.MeshBasicMaterial({ color: "#120806" });
    const glint = new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false });
    const lidSkin = (skin as THREE.MeshPhysicalMaterial).clone();
    lidSkin.vertexColors = false;
    lidSkin.color.set("#e39c74");
    lidSkin.side = THREE.DoubleSide;
    for (const s of [-1, 1]) {
      const socket = new THREE.Group();
      socket.position.set(s * 3.25, 0.55, 6.15);
      socket.rotation.y = s * 0.16;
      socket.scale.set(1.12, 1, 0.92);
      const eye = new THREE.Group();
      eye.add(new THREE.Mesh(new THREE.SphereGeometry(1.75, 28, 20), white));
      const disc = (r: number, z: number, m: THREE.Material) => {
        const d = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 14), m);
        d.scale.z = 0.3;
        d.position.z = z;
        eye.add(d);
        return d;
      };
      disc(1.0, 1.5, iris);
      disc(0.56, 1.68, pupil);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 8), glint);
      hl.position.set(-0.36, 0.42, 1.8);
      eye.add(hl);
      const lid = new THREE.Group();
      lid.add(shadow(new THREE.Mesh(new THREE.SphereGeometry(1.88, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), lidSkin)));
      const lash = new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.11, 8, 30, Math.PI), dark);
      lash.rotation.x = Math.PI / 2;
      lid.add(lash);
      const low = new THREE.Mesh(new THREE.SphereGeometry(1.86, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), lidSkin);
      low.rotation.x = Math.PI + 0.42;
      socket.add(eye, lid, low);
      this.eyes.push(eye);
      this.lids.push(lid);
      this.head.add(socket);
      const brow = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V(s * 1.6, 0.5, 0.35), new V(s * 3.3, 0.85, 0), new V(s * 5.2, 0.05, -1.35)]), 18, 0.3, 8),
        dark,
      );
      brow.position.set(0, 3.35, 8.25);
      this.brows.push(brow);
      this.head.add(brow);
    }
    const smile = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V(-2.05, 0.42, -0.95), new V(-1, -0.06, -0.1), new V(0, -0.16, 0.1), new V(1, -0.06, -0.1), new V(2.05, 0.42, -0.95)]), 24, 0.12, 8),
      new THREE.MeshStandardMaterial({ color: "#7d2f2c", roughness: 0.7 }),
    );
    smile.position.set(0, -4.9, 8.5);
    this.head.add(smile);
    this.group.add(this.head);

    this.torso.add(shadow(new THREE.Mesh(once("torso", () => meshSdf(torsoSdf(), [-21, -72, -14], [21, 5, 12], 0.95)), cloth)));
    const neck = shadow(new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.9, 12, 24), lidSkin));
    neck.position.set(0.4, 4, -1.6);
    this.torso.add(neck);
    for (const s of [-1, 1]) {
      const wing = shadow(new THREE.Mesh(once(`wing${s}`, () => meshSdf((x, y, z) => cone([s * 1.0, 0.4, 5.6], [s * 5.2, 3.4, 0.4], 1.0, 1.5)(x, y, z) + Math.max(0, Math.abs(x * s * 0.35 - z * 0.3 + 1) - 1.2) * 0.4, [-8, -2, -3], [8, 7, 8], 0.35)), linen));
      this.torso.add(wing);
    }
    const collar = shadow(new THREE.Mesh(new THREE.TorusGeometry(5.1, 1.05, 12, 40), cloth));
    collar.rotation.x = Math.PI / 2 - 0.18;
    collar.scale.y = 0.94;
    collar.position.set(0, 0.7, -1.4);
    this.torso.add(collar);
    this.group.add(this.torso);

    for (const s of this.sleeves) {
      const m = shadow(new THREE.Mesh(s.geometry, cloth));
      m.frustumCulled = false;
      this.group.add(m);
      const cuff = shadow(new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.62, 12, 28), linen));
      cuff.scale.z = 1.5;
      this.cuffs.push(cuff);
      this.group.add(cuff);
    }
  }

  /** Khuỷu tay theo vị trí cổ tay; tay với quá tầm thì dài ra một chút như phim hoạt hình. */
  solveArm(side: 0 | 1, wrist: THREE.Vector3, pole: THREE.Vector3) {
    const s = this.shoulders[side];
    const d = new V().subVectors(wrist, s);
    const l = d.length();
    let a = 27, b = 25;
    if (l > a + b - 0.6) {
      const k = (l + 0.6) / (a + b);
      a *= k;
      b *= k;
    }
    d.normalize();
    const x = (a * a - b * b + l * l) / (2 * l);
    const h = Math.sqrt(Math.max(0, a * a - x * x));
    const side2 = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
    return this.elbows[side].copy(s).addScaledVector(d, x).addScaledVector(side2, h);
  }

  dressArm(side: 0 | 1, wrist: THREE.Vector3) {
    const s = this.shoulders[side], e = this.elbows[side];
    const end = new V().subVectors(e, wrist).normalize().multiplyScalar(4.2).add(wrist);
    const at = (u: number, out: THREE.Vector3) => (u < 0.5 ? out.lerpVectors(s, e, u * 2) : out.lerpVectors(e, end, u * 2 - 1));
    const q = new V();
    this.sleeves[side].update(
      (u, out) => {
        out.set(0, 0, 0);
        // Bo tròn khuỷu bằng cách lấy trung bình lân cận
        const w = 0.13 * Math.min(1, u * 6, (1 - u) * 6);
        for (let i = -3; i <= 3; i++) out.add(at(Math.min(1, Math.max(0, u + (i / 3) * w)), q));
        out.divideScalar(7);
      },
      (u, a) => {
        const fold = Math.exp(-(((u - 0.5) / 0.13) ** 2));
        return 5.5 - 2.25 * u ** 0.8 + 0.24 * fold * Math.sin(u * 58 + Math.sin(a) * 1.6) + 0.12 * Math.sin(u * 24 + a * 2) * (1 - fold);
      },
      new V(0, 0, 1),
    );
    const cuff = this.cuffs[side];
    cuff.position.copy(end);
    cuff.quaternion.setFromUnitVectors(new V(0, 0, 1), new V().subVectors(end, e).normalize());
  }

  /** `open` 0..1, `look` là góc liếc [ngang, dọc], `lift` là độ nhướng mày. */
  face(open: number, look: [number, number], lift: number) {
    for (const l of this.lids) l.rotation.x = 0.72 - open * 1.12;
    for (const e of this.eyes) e.rotation.set(look[1], look[0], 0);
    for (const b of this.brows) b.position.y = 3.35 + lift * 0.7;
  }
}

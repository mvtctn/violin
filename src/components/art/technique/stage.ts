import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Hand, TIP_R, type DigitTarget } from "./hand";
import { demoOf, type DemoId, type Focus, type Frame, type Shot, type ViewId } from "./demos";
import { lerp, mixPose, smooth, STRING_LEN, type Pose } from "./motion";
import { Player3D } from "./player3d";
import { boardGap, Bow3D, makeMaterials, planeAngle, stringAt, Violin3D } from "./violin3d";

/**
 * Sân khấu 3D: một cảnh duy nhất, ba máy quay. Mỗi khung hình lấy tư thế của hoạt hình đang chọn, đặt đàn – vĩ – tay – người theo đó,
 * rồi quay góc chính lên canvas lớn và lần lượt chép các góc còn lại sang canvas nhỏ.
 */
export type { ViewId };
export type Anchor = { x: number; y: number; show: boolean };

const V = THREE.Vector3;

/** Góc máy cận cảnh tính theo trục của đàn; góc toàn thân theo trục của người, chếch phía cuộn đàn để tay vĩ không che mặt. */
const SHOTS: Record<ViewId, Shot> = {
  bow: { pos: [15, 25, 25], look: [5.2, 3.4, 2.2], fov: 32 },
  left: { pos: [-17, 12, 17], look: [0.8, 27, 0.6], fov: 31 },
  body: { pos: [48, 28, 118], look: [7, 4, 14], fov: 34 },
};
const SHOT_FIX: Partial<Record<DemoId, Partial<Record<ViewId, Partial<Shot>>>>> = {
  tremolo: { bow: { pos: [38, 50, 34], look: [24, -3, -6], fov: 38 } },
  harmonic: { left: { pos: [-13, 4, 31], look: [0.4, 16.6, 1.5], fov: 35 } },
  shifting: { left: { look: [0.8, 24, 1.2], fov: 33 } },
};

/** Đàn dựng trước ngực (chưa đưa lên vai). */
const LOW = basis(new V(0.52, 0.85, 0.05), new V(-0.05, -0.1, 1), new V(1, -19, 21));
/** Tay phải cầm vĩ buông bên hông: vĩ chĩa ra trước, cán vĩ quay ra ngoài. */
const BOW_REST = basis(new V(-0.96, 0.1, 0.12), new V(-0.05, -0.93, -0.3), new V(-25, -38, 8));
/** Tay trái buông bên hông, ngón cái hướng ra trước. */
const LEFT_REST = basis(new V(0.12, -1, 0.12), new V(1, 0.1, 0.1), new V(24, -51, 1));
/** Vĩ đưa ngang trước ngực để xem cách cầm. */
const BOW_SHOW = basis(new V(-0.12, 1, 0.1), new V(-0.12, -0.1, 1), new V(-15, -14, 26));

/** Ma trận từ trục y, trục z (được nắn vuông góc với y) và gốc. */
function basis(y: THREE.Vector3, z: THREE.Vector3, o: THREE.Vector3) {
  const b = y.clone().normalize();
  const c = z.clone().addScaledVector(b, -z.dot(b)).normalize();
  return new THREE.Matrix4().makeBasis(new V().crossVectors(b, c), b, c).setPosition(o);
}

function softTexture(draw: (c: CanvasRenderingContext2D, s: number) => void) {
  const s = 128;
  const el = document.createElement("canvas");
  el.width = el.height = s;
  draw(el.getContext("2d")!, s);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const hash = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};
const DUST = 70;
const TRAIL = 22;

export class TechniqueStage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private rig = new THREE.Group();
  private violin: Violin3D;
  private bow: Bow3D;
  private player: Player3D;
  private left: Hand;
  private right: Hand;
  private ring: THREE.Sprite;
  private node: THREE.Sprite;
  private dust: THREE.Points;
  private trail: THREE.Mesh;
  private cams: Record<ViewId, THREE.PerspectiveCamera>;
  private main = new THREE.PerspectiveCamera(34, 1.6, 1, 600);
  private mainLook = new V();
  private orbit = { yaw: 0, pitch: 0, held: false };
  private placed = false;
  private thumbTurn = 0;

  tech: DemoId = "vibrato";
  view: ViewId = "left";
  playing = true;
  rate = 1;
  time = 0;
  private speed = 1;
  private clock = 0;
  private from: Pose | null = null;
  private fade = 1;
  private last: Pose;
  private raf = 0;
  private prev = 0;
  /** Vị trí đàn khi đặt trên vai */
  private onShoulder = new THREE.Matrix4();
  /** Đồng hồ của âm thanh: khi có, hoạt hình chạy theo tiếng đàn thay vì theo khung hình */
  follow: (() => number | null) | null = null;
  private size = { w: 0, h: 0, dpr: 1 };
  private slow = 0;
  visible = true;
  thumbs: { view: ViewId; canvas: HTMLCanvasElement }[] = [];
  onFrame: ((time: number, anchors: Anchor[]) => void) | null = null;

  constructor(private canvas: HTMLCanvasElement) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 0.98;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;

    const scene = this.scene;
    const pm = new THREE.PMREMGenerator(r);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.36;
    pm.dispose();
    scene.background = softTexture((c, s) => {
      const g = c.createRadialGradient(s * 0.52, s * 0.42, 0, s * 0.52, s * 0.42, s * 0.78);
      g.addColorStop(0, "#6b4358");
      g.addColorStop(0.45, "#33203a");
      g.addColorStop(1, "#110b18");
      c.fillStyle = g;
      c.fillRect(0, 0, s, s);
    });

    const key = new THREE.DirectionalLight("#ffe2b8", 2.7);
    key.position.set(-34, 74, 62);
    key.target.position.set(8, 0, 18);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    const sc = key.shadow.camera;
    sc.left = sc.bottom = -52;
    sc.right = sc.top = 52;
    sc.near = 10;
    sc.far = 190;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.06;
    key.shadow.radius = 5;
    scene.add(key, key.target);
    const rimL = new THREE.DirectionalLight("#8fd8ff", 1.5);
    rimL.position.set(60, 30, -60);
    const rimR = new THREE.DirectionalLight("#ff9ac4", 0.7);
    rimR.position.set(-70, 20, -40);
    scene.add(rimL, rimR, new THREE.HemisphereLight("#ffe9d2", "#3a2340", 0.55));

    // Đàn hướng về phía trước bên trái nhân vật, dây Mi nghiêng xuống
    const y = new V(0.8, 0.07, 0.6).normalize();
    const up = new V(0, 1, 0).addScaledVector(y, -y.y).normalize();
    const x0 = new V().crossVectors(y, up);
    const tilt = 0.26;
    const x = x0.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(up, -Math.sin(tilt));
    const z = up.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(x0, Math.sin(tilt));
    const m = new THREE.Matrix4().makeBasis(x, y, z);
    // Đuôi đàn tựa trên xương đòn trái
    m.setPosition(new V(4.6, 3, 5.4).sub(new V(0, -15.5, 0).applyMatrix4(m)));
    this.rig.matrixAutoUpdate = false;
    this.rig.matrix.copy(m);
    this.onShoulder.copy(m);
    scene.add(this.rig);

    const mats = makeMaterials();
    this.violin = new Violin3D(mats);
    this.bow = new Bow3D(mats);
    this.rig.add(this.violin.group, this.bow.group);
    const skin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, sheen: 0.55, sheenColor: new THREE.Color("#ff9d7a"), sheenRoughness: 0.5, clearcoat: 0.08, clearcoatRoughness: 0.6 });
    const nail = new THREE.MeshPhysicalMaterial({ color: "#f0ae97", roughness: 0.42, clearcoat: 0.3 });
    this.left = new Hand("left", skin, nail);
    this.right = new Hand("right", skin, nail);
    this.player = new Player3D(skin);
    scene.add(this.left.group, this.right.group, this.player.group);

    const glow = softTexture((c, s) => {
      const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.3, "rgba(255,235,190,.55)");
      g.addColorStop(1, "rgba(255,220,150,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, s, s);
    });
    const ring = softTexture((c, s) => {
      c.strokeStyle = "#fff";
      c.lineWidth = 7;
      c.shadowColor = "#fff";
      c.shadowBlur = 12;
      c.beginPath();
      c.arc(s / 2, s / 2, s * 0.36, 0, 7);
      c.stroke();
    });
    const sprite = (map: THREE.Texture, color: string) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
      s.renderOrder = 5;
      scene.add(s);
      return s;
    };
    this.ring = sprite(ring, "#7fe3cd");
    this.node = sprite(glow, "#8ff5dc");

    const dg = new THREE.BufferGeometry();
    dg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(DUST * 3), 3));
    dg.setAttribute("color", new THREE.BufferAttribute(new Float32Array(DUST * 4), 4));
    this.dust = new THREE.Points(dg, new THREE.PointsMaterial({ map: glow, size: 0.85, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    this.dust.frustumCulled = false;
    this.rig.add(this.dust);

    const tg = new THREE.BufferGeometry();
    tg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3));
    const tc = new Float32Array(TRAIL * 8);
    const ti: number[] = [];
    for (let i = 0; i < TRAIL; i++) {
      const a = (1 - i / (TRAIL - 1)) ** 1.6;
      tc.set([1, 0.78, 0.36, a, 1, 0.78, 0.36, a], i * 8);
      if (i < TRAIL - 1) ti.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    tg.setAttribute("color", new THREE.BufferAttribute(tc, 4));
    tg.setIndex(ti);
    this.trail = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    this.trail.frustumCulled = false;
    this.rig.add(this.trail);

    const cam = () => new THREE.PerspectiveCamera(34, 1.6, 1, 600);
    this.cams = { bow: cam(), left: cam(), body: cam() };
    this.last = demoOf(this.tech).pose(0);
  }

  /* ---------- Điều khiển ---------- */
  setTech(t: DemoId) {
    if (t === this.tech) return;
    this.from = this.last;
    this.fade = 0;
    this.tech = t;
    this.time = 0;
  }
  seek(t: number) {
    this.time = t;
  }
  resize(w: number, h: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.size = { w, h, dpr };
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.tick(0);
  }
  drag(dx: number, dy: number) {
    this.orbit.held = true;
    this.orbit.yaw = Math.max(-0.75, Math.min(0.75, this.orbit.yaw - dx * 0.006));
    this.orbit.pitch = Math.max(-0.3, Math.min(0.45, this.orbit.pitch + dy * 0.005));
  }
  release() {
    this.orbit.held = false;
  }
  start() {
    cancelAnimationFrame(this.raf);
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      // Ứng dụng điện thoại: khung vẽ có cỡ cố định nên máy yếu thì vẽ thưa đi (frameGap) thay vì hạ độ nét
      const gap = (this.canvas as { frameGap?: number }).frameGap;
      if (gap && now - this.prev < gap) return;
      const dt = Math.min(gap ? 0.25 : 0.05, (now - this.prev) / 1000);
      this.prev = now;
      if (!this.visible || !this.size.w) return;
      this.tick(dt);
      // Máy yếu: hạ độ nét thay vì giật hình
      this.slow = lerp(this.slow, dt, 0.04);
      if (gap === undefined && this.slow > 0.042 && this.size.dpr > 1) {
        this.size.dpr = Math.max(1, this.size.dpr - 0.5);
        this.renderer.setPixelRatio(this.size.dpr);
        this.slow = 0.016;
      }
    };
    this.prev = performance.now();
    this.raf = requestAnimationFrame(loop);
  }
  dispose() {
    cancelAnimationFrame(this.raf);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      for (const q of Array.isArray(mat) ? mat : mat ? [mat] : []) {
        for (const v of Object.values(q)) if (v instanceof THREE.Texture) v.dispose();
        q.dispose();
      }
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
    // Trình duyệt chỉ cho mở khoảng 16 ngữ cảnh WebGL; lật nhiều bài học thì phải trả lại ngay
    this.renderer.forceContextLoss();
  }

  /* ---------- Một khung hình ---------- */
  tick(dt: number) {
    // Tốc độ đổi mềm khi bấm chậm / dừng
    this.speed = lerp(this.speed, this.playing ? this.rate : 0, 1 - Math.exp(-dt * 14));
    if (!this.playing && this.speed < 0.02) this.speed = 0;
    const demo = demoOf(this.tech);
    const heard = this.follow?.() ?? null;
    this.time = heard ?? (this.time + dt * this.speed) % demo.len;
    this.clock += dt * (this.playing ? 1 : 0);
    let pose = demo.pose(this.time);
    if (this.from && this.fade < 1) {
      this.fade = Math.min(1, this.fade + dt / 0.7);
      pose = mixPose(this.from, pose, smooth(0, 1, this.fade));
      if (this.fade === 1) this.from = null;
    }
    this.last = pose;
    this.apply(pose);
    this.render(dt);
  }

  private toWorld = (v: THREE.Vector3) => v.applyMatrix4(this.rig.matrix);

  /** Ma trận vĩ (trong trục đàn) khi lông vĩ ở vị trí s chạm dây. */
  private bowMatrix(p: Pose, out = new THREE.Matrix4()) {
    const c = stringAt(p.bowPlane, p.bowY);
    // Vĩ nảy xoay nhẹ quanh bàn tay nên góc cũng thay đổi
    const a = planeAngle(p.bowPlane) - p.bowLift * 0.012;
    const x = new V(-Math.cos(a), 0, -Math.sin(a));
    const lean = 0.2;
    const n = new V(-Math.sin(a), 0, Math.cos(a));
    const y = n.multiplyScalar(Math.cos(lean)).add(new V(0, Math.sin(lean), 0));
    const z = new V().crossVectors(x, y);
    const o = c.addScaledVector(y, p.bowLift + 0.05).addScaledVector(x, -p.bowS);
    return out.makeBasis(x, y, z).setPosition(o);
  }

  private apply(p: Pose) {
    const { rig, player } = this;
    if (p.raise < 1) {
      // Đưa đàn vòng ra trước một chút để không xuyên qua ngực
      blend(LOW, this.onShoulder, p.raise, rig.matrix);
      rig.matrix.elements[14] += 9 * Math.sin(Math.PI * p.raise);
    } else rig.matrix.copy(this.onShoulder);
    this.violin.group.visible = p.violin > 0.5;
    const M = rig.matrix;
    const inv = new THREE.Matrix4().copy(M).invert();
    const sway = Math.sin(this.clock * 0.9);
    const breathe = Math.sin(this.clock * 1.7);

    /* --- Vĩ và tay phải --- */
    let bm = this.bowMatrix(p);
    if (p.bowRest > 0) bm = blend(bm, new THREE.Matrix4().multiplyMatrices(inv, BOW_REST), p.bowRest);
    if (p.bowShow > 0) bm = blend(bm, new THREE.Matrix4().multiplyMatrices(inv, BOW_SHOW), p.bowShow);
    const press = 0.22 * (p.bowLift < 0.03 ? 1 : 0) * (0.6 + 0.4 * p.bowFlex);
    const twist = p.wrist * 0.2;
    // Thế cầm vĩ, tính trong trục của vĩ
    const F = new V(0.42 + twist, -0.3, 0.85).normalize();
    const D = new V(0.22, 1, 0.1).addScaledVector(F, -new V(0.22, 1, 0.1).dot(F)).normalize();
    const palmB = new THREE.Matrix4().makeBasis(new V().crossVectors(F, D), F, D);
    palmB.setPosition(new V(0.9, 5.4 - p.squeeze * 0.9, -2.3 - p.squeeze * 0.5).addScaledVector(F, -8.6));
    const hold: [number, number, number][] = [
      [4.5, 1.75, 1.0],
      [1.7, 1.15, 1.15],
      [-0.9, 0.95, 1.2],
      [-3.5, 2.95, 0.15],
      [0.7, 1.15, -0.95],
    ];
    // Ngón chưa đặt lên vĩ thì nhấc ra; ngón cái ở phía dưới cán
    hold.forEach((h, i) => {
      const g = p.grip[i];
      h[1] += i === 4 ? -1.6 * g : 2.3 * g;
      h[2] += i === 4 ? -2.4 * g : 1.7 * g;
    });
    const palmBow = new THREE.Matrix4().multiplyMatrices(bm, palmB);
    const tipsBow = hold.map((h) => new V(...h).applyMatrix4(bm));
    const poleBow = new V(0.15, 1, -0.05).transformDirection(bm);
    const thumbBow = new V(0.3, -0.35, -1).transformDirection(bm);

    let palm = palmBow, tips = tipsBow, bowM = bm;
    let poles = [poleBow, poleBow, poleBow, poleBow, thumbBow];
    if (p.pizz > 0.001) {
      // Tay gẩy: ngón cái tựa góc bàn phím, ngón trỏ móc dây, các ngón còn lại giữ vĩ
      const f = new V(-0.62, 0.55, -0.56).normalize();
      const d = new V(0.62, 0.05, 0.6);
      d.addScaledVector(f, -d.dot(f)).normalize();
      const sp = stringAt(p.pluckStr, 8.4);
      const px = new V().crossVectors(f, d);
      const pm = new THREE.Matrix4().makeBasis(px, f, d);
      pm.setPosition(new V(4.7 + p.pluckX * 0.25, 4.6, 7.9 + p.pluckZ * 0.2).addScaledVector(f, -8.6));
      const loc = (x: number, y: number, z: number) => new V(x, y, z).applyMatrix4(pm);
      const tp = [
        new V(sp.x + p.pluckX - 0.38, 8.4, sp.z + p.pluckZ + 0.28),
        loc(-0.7, 5.6, -2.9),
        loc(0.9, 5.3, -2.8),
        loc(2.3, 4.9, -2.6),
        new V(2.75, 6.3, 3.5),
      ];
      const bx = px.clone().negate().multiplyScalar(0.8).add(new V(0.35, 0.65, 0.5)).normalize();
      const by = d.clone().addScaledVector(bx, -d.dot(bx)).normalize();
      const bp = new THREE.Matrix4().makeBasis(bx, by, new V().crossVectors(bx, by));
      bp.setPosition(loc(0.4, 6.6, -1.7).addScaledVector(bx, 1.5).addScaledVector(by, -2));
      const k = p.pizz;
      palm = blend(palmBow, pm, k);
      bowM = blend(bm, bp, k);
      tips = tips.map((v, i) => v.lerp(tp[i], k));
      const pd = d.clone();
      poles = poles.map((v, i) => v.clone().lerp(i === 4 ? new V(0.3, -0.6, 0.5) : i === 0 ? new V(0.5, 0.2, 0.9) : pd, k).normalize());
    }
    this.bow.group.matrix.copy(bowM);
    this.bow.bend(p.bowS, press, p.bowFlex);
    const palmW = new THREE.Matrix4().multiplyMatrices(M, palm);
    const wr = new V().setFromMatrixPosition(palmW);
    player.shoulders[1].set(-15.4, -5.6 + breathe * 0.12, -1);
    player.shoulders[0].set(15.4, -5.2 + breathe * 0.12, -1);
    const pole = new V(-1, -0.75 + (1.5 - p.bowPlane) * 0.22, -0.1);
    const elbR = player.solveArm(1, wr, pole);
    const toDir = (v: THREE.Vector3) => v.transformDirection(M);
    const targets = (t: THREE.Vector3[], q: THREE.Vector3[]): DigitTarget[] => t.map((v, i) => ({ tip: this.toWorld(v), pole: toDir(q[i].clone()) }));
    this.right.pose(palmW, elbR, targets(tips, poles));
    player.dressArm(1, wr);

    /* --- Tay trái --- */
    const FL = new V(0.2, 0.06, 1).normalize();
    const XL = new V(0.08, 1, -0.1);
    XL.addScaledVector(FL, -XL.dot(FL)).normalize();
    const lp = new THREE.Matrix4().makeBasis(XL, FL, new V().crossVectors(XL, FL));
    lp.setPosition(new V(3.3, p.handY + 0.4, 0.45).addScaledVector(XL, -2.7).addScaledVector(FL, -8.4));
    // Lăn bàn tay quanh điểm bấm, về phía cuộn đàn
    if (Math.abs(p.rock) > 1e-4) {
      const a = p.rock * 0.28;
      const c = new V(0, p.handY - 2, 1.2);
      const r = new THREE.Matrix4().makeTranslation(c.x, c.y + p.rock * 0.55, c.z).multiply(new THREE.Matrix4().makeRotationX(-a)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
      lp.premultiply(r);
    }
    const lt: THREE.Vector3[] = [];
    const lq: THREE.Vector3[] = [];
    p.fingers.forEach((f, i) => {
      const s = stringAt(f.str, f.y);
      s.z += -boardGap(f.y) * f.press + TIP_R[i] * 0.86 + f.lift;
      s.x += 0.08 + f.lift * 0.35;
      lt.push(s);
      lq.push(new V(0.35, 0.22 + p.rock * 0.55, 1).normalize());
    });
    lt.push(new V(-1.95, p.handY + 0.5 + p.rock * 0.1, 0.85));
    lq.push(new V(-0.75, 0.35, -0.35));
    const place = (goal: THREE.Matrix4, tipsTo: THREE.Vector3[], polesTo: THREE.Vector3[], k: number) => {
      blend(lp, goal, k, lp);
      lt.forEach((v, i) => v.lerp(tipsTo[i], k));
      lq.forEach((v, i) => v.lerp(polesTo[i], k).normalize());
    };
    if (p.leftPeg > 0) {
      const g = pegGrip(p.pegTurn);
      place(g.palm, g.tips, g.poles, p.leftPeg);
    }
    if (p.leftBow > 0) {
      // Tay trái đỡ giữa cán vĩ, đối xứng với tay phải
      const f = new V(-0.3, -0.3, 0.85).normalize();
      const d = new V(-0.1, 1, 0.1);
      d.addScaledVector(f, -d.dot(f)).normalize();
      const g = new THREE.Matrix4().makeBasis(new V().crossVectors(f, d), f, d).setPosition(new V(43, 4.6, -2.3).addScaledVector(f, -8.6)).premultiply(bm);
      const at = [[40.5, 0.6, 1], [42.6, 0.4, 1.1], [44.9, 0.5, 1.1], [47, 1.2, 1], [42.8, 0.5, -0.9]].map(([x, y, z]) => new V(x, y, z).applyMatrix4(bm));
      const up = new V(0, 1, 0.25).transformDirection(bm), th = new V(-0.3, -0.2, -1).transformDirection(bm);
      place(g, at, [up, up, up, up, th], p.leftBow);
    }
    if (p.leftOff > 0) {
      const g = new THREE.Matrix4().multiplyMatrices(inv, LEFT_REST);
      const at = [[2.7, 16.4, -2.6], [0.9, 17.2, -2.8], [-1, 16.4, -2.8], [-2.9, 14.2, -2.6], [4.6, 8.6, -2.4]].map(([x, y, z]) => new V(x, y, z).applyMatrix4(g));
      const back = new V(0, 0.2, 1).transformDirection(g), side = new V(0.8, 0.2, 0.5).transformDirection(g);
      place(g, at, [back, back, back, back, side], p.leftOff);
    }
    const lpW = new THREE.Matrix4().multiplyMatrices(M, lp);
    const wl = new V().setFromMatrixPosition(lpW);
    const elbL = player.solveArm(0, wl, new V(0.15, -1, 0.35).lerp(new V(0.7, 0, -0.7), p.leftOff));
    this.left.pose(lpW, elbL, targets(lt, lq));
    player.dressArm(0, wl);

    /* --- Dây --- */
    const pulling = p.pizz > 0.99 && p.pluckZ < 0.001;
    p.strings.forEach((s, i) => {
      const f = p.fingers.reduce((a, q) => (Math.abs(q.str - i) < 0.01 && q.press > 0.02 && (a.press < 0.5 || q.y < a.y) ? q : a), { press: 0, y: s.stop } as { press: number; y: number });
      this.violin.setString(i, {
        amp: s.amp,
        mode: s.mode,
        stop: f.press > 0.02 ? f.y : s.stop,
        press: f.press,
        pull: pulling && Math.round(p.pluckStr) === i ? { y: 8.4, x: Math.max(0, p.pluckX + 0.25) } : undefined,
        clock: this.clock,
      });
    });

    this.violin.turnPeg(p.pegTurn);

    /* --- Đầu và nét mặt: nghiêng theo câu nhạc, chớp mắt --- */
    const stroke = (p.bowS - 32) / 24;
    const c = p.chin;
    player.head.position.set(1.9 * c, lerp(18.2, 16.8, c) + breathe * 0.1, lerp(1.6, 3.4, c));
    player.head.rotation.set(lerp(0.06, 0.22, c) + 0.02 * sway, lerp(0.22, 0.7, c) + 0.03 * stroke, -0.16 * c - 0.03 * sway - 0.02 * stroke, "YXZ");
    player.torso.rotation.set(0, 0.02 * stroke, 0.012 * sway);
    const b = this.clock % 3.7;
    const blink = b < 0.16 ? Math.abs(b / 0.08 - 1) : 1;
    player.face(0.86 * blink, [0.2, 0.3], 0.25 + 0.25 * p.level);

    this.effects(p);
  }

  private effects(p: Pose) {
    /* Vòng sáng ở chỗ đang nói tới */
    const focus = demoOf(this.tech).focus?.(this.time) ?? null;
    const pulse = 0.5 + 0.5 * Math.sin(this.clock * 4);
    this.ring.visible = focus !== null;
    if (focus) {
      const size = this.focusPoint(focus, this.ring.position);
      this.ring.scale.setScalar(size * (1 + 0.1 * pulse));
      (this.ring.material as THREE.SpriteMaterial).opacity = 0.3 + 0.3 * pulse;
    }

    /* Điểm nút của bồi âm */
    const nodeOn = Math.max(...p.strings.map((s) => s.mode));
    this.node.visible = nodeOn > 0.02;
    this.node.position.copy(this.toWorld(stringAt(2, STRING_LEN / 2)));
    this.node.scale.setScalar(2.6 + pulse);
    (this.node.material as THREE.SpriteMaterial).opacity = nodeOn * 0.9;

    /* Bụi nhựa thông: mỗi hạt sinh ra ở một thời điểm cố định nên tạm dừng vẫn đứng yên */
    const pos = this.dust.geometry.getAttribute("position") as THREE.BufferAttribute;
    const col = this.dust.geometry.getAttribute("color") as THREE.BufferAttribute;
    const rate = 46, life = 1.3;
    const lastId = Math.floor(this.time * rate);
    const demo = demoOf(this.tech);
    for (let i = 0; i < DUST; i++) {
      const id = lastId - i;
      const born = id / rate;
      const age = this.time - born;
      let a = 0;
      if (born >= 0 && age < life && p.pizz < 0.5 && this.fade === 1) {
        const q = demo.pose(born);
        const q0 = demo.pose(Math.max(0, born - 0.02));
        const v = Math.abs(q.bowS - q0.bowS) / 0.02;
        const touch = q.bowLift < 0.05;
        // Vĩ nảy tung bụi mạnh ngay lúc chạm dây
        const amount = this.tech === "spiccato" ? 1 : Math.min(1, v / 26);
        if (touch && amount > 0.05) {
          const c = stringAt(q.bowPlane, q.bowY);
          const h1 = hash(id), h2 = hash(id + 0.31), h3 = hash(id + 0.77);
          const e = 1 - Math.exp(-age * 2.6);
          pos.setXYZ(i, c.x + (h1 - 0.5) * 3.4 * e, c.y + (h2 - 0.4) * 2.4 * e, c.z + 0.2 + (0.6 + h3 * 2.4) * e - age * age * 0.5);
          a = amount * 0.42 * (1 - age / life) ** 2;
        }
      }
      col.setXYZW(i, 1, 0.92, 0.76, a);
    }
    pos.needsUpdate = col.needsUpdate = true;

    /* Vệt chuyển động: theo gót vĩ, đầu ngón hoặc cả bàn tay */
    const showTrail = this.fade === 1 && ["spiccato", "bariolage", "tremolo", "pizzicato", "trill", "shifting"].includes(this.tech);
    this.trail.visible = showTrail;
    if (showTrail) {
      const tp = this.trail.geometry.getAttribute("position") as THREE.BufferAttribute;
      const span = this.tech === "tremolo" || this.tech === "trill" ? 0.12 : 0.42;
      const a = new V(), b = new V(), m = new THREE.Matrix4();
      for (let i = 0; i < TRAIL; i++) {
        const q = demo.pose(Math.max(0, this.time - (i / TRAIL) * span));
        if (this.tech === "pizzicato") {
          const s = stringAt(q.pluckStr, 8.4);
          a.set(s.x + q.pluckX - 0.3, 8.0, s.z + q.pluckZ + 0.1);
          b.set(a.x, 8.9, a.z);
        } else if (this.tech === "trill" || this.tech === "shifting") {
          const f = q.fingers[this.tech === "trill" ? 1 : 0];
          stringAt(f.str, f.y, a);
          a.z += f.lift + 0.15;
          a.x -= 0.5;
          b.copy(a);
          b.x += 1;
        } else {
          this.bowMatrix(q, m);
          // Một điểm đánh dấu cố định trên lông vĩ
          const mark = this.tech === "tremolo" ? 51 : this.tech === "spiccato" ? 21.7 : 32;
          a.set(mark, -0.15, 0.62).applyMatrix4(m);
          b.set(mark, 0.65, 0.62).applyMatrix4(m);
        }
        tp.setXYZ(i * 2, a.x, a.y, a.z);
        tp.setXYZ(i * 2 + 1, b.x, b.y, b.z);
      }
      tp.needsUpdate = true;
    }
  }

  /** Đặt `out` vào chỗ cần nhấn mạnh, trả về cỡ vòng sáng. */
  private focusPoint(f: Focus, out: THREE.Vector3): number {
    if ("at" in f) {
      this.place(out.set(...f.at), f.frame);
      return f.size ?? 6;
    }
    if ("rfinger" in f) out.copy(this.right.joints[f.rfinger][3]);
    else if ("lfinger" in f) out.copy(this.left.joints[f.lfinger][3]);
    else if (f.driver === "lwrist" || f.driver === "rwrist") {
      out.setFromMatrixPosition((f.driver === "lwrist" ? this.left : this.right).mesh.skeleton.bones[0].matrixWorld);
      return 7.5;
    } else if (f.driver === "lknuckle") out.copy(this.left.joints[1][0]);
    else if (f.driver === "ltip") out.copy(this.left.joints[3][3]);
    else out.copy(this.right.joints[0][3]);
    return 3.4;
  }

  /** Đổi một điểm từ trục đàn / trục vĩ sang trục của cảnh. */
  private place(v: THREE.Vector3, frame: Frame) {
    if (frame === "bow") v.applyMatrix4(this.bow.group.matrix);
    return frame === "world" ? v : this.toWorld(v);
  }

  private shot(view: ViewId, main = false): { pos: THREE.Vector3; look: THREE.Vector3; fov: number } {
    const demo = demoOf(this.tech);
    const own = (main && demo.tour?.[demo.cue(this.time)]) || demo.shots?.[view];
    const s: Shot = own ?? { ...SHOTS[view], ...SHOT_FIX[this.tech]?.[view] };
    const frame = s.frame ?? (view === "body" ? "world" : "rig");
    return { pos: this.place(new V(...s.pos), frame), look: this.place(new V(...s.look), frame), fov: s.fov };
  }

  private aim(cam: THREE.PerspectiveCamera, pos: THREE.Vector3, look: THREE.Vector3, fov: number, aspect: number) {
    cam.position.copy(pos);
    cam.up.set(0, 1, 0);
    cam.lookAt(look);
    cam.aspect = aspect;
    // Khung dọc hơn 16:10 thì mở rộng góc nhìn để không cắt hai bên
    const k = Math.max(1, 1.6 / aspect);
    cam.fov = (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * k) * 180) / Math.PI;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  private render(dt: number) {
    const r = this.renderer;
    const { w, h } = this.size;
    if (!w) return;
    this.scene.updateMatrixWorld();
    r.shadowMap.needsUpdate = true;

    // Ba ô nhỏ: mỗi khung hình quay một góc rồi chép ra canvas nhỏ
    const rest = dt > 0 && (this.canvas as { resting?: () => boolean }).resting?.();
    const usable = rest ? [] : this.thumbs.filter((t) => t.canvas.width > 0);
    if (usable.length) {
      const list = dt === 0 ? usable : [usable[this.thumbTurn++ % usable.length]];
      for (const t of list) {
        const pr = r.getPixelRatio();
        const tw = Math.min(t.canvas.width, Math.floor(w * pr)), th = Math.round((tw * t.canvas.height) / t.canvas.width);
        const s = this.shot(t.view);
        this.aim(this.cams[t.view], s.pos, s.look, s.fov, tw / th);
        r.setViewport(0, 0, tw / pr, th / pr);
        r.setScissor(0, 0, tw / pr, th / pr);
        r.setScissorTest(true);
        r.render(this.scene, this.cams[t.view]);
        const c = t.canvas.getContext("2d")!;
        const H = this.canvas.height;
        c.drawImage(this.canvas, 0, H - th, tw, th, 0, 0, t.canvas.width, t.canvas.height);
      }
      r.setScissorTest(false);
      r.setViewport(0, 0, w, h);
    }

    // Góc chính: máy bay mềm sang vị trí mới, hơi trôi nhẹ như cầm tay
    const s = this.shot(this.view, true);
    const o = this.orbit;
    if (!o.held) {
      const k = Math.exp(-dt * 2.2);
      o.yaw *= k;
      o.pitch *= k;
    }
    const arm = s.pos.clone().sub(s.look);
    const sph = new THREE.Spherical().setFromVector3(arm);
    sph.theta += o.yaw + 0.025 * Math.sin(this.clock * 0.35);
    sph.phi = Math.max(0.15, Math.min(1.75, sph.phi - o.pitch + 0.012 * Math.sin(this.clock * 0.5)));
    s.pos.setFromSpherical(sph).add(s.look);
    if (!this.placed || dt === 0) {
      this.main.position.copy(s.pos);
      this.mainLook.copy(s.look);
      this.main.userData.fov = s.fov;
      this.placed = true;
    } else {
      const k = 1 - Math.exp(-dt * (o.held ? 14 : 4.5));
      this.main.position.lerp(s.pos, k);
      this.mainLook.lerp(s.look, k);
      this.main.userData.fov = lerp(this.main.userData.fov, s.fov, k);
    }
    this.aim(this.main, this.main.position.clone(), this.mainLook, this.main.userData.fov, w / h);
    r.render(this.scene, this.main);
    this.onFrame?.(this.time, this.anchors());
  }

  /** Điểm gắn nhãn trên màn hình: [điểm chính của kỹ thuật, khớp phát lực]. */
  private anchors(): Anchor[] {
    const p = this.last;
    const main = new V();
    if (this.tech === "harmonic") this.toWorld(stringAt(2, STRING_LEN / 2, main));
    else if (this.tech === "vibrato") main.copy(this.left.joints[1][3]);
    else if (this.tech === "trill") main.copy(this.left.joints[1][3]);
    else if (this.tech === "shifting") main.copy(this.left.joints[0][3]);
    else if (this.tech === "pizzicato") main.copy(this.right.joints[0][3]);
    else this.toWorld(stringAt(p.bowPlane, p.bowY, main));
    const d = demoOf(this.tech);
    if (d.melody) {
      // Bài có nốt: góc tay trái theo ngón đang bấm, góc toàn thân theo cổ tay phải
      const f = d.focus?.(this.time);
      if (this.view === "left" && f) this.focusPoint(f, main);
    }
    const lit = this.ring.position.clone();
    if (d.melody) this.focusPoint({ driver: "rwrist" }, lit);
    const pointed = d.melody ? true : this.ring.visible;
    return [main, lit].map((v, i) => {
      v.project(this.main);
      return { x: (v.x * 0.5 + 0.5) * this.size.w, y: (-v.y * 0.5 + 0.5) * this.size.h, show: (i === 0 || pointed) && Math.abs(v.x) < 0.94 && Math.abs(v.y) < 0.9 && v.z < 1 };
    });
  }
}

function blend(a: THREE.Matrix4, b: THREE.Matrix4, k: number, out = new THREE.Matrix4()) {
  const pa = new V(), pb = new V(), s = new V(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  a.decompose(pa, qa, s);
  b.decompose(pb, qb, s);
  return out.compose(pa.lerp(pb, k), qa.slerp(qb, k), new V(1, 1, 1));
}

/** Tay trái nắm trục dây La (trong trục đàn): ngón cái và ngón trỏ kẹp hai mặt trục, xoay cùng trục. */
function pegGrip(turn: number) {
  const head = new V(4.1, 38.8, 0.1);
  const f = new V(-0.86, 0.38, 0.34).normalize();
  const d = new V(0.1, 0.5, 0.86);
  d.addScaledVector(f, -d.dot(f)).normalize();
  const palm = new THREE.Matrix4().makeBasis(new V().crossVectors(f, d), f, d).setPosition(head.clone().addScaledVector(f, -14.2).addScaledVector(d, 1.6));
  palm.premultiply(new THREE.Matrix4().makeTranslation(head.x, head.y, head.z).multiply(new THREE.Matrix4().makeRotationX(turn * 0.5)).multiply(new THREE.Matrix4().makeTranslation(-head.x, -head.y, -head.z)));
  const around = (r: number, a: number, x = 0) => new V(head.x + x, head.y + r * Math.cos(a), head.z + r * Math.sin(a));
  const a = turn + 0.6;
  const tips = [around(0.95, a, 0.1), around(1.15, a - 0.75, 0.7), around(2.4, a - 0.9, 1.6), around(3.2, a - 1, 2.4), around(0.95, a + Math.PI, 0.1)];
  const poles = [d, d, d, d, d.clone().negate()].map((v, i) => v.clone().add(new V(i === 4 ? 0.4 : 0, i === 4 ? -0.4 : 0.6, 0)).normalize());
  return { palm, tips, poles };
}

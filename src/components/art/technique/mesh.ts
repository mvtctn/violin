import * as THREE from "three";

export type Sdf = (x: number, y: number, z: number) => number;
export type Vec = [number, number, number];

/** Hợp hai khối với mối nối tròn (k càng lớn càng mềm). */
export function smin(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** Hình nón cụt hai đầu tròn giữa a và b. */
export function cone(a: Vec, b: Vec, ra: number, rb: number): Sdf {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const l2 = bx * bx + by * by + bz * bz;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const h = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / l2));
    const dx = px - bx * h, dy = py - by * h, dz = pz - bz * h;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * h);
  };
}

export function ellipsoid(c: Vec, r: Vec): Sdf {
  const [cx, cy, cz] = c;
  const ix = 1 / r[0], iy = 1 / r[1], iz = 1 / r[2];
  const deep = -Math.min(...r);
  // Math.hypot chậm hơn căn bậc hai nhiều lần, mà hàm này chạy hàng triệu lượt
  return (x, y, z) => {
    const ux = (x - cx) * ix, uy = (y - cy) * iy, uz = (z - cz) * iz;
    const wx = ux * ix, wy = uy * iy, wz = uz * iz;
    const k0 = Math.sqrt(ux * ux + uy * uy + uz * uz);
    const k1 = Math.sqrt(wx * wx + wy * wy + wz * wz);
    return k1 < 1e-9 ? deep : (k0 * (k0 - 1)) / k1;
  };
}

/** Dựng lưới tam giác mịn từ hàm khoảng cách (surface nets). */
export function meshSdf(sdf: Sdf, min: Vec, max: Vec, cell: number): THREE.BufferGeometry {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / cell) + 1);
  const [nx, ny, nz] = n;
  const val = new Float32Array(nx * ny * nz);
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  // Chia thành các khối 4 ô: khối nào ở xa bề mặt thì chỉ cần dấu trong/ngoài, khỏi tính từng điểm.
  // Hàm khoảng cách chỉ gần đúng nên chừa biên rộng hơn nửa đường chéo khối.
  const B = 4;
  const far = B * cell * 0.5 * Math.sqrt(3) * 1.4;
  for (let k0 = 0; k0 < nz; k0 += B)
    for (let j0 = 0; j0 < ny; j0 += B)
      for (let i0 = 0; i0 < nx; i0 += B) {
        const mid = sdf(min[0] + (i0 + B / 2) * cell, min[1] + (j0 + B / 2) * cell, min[2] + (k0 + B / 2) * cell);
        const skip = Math.abs(mid) > far;
        for (let k = k0; k < Math.min(nz, k0 + B); k++)
          for (let j = j0; j < Math.min(ny, j0 + B); j++)
            for (let i = i0; i < Math.min(nx, i0 + B); i++) val[at(i, j, k)] = skip ? mid : sdf(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
      }

  const pos: number[] = [];
  const idx: number[] = [];
  const vert = new Int32Array(nx * ny * nz).fill(-1);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const o = at(i, j, k), up = nx * ny;
        const inside = val[o] < 0;
        if (inside === val[o + 1] < 0 && inside === val[o + nx] < 0 && inside === val[o + nx + 1] < 0 && inside === val[o + up] < 0 && inside === val[o + up + 1] < 0 && inside === val[o + up + nx] < 0 && inside === val[o + up + nx + 1] < 0) continue;
        let sx = 0, sy = 0, sz = 0, c = 0;
        const edge = (i0: number, j0: number, k0: number, i1: number, j1: number, k1: number) => {
          const a = val[at(i + i0, j + j0, k + k0)], b = val[at(i + i1, j + j1, k + k1)];
          if (a < 0 === b < 0) return;
          const h = a / (a - b);
          sx += i0 + (i1 - i0) * h;
          sy += j0 + (j1 - j0) * h;
          sz += k0 + (k1 - k0) * h;
          c++;
        };
        for (let a = 0; a < 2; a++)
          for (let b = 0; b < 2; b++) {
            edge(0, a, b, 1, a, b);
            edge(a, 0, b, a, 1, b);
            edge(a, b, 0, a, b, 1);
          }
        if (!c) continue;
        vert[at(i, j, k)] = pos.length / 3;
        pos.push(min[0] + (i + sx / c) * cell, min[1] + (j + sy / c) * cell, min[2] + (k + sz / c) * cell);
      }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c);
    else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const v = val[at(i, j, k)] < 0;
        if (v !== val[at(i + 1, j, k)] < 0) quad(vert[at(i, j - 1, k - 1)], vert[at(i, j, k - 1)], vert[at(i, j, k)], vert[at(i, j - 1, k)], !v);
        if (v !== val[at(i, j + 1, k)] < 0) quad(vert[at(i - 1, j, k - 1)], vert[at(i - 1, j, k)], vert[at(i, j, k)], vert[at(i, j, k - 1)], !v);
        if (v !== val[at(i, j, k + 1)] < 0) quad(vert[at(i - 1, j - 1, k)], vert[at(i, j - 1, k)], vert[at(i, j, k)], vert[at(i - 1, j, k)], !v);
      }

  // Pháp tuyến lấy từ độ dốc của hàm khoảng cách nên bề mặt mịn dù lưới thưa
  const nor = new Float32Array(pos.length);
  const e = cell * 0.5;
  for (let q = 0; q < pos.length; q += 3) {
    const x = pos[q], y = pos[q + 1], z = pos[q + 2];
    const gx = sdf(x + e, y, z) - sdf(x - e, y, z);
    const gy = sdf(x, y + e, z) - sdf(x, y - e, z);
    const gz = sdf(x, y, z + e) - sdf(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1;
    nor[q] = gx / l;
    nor[q + 1] = gy / l;
    nor[q + 2] = gz / l;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/** Tô màu từng đỉnh theo vị trí. */
export function paint(g: THREE.BufferGeometry, color: (x: number, y: number, z: number, out: THREE.Color) => void) {
  const p = g.getAttribute("position");
  const out = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    color(p.getX(i), p.getY(i), p.getZ(i), c);
    c.toArray(out, i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(out, 3));
  return g;
}

/** Ống mềm cập nhật từng khung hình: tay áo, dây đàn, cán vĩ. */
export class SoftTube {
  readonly geometry = new THREE.BufferGeometry();
  private pos: Float32Array;
  private nor: Float32Array;
  constructor(private rings: number, private sides: number) {
    const count = rings * (sides + 1);
    this.pos = new Float32Array(count * 3);
    this.nor = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    const idx: number[] = [];
    for (let i = 0; i < rings; i++)
      for (let j = 0; j <= sides; j++) {
        const a = i * (sides + 1) + j;
        uv[a * 2] = j / sides;
        uv[a * 2 + 1] = i / (rings - 1);
        if (i < rings - 1 && j < sides) idx.push(a, a + 1, a + sides + 1, a + 1, a + sides + 2, a + sides + 1);
      }
    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute("normal", new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    this.geometry.setIndex(idx);
  }
  private t = new THREE.Vector3();
  private n = new THREE.Vector3();
  private b = new THREE.Vector3();
  private p = new THREE.Vector3();
  private q = new THREE.Vector3();
  /** `path(u, out)` với u chạy 0..1; `radius(u, góc)` */
  update(path: (u: number, out: THREE.Vector3) => void, radius: (u: number, a: number) => number, side: THREE.Vector3) {
    const { t, n, b, p, q } = this;
    for (let i = 0; i < this.rings; i++) {
      const u = i / (this.rings - 1);
      path(Math.min(1, u + 0.01), q);
      path(Math.max(0, u - 0.01), t);
      const ds = t.distanceTo(q) || 1;
      t.subVectors(q, t).normalize();
      path(u, p);
      n.copy(side).addScaledVector(t, -side.dot(t)).normalize();
      b.crossVectors(t, n);
      for (let j = 0; j <= this.sides; j++) {
        const a = (j / this.sides) * Math.PI * 2;
        const r = radius(u, a);
        // Pháp tuyến nghiêng theo độ phình nên nếp vải bắt sáng đúng
        const slope = (radius(Math.min(1, u + 0.01), a) - radius(Math.max(0, u - 0.01), a)) / ds;
        const f = 1 / Math.hypot(1, slope);
        const c = Math.cos(a), s = Math.sin(a);
        const k = (i * (this.sides + 1) + j) * 3;
        const x = n.x * c + b.x * s, y = n.y * c + b.y * s, z = n.z * c + b.z * s;
        this.nor[k] = (x - t.x * slope) * f;
        this.nor[k + 1] = (y - t.y * slope) * f;
        this.nor[k + 2] = (z - t.z * slope) * f;
        this.pos[k] = p.x + x * r;
        this.pos[k + 1] = p.y + y * r;
        this.pos[k + 2] = p.z + z * r;
      }
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.normal.needsUpdate = true;
  }
}

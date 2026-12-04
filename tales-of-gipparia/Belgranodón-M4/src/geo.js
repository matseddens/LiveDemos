// Constructores de geometría low poly, facetada (normales por cara), con UV
// proporcionales al tamaño real para que las texturas se repitan de forma
// uniforme, y un atributo de color por vértice para teñir partes.
import * as THREE from 'three';

export class GeoBuilder {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.col = [];
    this.color = [1, 1, 1];
    this.uvScale = 0.25;
  }

  setColor(hex) {
    this.color = [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
    return this;
  }

  setUvScale(s) {
    this.uvScale = s;
    return this;
  }

  tri(a, b, c, ua, ub, uc) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let i = 0; i < 3; i++) this.nor.push(nx, ny, nz);
    this.uv.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
    for (let i = 0; i < 3; i++) this.col.push(this.color[0], this.color[1], this.color[2]);
  }

  /** Cuadrilátero a,b,c,d en sentido antihorario visto desde fuera. */
  quad(a, b, c, d, uv) {
    const s = this.uvScale;
    let ua, ub, uc, ud;
    if (uv) {
      [ua, ub, uc, ud] = uv;
    } else {
      const lu = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * s;
      const lv = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]) * s;
      ua = [0, 0]; ub = [lu, 0]; uc = [lu, lv]; ud = [0, lv];
    }
    this.tri(a, b, c, ua, ub, uc);
    this.tri(a, c, d, ua, uc, ud);
  }

  /**
   * Hexaedro a partir de 8 esquinas: b0..b3 abajo y t0..t3 arriba, en orden
   * b0 = frente-izquierda, b1 = frente-derecha, b2 = atrás-derecha, b3 = atrás-izquierda.
   */
  hexa(b0, b1, b2, b3, t0, t1, t2, t3, opts = {}) {
    const s = this.uvScale;
    const uv = opts.uv;
    const top = opts.noTop ? null : [t0, t1, t2, t3];
    const bottom = opts.noBottom ? null : [b0, b3, b2, b1];
    this.quad(b0, b1, t1, t0, uv && uv.front);
    this.quad(b1, b2, t2, t1, uv && uv.right);
    this.quad(b2, b3, t3, t2, uv && uv.back);
    this.quad(b3, b0, t0, t3, uv && uv.left);
    if (top) this.quad(top[0], top[1], top[2], top[3], uv && uv.top);
    if (bottom) this.quad(bottom[0], bottom[1], bottom[2], bottom[3], uv && uv.bottom);
    void s;
    return this;
  }

  /**
   * Caja o tronco de pirámide centrado en X/Z con base en y0.
   * wb/db = ancho/profundidad de la base, wt/dt = de la cima.
   */
  taper(wb, db, wt, dt, h, y0 = 0, opts = {}) {
    const ox = opts.offsetX || 0;
    const oz = opts.offsetZ || 0;
    const b = [
      [-wb / 2, y0, db / 2], [wb / 2, y0, db / 2], [wb / 2, y0, -db / 2], [-wb / 2, y0, -db / 2],
    ];
    const t = [
      [-wt / 2 + ox, y0 + h, dt / 2 + oz], [wt / 2 + ox, y0 + h, dt / 2 + oz],
      [wt / 2 + ox, y0 + h, -dt / 2 + oz], [-wt / 2 + ox, y0 + h, -dt / 2 + oz],
    ];
    return this.hexa(b[0], b[1], b[2], b[3], t[0], t[1], t[2], t[3], opts);
  }

  box(w, h, d, y0 = 0, opts = {}) {
    return this.taper(w, d, w, d, h, y0, opts);
  }

  /**
   * Prisma: polígono convexo en el plano XY (antihorario visto desde +Z)
   * extruido entre z0 y z1.
   */
  prismXY(points, z0, z1, opts = {}) {
    const n = points.length;
    const s = this.uvScale;
    // cara frontal (+Z)
    const f = points.map((p) => [p[0], p[1], z1]);
    for (let i = 1; i < n - 1; i++) {
      const a = f[0], b = f[i], c = f[i + 1];
      const u = (p) => [(p[0] - points[0][0]) * s, (p[1] - points[0][1]) * s];
      this.tri(a, b, c, u(a), u(b), u(c));
    }
    if (!opts.noBack) {
      const k = points.map((p) => [p[0], p[1], z0]);
      for (let i = 1; i < n - 1; i++) {
        const a = k[0], b = k[i + 1], c = k[i];
        const u = (p) => [(p[0] - points[0][0]) * s, (p[1] - points[0][1]) * s];
        this.tri(a, b, c, u(a), u(b), u(c));
      }
    }
    for (let i = 0; i < n; i++) {
      const p = points[i];
      const q = points[(i + 1) % n];
      this.quad([p[0], p[1], z1], [q[0], q[1], z1], [q[0], q[1], z0], [p[0], p[1], z0]);
    }
    return this;
  }

  /** Disco (cilindro con eje Z) con tapa frontal mapeada a la textura completa. */
  disc(r, seg, z0, z1, opts = {}) {
    const front = [];
    const back = [];
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      front.push([x, y, z1]);
      back.push([x, y, z0]);
    }
    const uvOf = (p) => [0.5 + p[0] / (2 * r), 0.5 + p[1] / (2 * r)];
    const c1 = [0, 0, z1];
    const c0 = [0, 0, z0];
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      this.tri(c1, front[i], front[j], [0.5, 0.5], uvOf(front[i]), uvOf(front[j]));
      if (!opts.noBack) this.tri(c0, back[j], back[i], [0.5, 0.5], uvOf(back[j]), uvOf(back[i]));
      this.quad(front[i], back[i], back[j], front[j]);
    }
    return this;
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.col), 3));
    g.computeBoundingSphere();
    return g;
  }
}

/** Concatena geometrías no indexadas con los mismos atributos. */
export function mergeGeos(geos) {
  const names = ['position', 'normal', 'uv', 'color'];
  const out = new THREE.BufferGeometry();
  for (const name of names) {
    const size = name === 'uv' ? 2 : 3;
    let total = 0;
    for (const g of geos) total += g.getAttribute(name).array.length;
    const arr = new Float32Array(total);
    let o = 0;
    for (const g of geos) {
      arr.set(g.getAttribute(name).array, o);
      o += g.getAttribute(name).array.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  out.computeBoundingSphere();
  return out;
}

/** Geometría de una bandera: plano en XY, con uv.x = distancia al mástil. */
export function flagGeometry(w, h, segW = 8, segH = 3) {
  const g = new THREE.PlaneGeometry(w, h, segW, segH);
  g.translate(w / 2, 0, 0); // el mástil queda en x = 0
  return g;
}

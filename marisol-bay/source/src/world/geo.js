// Tiny geometry accumulator: push quads and boxes with world-space UVs and vertex colours,
// then build one BufferGeometry per material. Keeps draw calls low.
import * as THREE from 'three';

export class GeoBuilder {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; }
  get count() { return this.p.length / 3; }
  /** quad from 4 corners (counter-clockwise seen from the front), uv per corner, colour */
  quad(a, b, c, d, uva, uvb, uvc, uvd, col = [1, 1, 1]) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const [P, U] of [[a, uva], [b, uvb], [c, uvc], [a, uva], [c, uvc], [d, uvd]]) {
      this.p.push(P[0], P[1], P[2]); this.n.push(nx, ny, nz); this.uv.push(U[0], U[1]); this.c.push(col[0], col[1], col[2]);
    }
  }
  /** horizontal rectangle facing up, UV from world x/z scaled */
  top(minX, maxX, minZ, maxZ, y, scale = 0.1, col) {
    this.quad([minX, y, maxZ], [maxX, y, maxZ], [maxX, y, minZ], [minX, y, minZ],
      [minX * scale, maxZ * scale], [maxX * scale, maxZ * scale], [maxX * scale, minZ * scale], [minX * scale, minZ * scale], col);
  }
  /** vertical wall from (x0,z0) to (x1,z1), outward normal on the right side when walking x0->x1 seen from above with y up */
  wall(x0, z0, x1, z1, y0, y1, uScale, vScale, uOff = 0, vOff = 0, col) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const u0 = uOff, u1 = uOff + len * uScale, v0 = vOff + y0 * vScale, v1 = vOff + y1 * vScale;
    this.quad([x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], [u0, v0], [u1, v0], [u1, v1], [u0, v1], col);
  }
  /** axis aligned box with walls outward and a top; no bottom */
  box(minX, maxX, minY, maxY, minZ, maxZ, uScale = 0.25, vScale = 0.25, col, withTop = true) {
    // walls counter-clockwise seen from above so normals face out
    this.wall(minX, maxZ, maxX, maxZ, minY, maxY, uScale, vScale, 0, 0, col); // south (+z)
    this.wall(maxX, maxZ, maxX, minZ, minY, maxY, uScale, vScale, 0, 0, col); // east
    this.wall(maxX, minZ, minX, minZ, minY, maxY, uScale, vScale, 0, 0, col); // north
    this.wall(minX, minZ, minX, maxZ, minY, maxY, uScale, vScale, 0, 0, col); // west
    if (withTop) this.top(minX, maxX, minZ, maxZ, maxY, uScale, col);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

export function colorOf(hex) {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

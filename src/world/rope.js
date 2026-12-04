// Lightweight Verlet clay strand / pull-cord with ground + sphere collisions.
import * as THREE from "three";

const MIN_GRAB_INDEX = 2;
const GRAB_FOLLOW = 75;
const SUBSTEPS = 4;
const MAX_DT = 0.05;
const PICK_SCREEN = 0.045;

class Grab {
  constructor(rope) {
    this.rope = rope;
    this.active = false;
    this.index = 0;
    this.target = new THREE.Vector3();
  }
  move(target) {
    this.target.copy(target);
    this.rope.wake();
  }
  release() {
    this.active = false;
    this.rope.wake();
  }
}

export class ClayRope {
  constructor({ groundAt, material, maxPoints = 80, segment = 0.09, radius = 0.048, colliders = [] }) {
    this.groundAt = groundAt;
    this.maxPoints = maxPoints;
    this.segment = segment;
    this.radius = radius;
    this.colliders = colliders;

    this.count = 0;
    this.pos = new Float32Array(maxPoints * 3);
    this.prev = new Float32Array(maxPoints * 3);
    this.anchor = new THREE.Vector3();
    this.anchored = false;
    this.grabSlot = new Grab(this);
    this.sleeping = false;

    this.radialSegments = 8;
    this.cs = new Float32Array(this.radialSegments + 1);
    this.sn = new Float32Array(this.radialSegments + 1);
    for (let j = 0; j <= this.radialSegments; j++) {
      this.cs[j] = Math.cos((j / this.radialSegments) * Math.PI * 2);
      this.sn[j] = Math.sin((j / this.radialSegments) * Math.PI * 2);
    }
    this.buildMesh(material);
  }

  buildMesh(material) {
    const R = this.radialSegments;
    const R1 = R + 1;
    const rings = this.maxPoints;
    const geo = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(new Float32Array(rings * R1 * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.norAttr = new THREE.BufferAttribute(new Float32Array(rings * R1 * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.uvAttr = new THREE.BufferAttribute(new Float32Array(rings * R1 * 2), 2).setUsage(THREE.DynamicDrawUsage);
    const index = new Uint32Array((rings - 1) * R * 6);
    let w = 0;
    for (let r = 0; r < rings - 1; r++) {
      for (let j = 0; j < R; j++) {
        const a = r * R1 + j;
        const b = a + 1;
        const c = (r + 1) * R1 + j;
        const d = c + 1;
        index[w++] = a;
        index[w++] = b;
        index[w++] = c;
        index[w++] = b;
        index[w++] = d;
        index[w++] = c;
      }
    }
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    geo.setAttribute("position", this.posAttr);
    geo.setAttribute("normal", this.norAttr);
    geo.setAttribute("uv", this.uvAttr);
    geo.setDrawRange(0, 0);

    this.mesh = new THREE.Mesh(geo, material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.raycast = () => {};
  }

  wake() {
    this.sleeping = false;
  }

  setAnchor(v) {
    this.anchor.copy(v);
    this.anchored = true;
    if (this.count > 0) {
      this.pos[0] = v.x;
      this.pos[1] = v.y;
      this.pos[2] = v.z;
    }
  }

  setPath(points) {
    const n = Math.min(points.length, this.maxPoints);
    this.count = n;
    for (let i = 0; i < n; i++) {
      const p = points[i];
      const o = i * 3;
      this.pos[o] = this.prev[o] = p.x;
      this.pos[o + 1] = this.prev[o + 1] = p.y;
      this.pos[o + 2] = this.prev[o + 2] = p.z;
    }
    this.wake();
    this.syncMesh();
  }

  reel() {
    if (this.count <= 3) return false;
    for (let i = 0; i < (this.count - 1) * 3; i++) {
      this.pos[i] = this.pos[i + 3];
      this.prev[i] = this.prev[i + 3];
    }
    this.count--;
    this.wake();
    return true;
  }

  positionOf(i, out) {
    const k = Math.max(0, Math.min(this.count - 1, i)) * 3;
    return out.set(this.pos[k], this.pos[k + 1], this.pos[k + 2]);
  }

  grab(index = this.count - 1) {
    if (this.count < 3) return null;
    const raw = Number.isFinite(index) ? index : this.count - 1;
    const idx = Math.max(MIN_GRAB_INDEX, Math.min(this.count - 1, raw));
    this.grabSlot.index = idx;
    this.grabSlot.active = true;
    this.positionOf(idx, this.grabSlot.target);
    this.wake();
    return this.grabSlot;
  }

  releaseAll() {
    this.grabSlot.active = false;
  }

  pullExcess(out) {
    if (!this.grabSlot.active || !this.anchored) return 0;
    const reach = this.grabSlot.index * this.segment;
    const dx = this.grabSlot.target.x - this.anchor.x;
    const dy = this.grabSlot.target.y - this.anchor.y;
    const dz = this.grabSlot.target.z - this.anchor.z;
    const dist = Math.hypot(dx, dy, dz);
    if (out) {
      const hl = Math.hypot(dx, dz) || 1;
      out.set(dx / hl, 0, dz / hl);
    }
    return Math.max(0, dist - reach);
  }

  pick(ray, camera) {
    if (this.count < 3 || !this.mesh.visible) return null;
    const p = new THREE.Vector3();
    const ndc = new THREE.Vector3();
    let best = null;
    for (let i = MIN_GRAB_INDEX; i < this.count; i++) {
      this.positionOf(i, p);
      ndc.copy(p).project(camera);
      if (ndc.z < -1 || ndc.z > 1) continue;
      const dist = ray.distanceToPoint(p);
      const camD = p.distanceTo(camera.position);
      const screenTol = Math.max(this.radius * 3.5, camD * PICK_SCREEN);
      if (dist <= screenTol && (!best || dist < best.distance)) {
        best = { distance: dist, index: i };
      }
    }
    return best;
  }

  nudgeTail(vx, vy, vz) {
    const start = Math.max(2, this.count - 6);
    for (let i = start; i < this.count; i++) {
      const w = (i - start + 1) / (this.count - start);
      const o = i * 3;
      this.prev[o] -= vx * w * 0.016;
      this.prev[o + 1] -= vy * w * 0.016;
      this.prev[o + 2] -= vz * w * 0.016;
    }
    this.wake();
  }

  update(dt) {
    if (this.count < 2 || !this.mesh.visible) return;
    dt = Math.min(dt, MAX_DT);
    const subDt = dt / SUBSTEPS;

    for (let s = 0; s < SUBSTEPS; s++) {
      for (let i = 0; i < this.count; i++) {
        if (i === 0 && this.anchored) continue;
        const o = i * 3;
        const vx = (this.pos[o] - this.prev[o]) * 0.94;
        const vy = (this.pos[o + 1] - this.prev[o + 1]) * 0.94;
        const vz = (this.pos[o + 2] - this.prev[o + 2]) * 0.94;
        this.prev[o] = this.pos[o];
        this.prev[o + 1] = this.pos[o + 1];
        this.prev[o + 2] = this.pos[o + 2];
        this.pos[o] += vx;
        this.pos[o + 1] += vy - 9.2 * subDt * subDt;
        this.pos[o + 2] += vz;
      }

      if (this.grabSlot.active) {
        const gi = this.grabSlot.index * 3;
        const k = 1 - Math.exp(-GRAB_FOLLOW * subDt);
        this.pos[gi] += (this.grabSlot.target.x - this.pos[gi]) * k;
        this.pos[gi + 1] += (this.grabSlot.target.y - this.pos[gi + 1]) * k;
        this.pos[gi + 2] += (this.grabSlot.target.z - this.pos[gi + 2]) * k;
      }

      for (let iter = 0; iter < 8; iter++) {
        if (this.anchored) {
          this.pos[0] = this.anchor.x;
          this.pos[1] = this.anchor.y;
          this.pos[2] = this.anchor.z;
        }
        for (let i = 0; i < this.count - 1; i++) {
          const a = i * 3;
          const b = a + 3;
          const dx = this.pos[b] - this.pos[a];
          const dy = this.pos[b + 1] - this.pos[a + 1];
          const dz = this.pos[b + 2] - this.pos[a + 2];
          const d = Math.hypot(dx, dy, dz) || 1e-6;
          const diff = (d - this.segment) / d;
          const wa = i === 0 && this.anchored ? 0 : 0.5;
          const wb = this.grabSlot.active && i + 1 === this.grabSlot.index ? 0.1 : 1 - wa;
          const sum = wa + wb || 1;
          this.pos[a] += dx * diff * (wa / sum);
          this.pos[a + 1] += dy * diff * (wa / sum);
          this.pos[a + 2] += dz * diff * (wa / sum);
          this.pos[b] -= dx * diff * (wb / sum);
          this.pos[b + 1] -= dy * diff * (wb / sum);
          this.pos[b + 2] -= dz * diff * (wb / sum);
        }

        // Ground & collider constraints
        for (let i = 1; i < this.count; i++) {
          const o = i * 3;
          const gy = this.groundAt(this.pos[o], this.pos[o + 2]) + this.radius * 0.85;
          if (this.pos[o + 1] < gy) {
            this.pos[o + 1] = gy;
          }
          for (const c of this.colliders) {
            if (i < (c.minIndex ?? 1)) continue;
            const dx = this.pos[o] - c.center.x;
            const dy = this.pos[o + 1] - c.center.y;
            const dz = this.pos[o + 2] - c.center.z;
            const minD = c.radius + this.radius;
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 < minD * minD && d2 > 1e-8) {
              const d = Math.sqrt(d2);
              const k = minD / d;
              this.pos[o] = c.center.x + dx * k;
              this.pos[o + 1] = c.center.y + dy * k;
              this.pos[o + 2] = c.center.z + dz * k;
            }
          }
        }
      }
    }

    this.syncMesh();
  }

  syncMesh() {
    const n = this.count;
    if (n < 2) {
      this.mesh.geometry.setDrawRange(0, 0);
      return;
    }
    const R = this.radialSegments;
    const R1 = R + 1;
    const pa = this.posAttr.array;
    const na = this.norAttr.array;
    const ua = this.uvAttr.array;

    const tan = new THREE.Vector3();
    const norm = new THREE.Vector3();
    const binorm = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i < n; i++) {
      const o = i * 3;
      const i0 = Math.max(0, i - 1) * 3;
      const i1 = Math.min(n - 1, i + 1) * 3;
      tan.set(this.pos[i1] - this.pos[i0], this.pos[i1 + 1] - this.pos[i0 + 1], this.pos[i1 + 2] - this.pos[i0 + 2]);
      if (tan.lengthSq() < 1e-8) tan.set(0, 0, 1);
      tan.normalize();
      binorm.crossVectors(tan, up);
      if (binorm.lengthSq() < 1e-5) binorm.set(1, 0, 0);
      binorm.normalize();
      norm.crossVectors(binorm, tan).normalize();

      const taper = i === n - 1 ? 0.25 : 1;
      const rad = this.radius * taper;
      const u = (i * this.segment) / 0.25;

      for (let j = 0; j <= R; j++) {
        const c = this.cs[j];
        const s = this.sn[j];
        const nx = norm.x * c + binorm.x * s;
        const ny = norm.y * c + binorm.y * s;
        const nz = norm.z * c + binorm.z * s;
        const vi = (i * R1 + j) * 3;
        pa[vi] = this.pos[o] + nx * rad;
        pa[vi + 1] = this.pos[o + 1] + ny * rad;
        pa[vi + 2] = this.pos[o + 2] + nz * rad;
        na[vi] = nx;
        na[vi + 1] = ny;
        na[vi + 2] = nz;
        const ui = (i * R1 + j) * 2;
        ua[ui] = u;
        ua[ui + 1] = j / R;
      }
    }

    this.posAttr.needsUpdate = true;
    this.norAttr.needsUpdate = true;
    this.uvAttr.needsUpdate = true;
    this.mesh.geometry.setDrawRange(0, (n - 1) * R * 6);
  }
}

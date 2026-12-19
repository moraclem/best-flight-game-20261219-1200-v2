// Raw WebGL renderer: one lit, fogged shader for every mesh, a gradient sky
// with a low sun, and preallocated buffers so a frame allocates almost
// nothing. Terrain is a snapped grid rebuilt only when the pilot crosses a
// cell; the ash wall, rings, strip and aircraft are small dynamic meshes.

import { terrainHeight, terrainColour, STRIP, CALDERA } from './world-terrain.js';
import { UPDRAFTS } from './storm-front.js';
import { buildAircraft } from './aircraft-model.js';

export class Geometry {
  constructor() { this.data = []; }
  tri(a, b, c, colour) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    for (const p of [a, b, c]) this.data.push(p[0], p[1], p[2], nx, ny, nz, colour[0], colour[1], colour[2]);
  }
  quad(a, b, c, d, colour) { this.tri(a, b, c, colour); this.tri(a, c, d, colour); }
  box(x0, y0, z0, x1, y1, z1, colour) {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], colour);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], colour);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], colour);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], colour);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], colour);
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], colour);
  }
}

function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2), m = new Float32Array(16);
  m[0] = f / aspect; m[5] = f; m[10] = (far + near) / (near - far);
  m[11] = -1; m[14] = 2 * far * near / (near - far);
  return m;
}
function lookAt(eye, centre) {
  let zx = eye[0] - centre[0], zy = eye[1] - centre[1], zz = eye[2] - centre[2];
  const zl = Math.hypot(zx, zy, zz) || 1; zx /= zl; zy /= zl; zz /= zl;
  let xx = zz * 0 - 1 * 0 + (1 * zz - 0); // up (0,1,0) cross z, simplified below
  xx = 1 * zz - 0 * zy; let xy = 0 * zx - 0 * zz, xz = 0 * zy - 1 * zx;
  const xl = Math.hypot(xx, xy, xz) || 1; xx /= xl; xy /= xl; xz /= xl;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  const m = new Float32Array(16);
  m[0] = xx; m[1] = yx; m[2] = zx; m[4] = xy; m[5] = yy; m[6] = zy;
  m[8] = xz; m[9] = yz; m[10] = zz;
  m[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
  m[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
  m[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  m[15] = 1;
  return m;
}
function multiply(a, b) {
  const m = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    m[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1]
                 + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return m;
}

const VERT = `
attribute vec3 pos; attribute vec3 norm; attribute vec3 col;
uniform mat4 mvp; uniform vec3 cam;
varying vec3 vCol; varying float vFog; varying float vLight;
void main() {
  gl_Position = mvp * vec4(pos, 1.0);
  vec3 sun = normalize(vec3(-0.55, 0.42, 0.35));
  vLight = 0.58 + 0.62 * max(0.0, dot(normalize(norm), sun));
  float dist = length(pos - cam);
  vFog = smoothstep(900.0, 4200.0, dist);
  vCol = col;
}`;
const FRAG = `
precision mediump float;
varying vec3 vCol; varying float vFog; varying float vLight;
uniform float alpha; uniform vec3 fogColour;
void main() {
  vec3 c = vCol * vLight;
  c = mix(c, fogColour, vFog);
  gl_FragColor = vec4(c, alpha);
}`;
const SKY_VERT = `attribute vec2 p; varying vec2 v; void main(){ v=p; gl_Position=vec4(p,0.999,1.0); }`;
const SKY_FRAG = `
precision mediump float; varying vec2 v;
uniform vec2 sunPos; uniform float ashSide;
void main() {
  float h = clamp(v.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 horizon = vec3(0.98, 0.62, 0.34);
  vec3 mid = vec3(0.36, 0.52, 0.62);
  vec3 zenith = vec3(0.10, 0.20, 0.34);
  vec3 c = mix(horizon, mid, smoothstep(0.42, 0.68, h));
  c = mix(c, zenith, smoothstep(0.65, 1.0, h));
  float sun = pow(max(0.0, 1.0 - length(v - sunPos)), 9.0);
  c += vec3(1.0, 0.55, 0.22) * sun * 0.85;
  c = mix(c, vec3(0.42, 0.34, 0.26), smoothstep(0.42, 0.05, h));
  c = mix(c, vec3(0.16, 0.13, 0.12), ashSide * smoothstep(0.75, 0.2, h) * 0.55);
  gl_FragColor = vec4(c, 1.0);
}`;

function program(gl, vert, frag) {
  const make = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, make(gl.VERTEX_SHADER, vert));
  gl.attachShader(p, make(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(p);
  return p;
}

// Deterministic scatter for pines and rocks, seeded by cell so the world is
// the same every flight and every screenshot.
function cellRand(cx, cz, salt) {
  let n = (cx * 374761393 + cz * 668265263 + salt * 2246822519) | 0;
  n = (n ^ (n >> 13)) | 0; n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl', { antialias: true });
  const mesh = program(gl, VERT, FRAG);
  const sky = program(gl, SKY_VERT, SKY_FRAG);
  const buffer = gl.createBuffer();
  const skyBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, skyBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  let terrainCache = { key: '', data: null };
  let viewProj = new Float32Array(16);

  function upload(data) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
    return data.length / 9;
  }
  function drawMesh(data, mvp, cam, alpha = 1) {
    if (!data.length) return;
    const count = upload(data);
    gl.useProgram(mesh);
    gl.uniformMatrix4fv(gl.getUniformLocation(mesh, 'mvp'), false, mvp);
    gl.uniform3f(gl.getUniformLocation(mesh, 'cam'), cam[0], cam[1], cam[2]);
    gl.uniform1f(gl.getUniformLocation(mesh, 'alpha'), alpha);
    gl.uniform3f(gl.getUniformLocation(mesh, 'fogColour'), 0.72, 0.55, 0.40);
    const stride = 36;
    for (const [name, size, off] of [['pos', 3, 0], ['norm', 3, 12], ['col', 3, 24]]) {
      const loc = gl.getAttribLocation(mesh, name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, off);
    }
    if (alpha < 1) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
    gl.drawArrays(gl.TRIANGLES, 0, count);
    if (alpha < 1) { gl.disable(gl.BLEND); gl.depthMask(true); }
  }

  function terrainData(px, pz) {
    const cell = 90, n = 72, span = cell * n;
    const ox = Math.round(px / cell) * cell - span / 2;
    const oz = Math.round(pz / cell) * cell - span / 2;
    const key = `${ox},${oz}`;
    if (terrainCache.key === key) return terrainCache.data;
    const g = new Geometry();
    const heights = [];
    for (let j = 0; j <= n; j++) {
      heights.push([]);
      for (let i = 0; i <= n; i++) heights[j].push(terrainHeight(ox + i * cell, oz + j * cell));
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = ox + i * cell, z = oz + j * cell;
      const p = (di, dj) => [x + di * cell, heights[j + dj][i + di], z + dj * cell];
      const slope = Math.abs(heights[j][i + 1] - heights[j][i]) / cell
                  + Math.abs(heights[j + 1][i] - heights[j][i]) / cell;
      const colour = terrainColour(x + cell / 2, z + cell / 2, heights[j][i], slope);
      g.quad(p(0, 0), p(0, 1), p(1, 1), p(1, 0), colour);
    }
    // Pines on the lowland, rocks on the shoulders.
    for (let j = 0; j < n; j += 2) for (let i = 0; i < n; i += 2) {
      const cx = Math.round((ox + i * cell) / 180), cz = Math.round((oz + j * cell) / 180);
      if (cellRand(cx, cz, 7) < 0.42) continue;
      const x = ox + i * cell + cellRand(cx, cz, 1) * 120;
      const z = oz + j * cell + cellRand(cx, cz, 2) * 120;
      const h = terrainHeight(x, z);
      if (Math.abs(x) < 90 && z > STRIP.z0 - 120 && z < STRIP.z1 + 120) continue;
      if (h < 95) {
        const s = 7 + cellRand(cx, cz, 3) * 6;
        g.box(x - 0.7, h, z - 0.7, x + 0.7, h + s * 0.4, z + 0.7, [0.30, 0.20, 0.12]);
        g.quad([x - s * 0.55, h + s * 0.3, z], [x, h + s * 1.7, z], [x + s * 0.55, h + s * 0.3, z], [x, h + s * 0.3, z + s * 0.4], [0.10, 0.30, 0.22]);
        g.quad([x, h + s * 0.3, z - s * 0.55], [x, h + s * 1.7, z], [x, h + s * 0.3, z + s * 0.55], [x + s * 0.4, h + s * 0.3, z], [0.13, 0.36, 0.25]);
      } else if (h < 260) {
        const s = 4 + cellRand(cx, cz, 4) * 7;
        g.box(x - s / 2, h - 1, z - s / 2, x + s / 2, h + s * 0.7, z + s / 2, [0.45, 0.43, 0.42]);
      }
    }
    terrainCache = { key, data: g.data };
    return g.data;
  }

  function stripAndRings(state, time) {
    const g = new Geometry();
    const y = 7;
    g.quad([-STRIP.halfWidth, y, STRIP.z0], [STRIP.halfWidth, y, STRIP.z0],
           [STRIP.halfWidth, y, STRIP.z1], [-STRIP.halfWidth, y, STRIP.z1], [0.16, 0.17, 0.19]);
    for (let z = STRIP.z0 + 30; z < STRIP.z1 - 20; z += 64) {
      g.quad([-2.2, y + 0.4, z], [2.2, y + 0.4, z], [2.2, y + 0.4, z + 30], [-2.2, y + 0.4, z + 30], [0.95, 0.93, 0.85]);
    }
    for (const sx of [-1, 1]) {
      g.quad([sx * (STRIP.halfWidth - 2), y + 0.4, STRIP.z0], [sx * STRIP.halfWidth, y + 0.4, STRIP.z0],
             [sx * STRIP.halfWidth, y + 0.4, STRIP.z1], [sx * (STRIP.halfWidth - 2), y + 0.4, STRIP.z1], [1, 0.72, 0.2]);
      for (let z = STRIP.z0; z <= STRIP.z1; z += 85) {
        const lit = 0.75 + 0.25 * Math.sin(time * 4 - z * 0.02);
        g.box(sx * (STRIP.halfWidth + 5) - 1, y, z - 1, sx * (STRIP.halfWidth + 5) + 1, y + 3.4, z + 1,
              [lit, lit * 0.72, 0.2]);
      }
    }
    // Hangars and a windsock mast so the strip reads as a place, not a decal.
    g.box(70, 6, -60, 150, 34, 30, [0.42, 0.36, 0.30]);
    g.quad([66, 34, -64], [154, 34, -64], [110, 52, -15], [110, 52, -15], [0.62, 0.30, 0.16]);
    g.box(-130, 6, 120, -72, 28, 190, [0.36, 0.40, 0.42]);
    g.box(52, 6, 210, 54, 44, 212, [0.9, 0.9, 0.88]);
    g.quad([54, 44, 211], [54, 40, 211], [76, 42, 211], [76, 42, 211], [1, 0.45, 0.12]);
    // Target rings: gate rings and the landing approach ring.
    const ring = (cx, cy, cz, radius, colour, spin, yaw = 0) => {
      const seg = 36, cyaw = Math.cos(yaw), syaw = Math.sin(yaw);
      for (let i = 0; i < seg; i++) {
        const a0 = i / seg * Math.PI * 2 + spin, a1 = (i + 1) / seg * Math.PI * 2 + spin;
        const p = (a, r) => [cx + Math.cos(a) * r * cyaw, cy + Math.sin(a) * r,
                             cz - Math.cos(a) * r * syaw];
        g.quad(p(a0, radius - 3), p(a1, radius - 3), p(a1, radius + 3), p(a0, radius + 3), colour);
      }
    };
    if (state.target) ring(state.target.x, state.target.y, state.target.z,
                           state.target.radius, [1, 0.78, 0.2], time * 0.25, state.target.yaw ?? 0);
    return g;
  }

  function updraftSpirals(time) {
    const g = new Geometry();
    for (const u of UPDRAFTS) {
      if (u.used) continue;
      for (let k = 0; k < 64; k++) {
        const t = k / 64, a = time * 1.6 + t * 9;
        const r = u.radius * (0.75 - t * 0.45);
        const x = u.x + Math.cos(a) * r, z = u.z + Math.sin(a) * r;
        const y = 20 + t * (u.top - 20);
        const s = 2.6 + t * 3.6;
        g.box(x - s / 2, y, z - s / 2, x + s / 2, y + s * 0.55, z + s / 2,
              [1, 0.55 + t * 0.3, 0.18]);
      }
    }
    return g;
  }

  function ashWall(front, plane, time) {
    const g = new Geometry();
    const px = -front.dirZ, pz = front.dirX; // along the wall
    const cx = front.dirX * front.pos, cz = front.dirZ * front.pos;
    const seg = 46, width = 5200;
    for (let i = 0; i < seg; i++) {
      const t0 = (i / seg - 0.5) * width, t1 = ((i + 1) / seg - 0.5) * width;
      const top = (t) => 560 + 190 * Math.sin(t * 0.004 + time * 0.35)
                       + 120 * Math.sin(t * 0.011 - time * 0.6);
      const base = (t) => {
        const x = cx + px * t, z = cz + pz * t;
        return [x, terrainHeight(x, z) - 30, z];
      };
      const tip = (t) => {
        const x = cx + px * t - front.dirX * 130, z = cz + pz * t - front.dirZ * 130;
        return [x, top(t), z];
      };
      const shade = 0.16 + 0.07 * Math.sin(i * 2.7 + time * 0.8)
                  + 0.05 * Math.sin(i * 7.3 - time * 1.7);
      g.quad(base(t0), base(t1), tip(t1), tip(t0), [shade + 0.06, shade * 0.9, shade * 0.88]);
      // A paler billow layer leaning over the crest, so the wall reads as
      // moving weather rather than a cliff face.
      const lean = (t, f) => {
        const b = base(t), tp = tip(t);
        return [b[0] + (tp[0] - b[0]) * f + front.dirX * 60 * f,
                b[1] + (tp[1] - b[1]) * f,
                b[2] + (tp[2] - b[2]) * f + front.dirZ * 60 * f];
      };
      g.quad(lean(t0, 0.45), lean(t1, 0.45), lean(t1, 1.02), lean(t0, 1.02),
             [0.34, 0.30, 0.30]);
      // Ember-lit crest where the wall catches the sun.
      const crest = (t) => {
        const p = tip(t); return [p[0], p[1] - 46, p[2]];
      };
      g.quad(crest(t0), crest(t1), tip(t1), tip(t0), [0.85, 0.42, 0.16]);
    }
    return g;
  }

  function transformAircraft(plane) {
    const local = buildAircraft(plane).data;
    const out = new Array(local.length);
    const ch = Math.cos(plane.heading), sh = Math.sin(plane.heading);
    const cp = Math.cos(plane.pitch), sp = Math.sin(plane.pitch);
    const cb = Math.cos(plane.bank), sb = Math.sin(plane.bank);
    for (let i = 0; i < local.length; i += 9) {
      for (const off of [0, 3]) {
        let x = local[i + off] * 1.3, y = local[i + off + 1] * 1.3, z = local[i + off + 2] * 1.3;
        const x1 = x * cb - y * sb, y1 = x * sb + y * cb;         // bank
        const y2 = y1 * cp - z * sp, z2 = y1 * sp + z * cp;       // pitch
        const x3 = x1 * ch + z2 * sh, z3 = -x1 * sh + z2 * ch;    // heading
        out[i + off] = off === 0 ? x3 + plane.x : x3;
        out[i + off + 1] = off === 0 ? y2 + plane.y : y2;
        out[i + off + 2] = off === 0 ? z3 + plane.z : z3;
      }
      out[i + 6] = local[i + 6]; out[i + 7] = local[i + 7]; out[i + 8] = local[i + 8];
    }
    return out;
  }

  return {
    project(x, y, z, width, height) {
      const m = viewProj;
      const w = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (w <= 0) return null;
      return {
        x: ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * width,
        y: (0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5) * height,
      };
    },
    draw(state) {
      const { plane, camera, front, time } = state;
      const dpr = Math.min(2, devicePixelRatio || 1);
      const w = Math.floor(innerWidth * dpr), h = Math.floor(innerHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.enable(gl.DEPTH_TEST);
      const cam = [camera.renderX, camera.renderY, camera.renderZ];
      const look = [camera.lookX, camera.lookY, camera.lookZ];
      viewProj = multiply(perspective(1.12, w / h, 0.5, 9000), lookAt(cam, look));
      // Sky first, depth pinned to the far plane.
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(sky);
      const sunScreen = this.project(plane.x - 2600, plane.y + 1500, plane.z + 1700, 2, 2);
      gl.uniform2f(gl.getUniformLocation(sky, 'sunPos'),
                   sunScreen ? sunScreen.x - 1 : -0.6, sunScreen ? 1 - sunScreen.y : 0.35);
      const ashNear = Math.max(0, Math.min(1, 1 - state.frontDist / 1600));
      gl.uniform1f(gl.getUniformLocation(sky, 'ashSide'), ashNear);
      gl.bindBuffer(gl.ARRAY_BUFFER, skyBuffer);
      const pLoc = gl.getAttribLocation(sky, 'p');
      gl.enableVertexAttribArray(pLoc);
      gl.vertexAttribPointer(pLoc, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      drawMesh(terrainData(plane.x, plane.z), viewProj, cam);
      drawMesh(stripAndRings(state, time).data, viewProj, cam);
      drawMesh(updraftSpirals(time).data, viewProj, cam);
      drawMesh(transformAircraft(plane), viewProj, cam);
      // Falling seed flares as bright motes.
      if (state.flares.length) {
        const g = new Geometry();
        for (const f of state.flares) g.box(f.x - 2, f.y - 2, f.z - 2, f.x + 2, f.y + 2, f.z + 2, [1, 0.85, 0.3]);
        drawMesh(g.data, viewProj, cam);
      }
      drawMesh(ashWall(front, plane, time).data, viewProj, cam, 0.88);
    },
  };
}

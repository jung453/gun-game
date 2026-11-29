// Core 3D Math, Matrix4 (column-major for WebGL), and Collision/Raycast Utilities
(function (global) {
  "use strict";

  const Apex = (global.Apex = global.Apex || {});

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function damp(a, b, lambda, dt) {
    return lerp(a, b, 1 - Math.exp(-lambda * dt));
  }

  function degToRad(deg) {
    return (deg * Math.PI) / 180;
  }

  const Vec3 = {
    create(x = 0, y = 0, z = 0) {
      return { x, y, z };
    },
    sub(a, b) {
      return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
    },
    add(a, b) {
      return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
    },
    scale(a, s) {
      return { x: a.x * s, y: a.y * s, z: a.z * s };
    },
    dot(a, b) {
      return a.x * b.x + a.y * b.y + a.z * b.z;
    },
    cross(a, b) {
      return {
        x: a.y * b.z - a.z * b.y,
        y: a.z * b.x - a.x * b.z,
        z: a.x * b.y - a.y * b.x,
      };
    },
    len(a) {
      return Math.hypot(a.x, a.y, a.z);
    },
    dist(a, b) {
      return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    },
    normalize(a) {
      const l = Math.hypot(a.x, a.y, a.z);
      return l > 1e-6 ? { x: a.x / l, y: a.y / l, z: a.z / l } : { x: 0, y: 0, z: 0 };
    },
  };

  // Column-major 4x4 matrix
  const Mat4 = {
    identity(out = new Float32Array(16)) {
      out.fill(0);
      out[0] = 1;
      out[5] = 1;
      out[10] = 1;
      out[15] = 1;
      return out;
    },

    copy(m, out = new Float32Array(16)) {
      out.set(m);
      return out;
    },

    multiply(a, b, out = new Float32Array(16)) {
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

      let b0, b1, b2, b3;
      b0 = b[0]; b1 = b[1]; b2 = b[2]; b3 = b[3];
      out[0] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

      b0 = b[4]; b1 = b[5]; b2 = b[6]; b3 = b[7];
      out[4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[5] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[6] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[7] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

      b0 = b[8]; b1 = b[9]; b2 = b[10]; b3 = b[11];
      out[8] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[9] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[10] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[11] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

      b0 = b[12]; b1 = b[13]; b2 = b[14]; b3 = b[15];
      out[12] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[13] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[14] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[15] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
      return out;
    },

    perspective(fovRad, aspect, near, far, out = new Float32Array(16)) {
      const f = 1.0 / Math.tan(fovRad * 0.5);
      const nf = 1 / (near - far);
      out.fill(0);
      out[0] = f / aspect;
      out[5] = f;
      out[10] = (far + near) * nf;
      out[11] = -1;
      out[14] = 2 * far * near * nf;
      return out;
    },

    lookAt(eye, target, up, out = new Float32Array(16)) {
      let zx = eye.x - target.x;
      let zy = eye.y - target.y;
      let zz = eye.z - target.z;
      let len = Math.hypot(zx, zy, zz);
      if (len < 1e-6) {
        zz = 1;
      } else {
        zx /= len;
        zy /= len;
        zz /= len;
      }

      let xx = up.y * zz - up.z * zy;
      let xy = up.z * zx - up.x * zz;
      let xz = up.x * zy - up.y * zx;
      len = Math.hypot(xx, xy, xz);
      if (len > 1e-6) {
        xx /= len;
        xy /= len;
        xz /= len;
      }

      const yx = zy * xz - zz * xy;
      const yy = zz * xx - zx * xz;
      const yz = zx * xy - zy * xx;

      out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
      out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
      out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
      out[12] = -(xx * eye.x + xy * eye.y + xz * eye.z);
      out[13] = -(yx * eye.x + yy * eye.y + yz * eye.z);
      out[14] = -(zx * eye.x + zy * eye.y + zz * eye.z);
      out[15] = 1;
      return out;
    },

    fromTRS(tx, ty, tz, rx, ry, rz, sx = 1, sy = 1, sz = 1, out = new Float32Array(16)) {
      const cx = Math.cos(rx), sxr = Math.sin(rx);
      const cy = Math.cos(ry), syr = Math.sin(ry);
      const cz = Math.cos(rz), szr = Math.sin(rz);

      // Rotation order: Y * X * Z
      const m00 = (cy * cz + syr * sxr * szr) * sx;
      const m01 = (cx * szr) * sx;
      const m02 = (-syr * cz + cy * sxr * szr) * sx;

      const m10 = (-cy * szr + syr * sxr * cz) * sy;
      const m11 = (cx * cz) * sy;
      const m12 = (syr * szr + cy * sxr * cz) * sy;

      const m20 = (syr * cx) * sz;
      const m21 = (-sxr) * sz;
      const m22 = (cy * cx) * sz;

      out[0] = m00; out[1] = m01; out[2] = m02; out[3] = 0;
      out[4] = m10; out[5] = m11; out[6] = m12; out[7] = 0;
      out[8] = m20; out[9] = m21; out[10] = m22; out[11] = 0;
      out[12] = tx; out[13] = ty; out[14] = tz; out[15] = 1;
      return out;
    },

    // Project 3D world point to screen CSS pixels (or null if behind camera)
    projectToScreen(wx, wy, wz, viewProj, width, height) {
      const cx = viewProj[0] * wx + viewProj[4] * wy + viewProj[8] * wz + viewProj[12];
      const cy = viewProj[1] * wx + viewProj[5] * wy + viewProj[9] * wz + viewProj[13];
      const cw = viewProj[3] * wx + viewProj[7] * wy + viewProj[11] * wz + viewProj[15];
      if (cw <= 0.05) return null;
      const ndcX = cx / cw;
      const ndcY = cy / cw;
      return {
        x: (ndcX * 0.5 + 0.5) * width,
        y: (1 - (ndcY * 0.5 + 0.5)) * height,
      };
    },
  };

  // Ray vs AABB intersection (returns hit distance t >= 0 or Infinity)
  function rayAABB(ox, oy, oz, dx, dy, dz, minX, minY, minZ, maxX, maxY, maxZ) {
    let tmin = 0;
    let tmax = Infinity;

    const invX = Math.abs(dx) > 1e-8 ? 1 / dx : 1e8;
    let t1 = (minX - ox) * invX;
    let t2 = (maxX - ox) * invX;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return Infinity;

    const invY = Math.abs(dy) > 1e-8 ? 1 / dy : 1e8;
    t1 = (minY - oy) * invY;
    t2 = (maxY - oy) * invY;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return Infinity;

    const invZ = Math.abs(dz) > 1e-8 ? 1 / dz : 1e8;
    t1 = (minZ - oz) * invZ;
    t2 = (maxZ - oz) * invZ;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return Infinity;

    return tmin;
  }

  // Ray vs Sphere intersection (returns hit distance t >= 0 or Infinity)
  function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
    const fx = ox - cx;
    const fy = oy - cy;
    const fz = oz - cz;
    const b = 2 * (fx * dx + fy * dy + fz * dz);
    const c = fx * fx + fy * fy + fz * fz - r * r;
    const disc = b * b - 4 * c;
    if (disc < 0) return Infinity;
    const sq = Math.sqrt(disc);
    const t0 = (-b - sq) * 0.5;
    if (t0 >= 0) return t0;
    const t1 = (-b + sq) * 0.5;
    return t1 >= 0 ? t1 : Infinity;
  }

  // Forward / Right vectors from FPS yaw & pitch
  function getAimVectors(yaw, pitch) {
    const cp = Math.cos(pitch);
    const forward = {
      x: -Math.sin(yaw) * cp,
      y: Math.sin(pitch),
      z: -Math.cos(yaw) * cp,
    };
    const right = {
      x: Math.cos(yaw),
      y: 0,
      z: -Math.sin(yaw),
    };
    const flatForward = {
      x: -Math.sin(yaw),
      y: 0,
      z: -Math.cos(yaw),
    };
    return { forward, right, flatForward };
  }

  Apex.Math = {
    clamp,
    lerp,
    damp,
    degToRad,
    Vec3,
    Mat4,
    rayAABB,
    raySphere,
    getAimVectors,
  };
})(window);

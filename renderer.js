// Custom WebGL 3D Rendering Engine with Dynamic Point Lights, Fog, Rim Lighting & Viewmodel Pass
(function (global) {
  "use strict";

  const Apex = (global.Apex = global.Apex || {});

  const VERT_SRC = `
    attribute vec3 aPos;
    attribute vec3 aNormal;
    attribute vec2 aUV;

    uniform mat4 uModel;
    uniform mat4 uViewProj;
    uniform mat3 uNormalMat;

    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec2 vUV;

    void main() {
      vec4 worldPos = uModel * vec4(aPos, 1.0);
      vWorldPos = worldPos.xyz;
      vNormal = normalize(uNormalMat * aNormal);
      vUV = aUV;
      gl_Position = uViewProj * worldPos;
    }
  `;

  const FRAG_SRC = `
    precision mediump float;

    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec2 vUV;

    uniform sampler2D uTex;
    uniform vec3 uColor;
    uniform vec3 uEmissive;
    uniform float uShininess;
    uniform float uAlpha;

    uniform vec3 uCamPos;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform vec3 uFogColor;
    uniform float uFogDensity;

    uniform vec3 uPointPos[4];
    uniform vec3 uPointColor[4];

    void main() {
      vec4 texel = texture2D(uTex, vUV);
      vec3 baseColor = texel.rgb * uColor;

      vec3 N = normalize(vNormal);
      vec3 V = normalize(uCamPos - vWorldPos);

      // Hemisphere ambient lighting
      float hemi = N.y * 0.5 + 0.5;
      vec3 ambient = mix(vec3(0.08, 0.10, 0.15), vec3(0.24, 0.30, 0.42), hemi) * baseColor;

      // Directional overhead light + Blinn-Phong specular
      vec3 L = normalize(uSunDir);
      float NdotL = max(dot(N, L), 0.0);
      vec3 H = normalize(L + V);
      float spec = pow(max(dot(N, H), 0.0), max(uShininess, 4.0)) * 0.35;
      vec3 direct = (baseColor * NdotL + vec3(spec)) * uSunColor;

      // Subtle cool rim light for tactical silhouette readability
      float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.22;
      vec3 rimCol = vec3(0.22, 0.65, 0.95) * rim;

      // Dynamic point lights (muzzle flash, explosions, plasma cores)
      vec3 pointSum = vec3(0.0);
      for (int i = 0; i < 4; i++) {
        vec3 pCol = uPointColor[i];
        if (dot(pCol, pCol) > 0.0001) {
          vec3 toLight = uPointPos[i] - vWorldPos;
          float dist = length(toLight);
          vec3 pL = toLight / max(dist, 0.001);
          float atten = 1.0 / (1.0 + 0.14 * dist + 0.07 * dist * dist);
          float pDiff = max(dot(N, pL), 0.0);
          pointSum += baseColor * pCol * pDiff * atten;
        }
      }

      vec3 lit = ambient + direct + rimCol + pointSum + uEmissive;

      // Exponential squared fog
      float camDist = length(uCamPos - vWorldPos);
      float fogFactor = 1.0 - exp(-pow(camDist * uFogDensity, 2.0));
      fogFactor = clamp(fogFactor, 0.0, 0.92);

      vec3 finalCol = mix(lit, uFogColor, fogFactor);
      gl_FragColor = vec4(finalCol, texel.a * uAlpha);
    }
  `;

  function compileShader(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error("Shader compile error:", gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error("Program link error:", gl.getProgramInfoLog(prog));
      return null;
    }
    return prog;
  }

  // Build box mesh with exact world dimensions w, h, d and proper world-space UV tiling
  function createBoxMesh(gl, w = 1, h = 1, d = 1, uvScale = 0.5) {
    const hw = w * 0.5, hh = h * 0.5, hd = d * 0.5;
    const uW = w * uvScale, uH = h * uvScale, uD = d * uvScale;

    // 24 vertices (4 per face), CCW winding when viewed from outside
    const verts = [
      // +Z Front
      -hw, -hh,  hd,  0, 0, 1,  0, uH,
       hw, -hh,  hd,  0, 0, 1,  uW, uH,
       hw,  hh,  hd,  0, 0, 1,  uW, 0,
      -hw,  hh,  hd,  0, 0, 1,  0, 0,
      // -Z Back
       hw, -hh, -hd,  0, 0, -1, 0, uH,
      -hw, -hh, -hd,  0, 0, -1, uW, uH,
      -hw,  hh, -hd,  0, 0, -1, uW, 0,
       hw,  hh, -hd,  0, 0, -1, 0, 0,
      // +X Right
       hw, -hh,  hd,  1, 0, 0,  0, uH,
       hw, -hh, -hd,  1, 0, 0,  uD, uH,
       hw,  hh, -hd,  1, 0, 0,  uD, 0,
       hw,  hh,  hd,  1, 0, 0,  0, 0,
      // -X Left
      -hw, -hh, -hd, -1, 0, 0,  0, uH,
      -hw, -hh,  hd, -1, 0, 0,  uD, uH,
      -hw,  hh,  hd, -1, 0, 0,  uD, 0,
      -hw,  hh, -hd, -1, 0, 0,  0, 0,
      // +Y Top
      -hw,  hh,  hd,  0, 1, 0,  0, uD,
       hw,  hh,  hd,  0, 1, 0,  uW, uD,
       hw,  hh, -hd,  0, 1, 0,  uW, 0,
      -hw,  hh, -hd,  0, 1, 0,  0, 0,
      // -Y Bottom
      -hw, -hh, -hd,  0, -1, 0, 0, uD,
       hw, -hh, -hd,  0, -1, 0, uW, uD,
       hw, -hh,  hd,  0, -1, 0, uW, 0,
      -hw, -hh,  hd,  0, -1, 0, 0, 0,
    ];

    const indices = [];
    for (let f = 0; f < 6; f++) {
      const o = f * 4;
      indices.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }

    return uploadMesh(gl, verts, indices);
  }

  function createCylinderMesh(gl, radius = 0.5, height = 1, segs = 14) {
    const verts = [];
    const indices = [];
    const hh = height * 0.5;

    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const u = i / segs;
      verts.push(ca * radius, -hh, sa * radius, ca, 0, sa, u, 1);
      verts.push(ca * radius, hh, sa * radius, ca, 0, sa, u, 0);
    }
    for (let i = 0; i < segs; i++) {
      const b = i * 2;
      indices.push(b, b + 2, b + 3, b, b + 3, b + 1);
    }

    // Top & bottom caps
    const topCenter = verts.length / 8;
    verts.push(0, hh, 0, 0, 1, 0, 0.5, 0.5);
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      verts.push(Math.cos(a) * radius, hh, Math.sin(a) * radius, 0, 1, 0, 0.5, 0.5);
    }
    for (let i = 0; i < segs; i++) {
      indices.push(topCenter, topCenter + i + 2, topCenter + i + 1);
    }

    const botCenter = verts.length / 8;
    verts.push(0, -hh, 0, 0, -1, 0, 0.5, 0.5);
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      verts.push(Math.cos(a) * radius, -hh, Math.sin(a) * radius, 0, -1, 0, 0.5, 0.5);
    }
    for (let i = 0; i < segs; i++) {
      indices.push(botCenter, botCenter + i + 1, botCenter + i + 2);
    }

    return uploadMesh(gl, verts, indices);
  }

  function createSphereMesh(gl, radius = 0.5, lat = 10, lon = 14) {
    const verts = [];
    const indices = [];
    for (let y = 0; y <= lat; y++) {
      const v = y / lat;
      const phi = v * Math.PI;
      for (let x = 0; x <= lon; x++) {
        const u = x / lon;
        const theta = u * Math.PI * 2;
        const nx = Math.sin(phi) * Math.cos(theta);
        const ny = Math.cos(phi);
        const nz = Math.sin(phi) * Math.sin(theta);
        verts.push(nx * radius, ny * radius, nz * radius, nx, ny, nz, u, v);
      }
    }
    for (let y = 0; y < lat; y++) {
      for (let x = 0; x < lon; x++) {
        const i0 = y * (lon + 1) + x;
        const i1 = i0 + lon + 1;
        indices.push(i0, i1, i0 + 1, i0 + 1, i1, i1 + 1);
      }
    }
    return uploadMesh(gl, verts, indices);
  }

  function uploadMesh(gl, verts, indices) {
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);

    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    return { vbo, ibo, count: indices.length };
  }

  function computeNormalMat3(m, out) {
    const a00 = m[0], a01 = m[1], a02 = m[2];
    const a10 = m[4], a11 = m[5], a12 = m[6];
    const a20 = m[8], a21 = m[9], a22 = m[10];

    const b01 = a22 * a11 - a12 * a21;
    const b11 = -a22 * a10 + a12 * a20;
    const b21 = a21 * a10 - a11 * a20;

    let det = a00 * b01 + a01 * b11 + a02 * b21;
    if (Math.abs(det) < 1e-8) {
      out[0] = 1; out[1] = 0; out[2] = 0;
      out[3] = 0; out[4] = 1; out[5] = 0;
      out[6] = 0; out[7] = 0; out[8] = 1;
      return out;
    }
    det = 1.0 / det;

    // Transpose of inverse 3x3
    out[0] = b01 * det;
    out[1] = b11 * det;
    out[2] = b21 * det;
    out[3] = (-a22 * a01 + a02 * a21) * det;
    out[4] = (a22 * a00 - a02 * a20) * det;
    out[5] = (-a21 * a00 + a01 * a20) * det;
    out[6] = (a12 * a01 - a02 * a11) * det;
    out[7] = (-a12 * a00 + a02 * a10) * det;
    out[8] = (a11 * a00 - a01 * a10) * det;
    return out;
  }

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext("webgl", { antialias: true, alpha: false });
      if (!gl) {
        throw new Error("WebGL을 사용할 수 없습니다.");
      }
      this.gl = gl;
      this.program = createProgram(gl, VERT_SRC, FRAG_SRC);
      gl.useProgram(this.program);

      this.attribs = {
        aPos: gl.getAttribLocation(this.program, "aPos"),
        aNormal: gl.getAttribLocation(this.program, "aNormal"),
        aUV: gl.getAttribLocation(this.program, "aUV"),
      };

      this.uniforms = {
        uModel: gl.getUniformLocation(this.program, "uModel"),
        uViewProj: gl.getUniformLocation(this.program, "uViewProj"),
        uNormalMat: gl.getUniformLocation(this.program, "uNormalMat"),
        uTex: gl.getUniformLocation(this.program, "uTex"),
        uColor: gl.getUniformLocation(this.program, "uColor"),
        uEmissive: gl.getUniformLocation(this.program, "uEmissive"),
        uShininess: gl.getUniformLocation(this.program, "uShininess"),
        uAlpha: gl.getUniformLocation(this.program, "uAlpha"),
        uCamPos: gl.getUniformLocation(this.program, "uCamPos"),
        uSunDir: gl.getUniformLocation(this.program, "uSunDir"),
        uSunColor: gl.getUniformLocation(this.program, "uSunColor"),
        uFogColor: gl.getUniformLocation(this.program, "uFogColor"),
        uFogDensity: gl.getUniformLocation(this.program, "uFogDensity"),
        uPointPos: gl.getUniformLocation(this.program, "uPointPos[0]"),
        uPointColor: gl.getUniformLocation(this.program, "uPointColor[0]"),
      };

      this.textures = Apex.Textures.buildTextureLibrary(gl);
      this.meshes = {
        unitBox: createBoxMesh(gl, 1, 1, 1, 1),
        cylinder: createCylinderMesh(gl, 0.5, 1, 14),
        sphere: createSphereMesh(gl, 0.5, 10, 14),
      };

      this.normalMatScratch = new Float32Array(9);
      this.boundMesh = null;
      this.boundTex = null;

      this.pointLights = [];
      this.fogColor = [0.04, 0.07, 0.12];
      this.fogDensity = 0.015;
      this.sunDir = [0.45, 0.85, 0.3];
      this.sunColor = [0.95, 0.98, 1.05];

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.floor(window.innerWidth * dpr);
      const h = Math.floor(window.innerHeight * dpr);
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }

    beginFrame(camPos, viewProj, pointLights) {
      const gl = this.gl;
      gl.clearColor(this.fogColor[0], this.fogColor[1], this.fogColor[2], 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.useProgram(this.program);
      gl.uniformMatrix4fv(this.uniforms.uViewProj, false, viewProj);
      gl.uniform3f(this.uniforms.uCamPos, camPos.x, camPos.y, camPos.z);
      gl.uniform3fv(this.uniforms.uSunDir, this.sunDir);
      gl.uniform3fv(this.uniforms.uSunColor, this.sunColor);
      gl.uniform3fv(this.uniforms.uFogColor, this.fogColor);
      gl.uniform1f(this.uniforms.uFogDensity, this.fogDensity);

      const posArr = new Float32Array(12);
      const colArr = new Float32Array(12);
      for (let i = 0; i < 4; i++) {
        if (pointLights && i < pointLights.length) {
          const pl = pointLights[i];
          posArr[i * 3] = pl.x;
          posArr[i * 3 + 1] = pl.y;
          posArr[i * 3 + 2] = pl.z;
          colArr[i * 3] = pl.r;
          colArr[i * 3 + 1] = pl.g;
          colArr[i * 3 + 2] = pl.b;
        }
      }
      gl.uniform3fv(this.uniforms.uPointPos, posArr);
      gl.uniform3fv(this.uniforms.uPointColor, colArr);

      this.boundMesh = null;
      this.boundTex = null;
    }

    beginViewmodelPass(viewProj, camPos) {
      const gl = this.gl;
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(this.uniforms.uViewProj, false, viewProj);
      gl.uniform3f(this.uniforms.uCamPos, camPos.x, camPos.y, camPos.z);
      gl.uniform1f(this.uniforms.uFogDensity, 0.0);
    }

    setBlend(additive) {
      const gl = this.gl;
      if (additive) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.depthMask(false);
      } else {
        gl.disable(gl.BLEND);
        gl.depthMask(true);
      }
    }

    drawMesh(mesh, modelMat, tex, color = [1, 1, 1], emissive = [0, 0, 0], shininess = 24, alpha = 1) {
      const gl = this.gl;
      if (this.boundMesh !== mesh) {
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
        const stride = 8 * 4;
        gl.enableVertexAttribArray(this.attribs.aPos);
        gl.vertexAttribPointer(this.attribs.aPos, 3, gl.FLOAT, false, stride, 0);
        gl.enableVertexAttribArray(this.attribs.aNormal);
        gl.vertexAttribPointer(this.attribs.aNormal, 3, gl.FLOAT, false, stride, 3 * 4);
        gl.enableVertexAttribArray(this.attribs.aUV);
        gl.vertexAttribPointer(this.attribs.aUV, 2, gl.FLOAT, false, stride, 6 * 4);
        this.boundMesh = mesh;
      }

      if (this.boundTex !== tex) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(this.uniforms.uTex, 0);
        this.boundTex = tex;
      }

      gl.uniformMatrix4fv(this.uniforms.uModel, false, modelMat);
      computeNormalMat3(modelMat, this.normalMatScratch);
      gl.uniformMatrix3fv(this.uniforms.uNormalMat, false, this.normalMatScratch);

      gl.uniform3f(this.uniforms.uColor, color[0], color[1], color[2]);
      gl.uniform3f(this.uniforms.uEmissive, emissive[0], emissive[1], emissive[2]);
      gl.uniform1f(this.uniforms.uShininess, shininess);
      gl.uniform1f(this.uniforms.uAlpha, alpha);

      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }
  }

  Apex.Renderer = {
    Renderer,
    createBoxMesh,
    createCylinderMesh,
    createSphereMesh,
  };
})(window);

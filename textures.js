// Procedural Canvas-to-WebGL Texture Generator (zero external asset dependencies)
(function (global) {
  "use strict";

  const Apex = (global.Apex = global.Apex || {});

  function createCanvasTexture(gl, size, drawFn, repeat = true) {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    drawFn(ctx, size);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);

    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return tex;
  }

  function buildTextureLibrary(gl) {
    const libs = {};

    // 1. Solid white (for vertex/material colored meshes like weapons, enemies, particles)
    libs.white = createCanvasTexture(gl, 8, (ctx, s) => {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, s, s);
    });

    // 2. Cyber Arena Floor (metallic grid tiles with subtle grit)
    libs.floor = createCanvasTexture(gl, 256, (ctx, s) => {
      ctx.fillStyle = "#141d2b";
      ctx.fillRect(0, 0, s, s);

      // Subtle noise speckles
      for (let i = 0; i < 650; i++) {
        const x = (i * 73) % s;
        const y = (i * 137) % s;
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.025)" : "rgba(0,0,0,0.12)";
        ctx.fillRect(x, y, 2, 2);
      }

      // Tile bevels
      ctx.strokeStyle = "#0b111b";
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, s - 4, s - 4);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.14)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(6, 6, s - 12, s - 12);

      // Cross grid
      ctx.strokeStyle = "rgba(148, 163, 184, 0.1)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(s / 2, 0);
      ctx.lineTo(s / 2, s);
      ctx.moveTo(0, s / 2);
      ctx.lineTo(s, s / 2);
      ctx.stroke();

      // Corner rivets
      ctx.fillStyle = "rgba(56, 189, 248, 0.35)";
      const pts = [14, s - 14];
      for (const px of pts) {
        for (const py of pts) {
          ctx.fillRect(px - 2, py - 2, 4, 4);
        }
      }
    });

    // 3. Tactical Concrete / Wall Panel
    libs.wall = createCanvasTexture(gl, 256, (ctx, s) => {
      const grad = ctx.createLinearGradient(0, 0, 0, s);
      grad.addColorStop(0, "#243044");
      grad.addColorStop(0.5, "#1d2738");
      grad.addColorStop(1, "#161e2c");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s, s);

      // Horizontal armor seams
      ctx.fillStyle = "#0d131d";
      ctx.fillRect(0, 0, s, 6);
      ctx.fillRect(0, s / 2 - 2, s, 4);
      ctx.fillRect(0, s - 6, s, 6);

      // Vertical panel lines
      ctx.fillRect(0, 0, 5, s);
      ctx.fillRect(s - 5, 0, 5, s);

      // Glowing accent stripe
      ctx.fillStyle = "rgba(56, 189, 248, 0.32)";
      ctx.fillRect(10, s / 2 - 8, s - 20, 3);
    });

    // 4. Industrial Crate / Cover Block with Hazard Trim
    libs.crate = createCanvasTexture(gl, 256, (ctx, s) => {
      ctx.fillStyle = "#2b3648";
      ctx.fillRect(0, 0, s, s);

      // Inner recessed frame
      ctx.fillStyle = "#1f2937";
      ctx.fillRect(20, 20, s - 40, s - 40);

      // Diagonal ribs
      ctx.strokeStyle = "#374151";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(28, 28);
      ctx.lineTo(s - 28, s - 28);
      ctx.moveTo(s - 28, 28);
      ctx.lineTo(28, s - 28);
      ctx.stroke();

      // Hazard border at bottom
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, s - 26, s, 26);
      ctx.clip();
      ctx.fillStyle = "#eab308";
      ctx.fillRect(0, s - 26, s, 26);
      ctx.fillStyle = "#111827";
      for (let x = -32; x < s + 32; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, s);
        ctx.lineTo(x + 14, s);
        ctx.lineTo(x + 28, s - 26);
        ctx.lineTo(x + 14, s - 26);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, s - 6, s - 6);
    });

    // 5. Shooting Range Target Bullseye
    libs.target = createCanvasTexture(gl, 256, (ctx, s) => {
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, s, s);
      const cx = s / 2, cy = s / 2;
      const rings = [
        { r: 112, c: "#e2e8f0" },
        { r: 86, c: "#1e293b" },
        { r: 60, c: "#38bdf8" },
        { r: 34, c: "#ef4444" },
        { r: 14, c: "#facc15" },
      ];
      for (const ring of rings) {
        ctx.beginPath();
        ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
        ctx.fillStyle = ring.c;
        ctx.fill();
      }
    }, false);

    // 6. Brushed Gunmetal (weapons & structures)
    libs.metal = createCanvasTexture(gl, 128, (ctx, s) => {
      ctx.fillStyle = "#334155";
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        ctx.fillStyle = y % 4 === 0 ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.08)";
        ctx.fillRect(0, y, s, 1);
      }
      ctx.strokeStyle = "rgba(148, 163, 184, 0.15)";
      ctx.strokeRect(1, 1, s - 2, s - 2);
    });

    return libs;
  }

  Apex.Textures = { buildTextureLibrary };
})(window);

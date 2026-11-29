// 3D Level Definitions: Cyber Arena (Survival / Time Attack) & Tactical Firing Range
(function (global) {
  "use strict";

  const Apex = (global.Apex = global.Apex || {});

  function makeBox(x, y, z, w, h, d, opts = {}) {
    return {
      x,
      y,
      z,
      w,
      h,
      d,
      minX: x - w * 0.5,
      maxX: x + w * 0.5,
      minY: y - h * 0.5,
      maxY: y + h * 0.5,
      minZ: z - d * 0.5,
      maxZ: z + d * 0.5,
      tex: opts.tex || "wall",
      color: opts.color || [1, 1, 1],
      emissive: opts.emissive || [0, 0, 0],
      uvScale: opts.uvScale || 0.25,
      solid: opts.solid !== false,
    };
  }

  function buildCyberArena() {
    const boxes = [];
    const S = 56; // 56x56 arena (-28 to +28)
    const wallH = 8;

    // Main Floor
    boxes.push(makeBox(0, -0.5, 0, S, 1, S, { tex: "floor", color: [0.95, 1.0, 1.08], uvScale: 0.22 }));

    // Outer Perimeter Walls
    boxes.push(makeBox(0, wallH * 0.5, -S * 0.5 - 0.5, S + 2, wallH, 1, { tex: "wall", uvScale: 0.2 }));
    boxes.push(makeBox(0, wallH * 0.5, S * 0.5 + 0.5, S + 2, wallH, 1, { tex: "wall", uvScale: 0.2 }));
    boxes.push(makeBox(-S * 0.5 - 0.5, wallH * 0.5, 0, 1, wallH, S + 2, { tex: "wall", uvScale: 0.2 }));
    boxes.push(makeBox(S * 0.5 + 0.5, wallH * 0.5, 0, 1, wallH, S + 2, { tex: "wall", uvScale: 0.2 }));

    // Neon perimeter trim strips
    boxes.push(makeBox(0, 3.8, -S * 0.5 + 0.05, S, 0.14, 0.1, { tex: "white", color: [0.2, 0.85, 1], emissive: [0.2, 0.85, 1], solid: false }));
    boxes.push(makeBox(0, 3.8, S * 0.5 - 0.05, S, 0.14, 0.1, { tex: "white", color: [0.2, 0.85, 1], emissive: [0.2, 0.85, 1], solid: false }));
    boxes.push(makeBox(-S * 0.5 + 0.05, 3.8, 0, 0.1, 0.14, S, { tex: "white", color: [0.2, 0.85, 1], emissive: [0.2, 0.85, 1], solid: false }));
    boxes.push(makeBox(S * 0.5 - 0.05, 3.8, 0, 0.1, 0.14, S, { tex: "white", color: [0.2, 0.85, 1], emissive: [0.2, 0.85, 1], solid: false }));

    // Central Elevated Tactical Platform + Stepped Ramps
    boxes.push(makeBox(0, 0.7, 0, 9, 1.4, 9, { tex: "metal", color: [0.8, 0.9, 1.0], uvScale: 0.35 }));
    // Steps to center platform (4 sides)
    boxes.push(makeBox(0, 0.35, 5.5, 4.5, 0.7, 2.0, { tex: "crate", uvScale: 0.4 }));
    boxes.push(makeBox(0, 0.35, -5.5, 4.5, 0.7, 2.0, { tex: "crate", uvScale: 0.4 }));
    boxes.push(makeBox(5.5, 0.35, 0, 2.0, 0.7, 4.5, { tex: "crate", uvScale: 0.4 }));
    boxes.push(makeBox(-5.5, 0.35, 0, 2.0, 0.7, 4.5, { tex: "crate", uvScale: 0.4 }));

    // Center glowing core pillar
    boxes.push(makeBox(0, 3.2, 0, 1.8, 3.6, 1.8, { tex: "wall", color: [0.75, 0.85, 1.0], uvScale: 0.35 }));
    boxes.push(makeBox(0, 3.2, 0, 1.9, 0.25, 1.9, { tex: "white", color: [0.25, 0.9, 1], emissive: [0.25, 0.9, 1], solid: false }));

    // Four symmetric tactical bunker pillars & cover walls
    const quadOffsets = [
      [-11, -11],
      [11, -11],
      [-11, 11],
      [11, 11],
    ];
    for (const [qx, qz] of quadOffsets) {
      boxes.push(makeBox(qx, 2.4, qz, 3.2, 4.8, 3.2, { tex: "wall", uvScale: 0.3 }));
      boxes.push(makeBox(qx, 4.4, qz, 3.3, 0.16, 3.3, { tex: "white", color: [0.95, 0.45, 0.2], emissive: [0.7, 0.28, 0.08], solid: false }));
      // Low crouch/headglitch crates near pillars
      boxes.push(makeBox(qx + (qx > 0 ? -3.4 : 3.4), 0.75, qz, 2.2, 1.5, 1.4, { tex: "crate", uvScale: 0.5 }));
    }

    // Outer lane barriers & crates
    const coverBlocks = [
      [0, 0.85, -16, 5.2, 1.7, 1.6, "crate"],
      [0, 0.85, 16, 5.2, 1.7, 1.6, "crate"],
      [-16, 0.85, 0, 1.6, 1.7, 5.2, "crate"],
      [16, 0.85, 0, 1.6, 1.7, 5.2, "crate"],
      [-19, 1.2, -19, 3.6, 2.4, 2.2, "wall"],
      [19, 1.2, -19, 3.6, 2.4, 2.2, "wall"],
      [-19, 1.2, 19, 3.6, 2.4, 2.2, "wall"],
      [19, 1.2, 19, 3.6, 2.4, 2.2, "wall"],
      [-8, 0.75, -20, 2.4, 1.5, 2.4, "crate"],
      [8, 0.75, 20, 2.4, 1.5, 2.4, "crate"],
      [-20, 0.75, 8, 2.4, 1.5, 2.4, "crate"],
      [20, 0.75, -8, 2.4, 1.5, 2.4, "crate"],
    ];
    for (const [x, y, z, w, h, d, tex] of coverBlocks) {
      boxes.push(makeBox(x, y, z, w, h, d, { tex, uvScale: 0.4 }));
    }

    // Elevated corner sniper balconies
    boxes.push(makeBox(-22, 1.3, 0, 4.5, 2.6, 7, { tex: "metal", uvScale: 0.3 }));
    boxes.push(makeBox(-18.8, 0.65, 2.2, 2.0, 1.3, 2.6, { tex: "crate", uvScale: 0.45 }));
    boxes.push(makeBox(22, 1.3, 0, 4.5, 2.6, 7, { tex: "metal", uvScale: 0.3 }));
    boxes.push(makeBox(18.8, 0.65, -2.2, 2.0, 1.3, 2.6, { tex: "crate", uvScale: 0.45 }));

    const enemySpawns = [
      { x: -22, y: 0, z: -22 },
      { x: 22, y: 0, z: -22 },
      { x: -22, y: 0, z: 22 },
      { x: 22, y: 0, z: 22 },
      { x: 0, y: 0, z: -23 },
      { x: 0, y: 0, z: 23 },
      { x: -23, y: 2.6, z: 0 },
      { x: 23, y: 2.6, z: 0 },
    ];

    const pickups = [
      { type: "medkit", x: 0, y: 1.9, z: 0, timer: 0 },
      { type: "shield", x: -16, y: 0.6, z: -16, timer: 0 },
      { type: "shield", x: 16, y: 0.6, z: 16, timer: 0 },
      { type: "ammo", x: -16, y: 0.6, z: 16, timer: 0 },
      { type: "ammo", x: 16, y: 0.6, z: -16, timer: 0 },
    ];

    return {
      name: "CYBER ARENA",
      bounds: 27.2,
      playerSpawn: { x: 0, y: 0, z: 12.5, yaw: 0 },
      boxes,
      enemySpawns,
      pickups,
      rangeTargets: [],
    };
  }

  function buildFiringRange() {
    const boxes = [];
    const W = 34;
    const L = 64;

    // Floor
    boxes.push(makeBox(0, -0.5, -18, W, 1, L, { tex: "floor", color: [0.9, 1.0, 1.08], uvScale: 0.25 }));

    // Walls
    boxes.push(makeBox(0, 4, -50.5, W + 2, 8, 1, { tex: "wall", uvScale: 0.2 }));
    boxes.push(makeBox(0, 4, 14.5, W + 2, 8, 1, { tex: "wall", uvScale: 0.2 }));
    boxes.push(makeBox(-W * 0.5 - 0.5, 4, -18, 1, 8, L + 2, { tex: "wall", uvScale: 0.2 }));
    boxes.push(makeBox(W * 0.5 + 0.5, 4, -18, 1, 8, L + 2, { tex: "wall", uvScale: 0.2 }));

    // Firing bay desk (player stands behind z=4)
    boxes.push(makeBox(-8, 0.55, 2.5, 8, 1.1, 1.0, { tex: "metal", uvScale: 0.4 }));
    boxes.push(makeBox(8, 0.55, 2.5, 8, 1.1, 1.0, { tex: "metal", uvScale: 0.4 }));

    // Distance line strips on floor (10m, 20m, 35m, 45m)
    for (const dz of [-8, -18, -33, -43]) {
      boxes.push(makeBox(0, 0.02, dz, W - 2, 0.04, 0.18, {
        tex: "white",
        color: [0.2, 0.85, 1.0],
        emissive: [0.15, 0.6, 0.85],
        solid: false,
      }));
    }

    // Side tactical crates
    boxes.push(makeBox(-12, 0.9, -12, 2.5, 1.8, 2.5, { tex: "crate", uvScale: 0.45 }));
    boxes.push(makeBox(12, 0.9, -22, 2.5, 1.8, 2.5, { tex: "crate", uvScale: 0.45 }));

    // Static bullseye target stands
    const staticStands = [
      { x: -10, z: -8 },
      { x: -4, z: -8 },
      { x: 4, z: -18 },
      { x: 10, z: -18 },
      { x: -8, z: -33 },
      { x: 0, z: -43 },
      { x: 8, z: -43 },
    ];
    for (const st of staticStands) {
      boxes.push(makeBox(st.x, 0.75, st.z, 0.25, 1.5, 0.25, { tex: "metal" }));
      boxes.push(makeBox(st.x, 1.7, st.z, 1.3, 1.3, 0.14, { tex: "target", uvScale: 1 }));
    }

    const rangeTargets = [
      { x: -10, y: 1.7, z: -8, baseX: -10, amp: 0, speed: 0, hp: 100, maxHp: 100, respawn: 0 },
      { x: -4, y: 1.7, z: -8, baseX: -4, amp: 0, speed: 0, hp: 100, maxHp: 100, respawn: 0 },
      { x: 4, y: 1.7, z: -18, baseX: 4, amp: 0, speed: 0, hp: 150, maxHp: 150, respawn: 0 },
      { x: 10, y: 1.7, z: -18, baseX: 10, amp: 0, speed: 0, hp: 150, maxHp: 150, respawn: 0 },
      { x: -8, y: 1.7, z: -33, baseX: -8, amp: 0, speed: 0, hp: 200, maxHp: 200, respawn: 0 },
      { x: 0, y: 1.7, z: -43, baseX: 0, amp: 0, speed: 0, hp: 250, maxHp: 250, respawn: 0 },
      { x: 8, y: 1.7, z: -43, baseX: 8, amp: 0, speed: 0, hp: 250, maxHp: 250, respawn: 0 },
    ];

    return {
      name: "FIRING RANGE",
      bounds: 48,
      playerSpawn: { x: 0, y: 0, z: 6, yaw: 0 },
      boxes,
      enemySpawns: [],
      pickups: [
        { type: "ammo", x: -3, y: 0.5, z: 5, timer: 0 },
        { type: "ammo", x: 3, y: 0.5, z: 5, timer: 0 },
      ],
      rangeTargets,
    };
  }

  function compileLevelMeshes(gl, level) {
    for (const b of level.boxes) {
      b.mesh = Apex.Renderer.createBoxMesh(gl, b.w, b.h, b.d, b.uvScale);
    }
    return level;
  }

  Apex.Levels = {
    buildCyberArena,
    buildFiringRange,
    compileLevelMeshes,
  };
})(window);

// 5 Distinct Tactical Weapons + Multi-part 3D Viewmodel Definitions
(function (global) {
  "use strict";

  const Apex = (global.Apex = global.Apex || {});

  const WEAPON_DEFS = [
    {
      id: "ar",
      slot: 1,
      code: "AR-01",
      name: "VX-47 돌격소총",
      shortName: "VX-47",
      fireMode: "AUTO",
      auto: true,
      damage: 27,
      headMult: 2.1,
      pellets: 1,
      fireRate: 10.2,
      magSize: 30,
      reserveMax: 210,
      reloadTime: 1.45,
      spreadHip: 0.016,
      spreadAds: 0.0028,
      recoilPitch: 0.022,
      recoilYaw: 0.01,
      adsFov: 56,
      moveMult: 1.0,
      tracerColor: [1.0, 0.85, 0.4],
      pierce: false,
      hipPos: [0.24, -0.22, -0.44],
      adsPos: [0.0, -0.155, -0.34],
      parts: [
        // Upper & lower receiver
        { pos: [0, 0, 0], size: [0.068, 0.085, 0.34], color: [0.18, 0.22, 0.28], tex: "metal" },
        // Handguard / rail
        { pos: [0, 0.008, -0.25], size: [0.056, 0.068, 0.24], color: [0.24, 0.29, 0.36], tex: "metal" },
        // Barrel
        { pos: [0, 0.015, -0.42], size: [0.024, 0.024, 0.22], color: [0.12, 0.14, 0.18] },
        // Muzzle brake
        { pos: [0, 0.015, -0.54], size: [0.032, 0.032, 0.05], color: [0.35, 0.4, 0.48] },
        // Magazine
        { pos: [0, -0.11, -0.05], rot: [0.18, 0, 0], size: [0.042, 0.16, 0.075], color: [0.14, 0.16, 0.2] },
        // Pistol grip
        { pos: [0, -0.085, 0.11], rot: [-0.28, 0, 0], size: [0.044, 0.12, 0.058], color: [0.12, 0.14, 0.18] },
        // Holo sight frame
        { pos: [0, 0.065, -0.02], size: [0.048, 0.045, 0.08], color: [0.15, 0.18, 0.22] },
        // Glowing reticle core
        { pos: [0, 0.068, -0.02], size: [0.012, 0.012, 0.015], color: [0.2, 0.85, 1.0], emissive: [0.25, 0.9, 1.0] },
        // Accent stripe
        { pos: [0.036, 0.015, -0.06], size: [0.005, 0.014, 0.24], color: [0.22, 0.74, 0.97], emissive: [0.15, 0.55, 0.85] },
      ],
    },
    {
      id: "shotgun",
      slot: 2,
      code: "SG-12",
      name: "SG-12 전술 산탄총",
      shortName: "SG-12",
      fireMode: "PUMP",
      auto: false,
      damage: 19,
      headMult: 1.7,
      pellets: 8,
      fireRate: 1.55,
      magSize: 8,
      reserveMax: 48,
      reloadTime: 1.75,
      spreadHip: 0.058,
      spreadAds: 0.034,
      recoilPitch: 0.068,
      recoilYaw: 0.024,
      adsFov: 64,
      moveMult: 0.96,
      tracerColor: [1.0, 0.55, 0.2],
      pierce: false,
      hipPos: [0.25, -0.24, -0.45],
      adsPos: [0.0, -0.165, -0.35],
      parts: [
        // Heavy receiver
        { pos: [0, 0, 0], size: [0.078, 0.092, 0.34], color: [0.22, 0.24, 0.28], tex: "crate" },
        // Thick barrel
        { pos: [0, 0.025, -0.34], size: [0.036, 0.036, 0.38], color: [0.13, 0.15, 0.19] },
        // Underbarrel tube mag
        { pos: [0, -0.018, -0.30], size: [0.03, 0.03, 0.32], color: [0.18, 0.2, 0.24] },
        // Pump grip
        { pos: [0, -0.02, -0.25], size: [0.062, 0.052, 0.16], color: [0.75, 0.45, 0.12] },
        // Stock
        { pos: [0, -0.02, 0.24], size: [0.058, 0.095, 0.18], color: [0.16, 0.18, 0.22] },
        // Ghost ring sight
        { pos: [0, 0.058, -0.06], size: [0.032, 0.026, 0.04], color: [0.95, 0.6, 0.15], emissive: [0.5, 0.25, 0.05] },
      ],
    },
    {
      id: "sniper",
      slot: 3,
      code: "SR-90",
      name: "SR-90 레일 스나이퍼",
      shortName: "SR-90",
      fireMode: "RAIL",
      auto: false,
      damage: 115,
      headMult: 2.6,
      pellets: 1,
      fireRate: 0.95,
      magSize: 5,
      reserveMax: 30,
      reloadTime: 2.0,
      spreadHip: 0.045,
      spreadAds: 0.0004,
      recoilPitch: 0.09,
      recoilYaw: 0.018,
      adsFov: 26,
      isScoped: true,
      moveMult: 0.9,
      tracerColor: [0.3, 0.92, 1.0],
      pierce: true,
      hipPos: [0.25, -0.23, -0.48],
      adsPos: [0.0, -0.17, -0.3],
      parts: [
        // Long chassis
        { pos: [0, 0, -0.05], size: [0.068, 0.088, 0.48], color: [0.15, 0.19, 0.26], tex: "metal" },
        // Long rail barrel
        { pos: [0, 0.018, -0.52], size: [0.034, 0.038, 0.52], color: [0.1, 0.12, 0.16] },
        // Glowing rail coils along barrel
        { pos: [0, 0.018, -0.44], size: [0.044, 0.02, 0.26], color: [0.2, 0.85, 1.0], emissive: [0.2, 0.8, 1.0] },
        // Large optical scope
        { pos: [0, 0.078, -0.06], size: [0.046, 0.046, 0.26], color: [0.1, 0.12, 0.15] },
        { pos: [0, 0.078, -0.2], size: [0.058, 0.058, 0.04], color: [0.2, 0.75, 0.98], emissive: [0.1, 0.4, 0.7] },
        // Mag
        { pos: [0, -0.09, -0.08], size: [0.044, 0.11, 0.09], color: [0.18, 0.22, 0.28] },
        // Stock
        { pos: [0, -0.015, 0.26], size: [0.052, 0.09, 0.2], color: [0.12, 0.15, 0.2] },
      ],
    },
    {
      id: "pistol",
      slot: 4,
      code: "MK-7",
      name: "MK-7 중형 권총",
      shortName: "MK-7",
      fireMode: "SEMI",
      auto: false,
      damage: 42,
      headMult: 2.25,
      pellets: 1,
      fireRate: 5.5,
      magSize: 12,
      reserveMax: 96,
      reloadTime: 1.05,
      spreadHip: 0.011,
      spreadAds: 0.002,
      recoilPitch: 0.032,
      recoilYaw: 0.008,
      adsFov: 62,
      moveMult: 1.08,
      tracerColor: [1.0, 0.92, 0.55],
      pierce: false,
      hipPos: [0.21, -0.22, -0.38],
      adsPos: [0.0, -0.145, -0.32],
      parts: [
        // Slide
        { pos: [0, 0.02, -0.06], size: [0.044, 0.046, 0.24], color: [0.28, 0.33, 0.4], tex: "metal" },
        // Frame
        { pos: [0, -0.014, -0.05], size: [0.042, 0.03, 0.22], color: [0.14, 0.16, 0.2] },
        // Grip
        { pos: [0, -0.08, 0.02], rot: [-0.25, 0, 0], size: [0.038, 0.12, 0.052], color: [0.11, 0.13, 0.17] },
        // Green tritium front sight
        { pos: [0, 0.048, -0.16], size: [0.01, 0.012, 0.012], color: [0.3, 1.0, 0.45], emissive: [0.2, 0.9, 0.35] },
      ],
    },
    {
      id: "smg",
      slot: 5,
      code: "XP-9",
      name: "XP-9 플라즈마 SMG",
      shortName: "XP-9",
      fireMode: "AUTO",
      auto: true,
      damage: 18,
      headMult: 1.85,
      pellets: 1,
      fireRate: 15.5,
      magSize: 42,
      reserveMax: 294,
      reloadTime: 1.25,
      spreadHip: 0.022,
      spreadAds: 0.007,
      recoilPitch: 0.014,
      recoilYaw: 0.013,
      adsFov: 60,
      moveMult: 1.12,
      tracerColor: [0.25, 0.95, 0.85],
      pierce: false,
      hipPos: [0.22, -0.22, -0.4],
      adsPos: [0.0, -0.15, -0.32],
      parts: [
        // Compact vector-style receiver
        { pos: [0, 0, -0.05], size: [0.062, 0.088, 0.28], color: [0.16, 0.2, 0.27], tex: "metal" },
        // Stubby shrouded barrel
        { pos: [0, 0.01, -0.25], size: [0.046, 0.046, 0.15], color: [0.12, 0.14, 0.18] },
        // Angled extended mag
        { pos: [0, -0.11, -0.1], rot: [0.25, 0, 0], size: [0.038, 0.17, 0.052], color: [0.14, 0.17, 0.22] },
        // Plasma core strip
        { pos: [0.033, 0.012, -0.08], size: [0.006, 0.02, 0.18], color: [0.15, 0.95, 0.85], emissive: [0.15, 0.9, 0.8] },
        // Reflex optic
        { pos: [0, 0.062, -0.04], size: [0.042, 0.036, 0.06], color: [0.15, 0.18, 0.22] },
        { pos: [0, 0.065, -0.04], size: [0.01, 0.01, 0.01], color: [0.2, 1.0, 0.8], emissive: [0.2, 1.0, 0.8] },
      ],
    },
  ];

  function createWeaponState(def) {
    return {
      def,
      mag: def.magSize,
      reserve: def.reserveMax,
    };
  }

  function buildWeaponMeshes(gl) {
    const map = {};
    for (const def of WEAPON_DEFS) {
      map[def.id] = def.parts.map((p) => ({
        mesh: Apex.Renderer.createBoxMesh(gl, p.size[0], p.size[1], p.size[2], 2.0),
        pos: p.pos,
        rot: p.rot || [0, 0, 0],
        color: p.color,
        emissive: p.emissive || [0, 0, 0],
        tex: p.tex || "white",
      }));
    }
    return map;
  }

  Apex.Weapons = {
    DEFS: WEAPON_DEFS,
    createWeaponState,
    buildWeaponMeshes,
  };
})(window);

// Enemies (4 AI Archetypes + Range Bots), Projectiles, Frag Grenades, Tracers & Particles
(function (global) {
  "use strict";

  const Apex = (global.Apex = global.Apex || {});

  const ENEMY_TYPES = {
    trooper: {
      name: "전술 보병",
      hp: 95,
      speed: 5.0,
      radius: 0.48,
      height: 1.9,
      headY: 1.62,
      headR: 0.3,
      score: 120,
      fireCooldown: 1.35,
      dmg: 11,
      range: 28,
      bodyCol: [0.22, 0.28, 0.38],
      accentCol: [0.95, 0.3, 0.35],
      scale: 1.0,
    },
    rusher: {
      name: "돌격 스트라이커",
      hp: 70,
      speed: 7.4,
      radius: 0.44,
      height: 1.75,
      headY: 1.5,
      headR: 0.28,
      score: 140,
      fireCooldown: 0.75,
      dmg: 8,
      range: 16,
      bodyCol: [0.35, 0.2, 0.18],
      accentCol: [1.0, 0.55, 0.15],
      scale: 0.94,
    },
    heavy: {
      name: "헤비 저거넛",
      hp: 260,
      speed: 3.1,
      radius: 0.68,
      height: 2.35,
      headY: 1.98,
      headR: 0.36,
      score: 300,
      fireCooldown: 1.6,
      dmg: 14,
      range: 24,
      bodyCol: [0.25, 0.22, 0.36],
      accentCol: [0.78, 0.25, 0.95],
      scale: 1.25,
    },
    sniper: {
      name: "정찰 스나이퍼",
      hp: 80,
      speed: 4.2,
      radius: 0.45,
      height: 1.9,
      headY: 1.62,
      headR: 0.29,
      score: 180,
      fireCooldown: 2.8,
      dmg: 26,
      range: 46,
      bodyCol: [0.16, 0.26, 0.28],
      accentCol: [1.0, 0.18, 0.32],
      scale: 0.98,
    },
    dummy: {
      name: "이동 표적 봇",
      hp: 150,
      speed: 3.4,
      radius: 0.48,
      height: 1.9,
      headY: 1.62,
      headR: 0.32,
      score: 100,
      fireCooldown: 999,
      dmg: 0,
      range: 0,
      bodyCol: [0.2, 0.32, 0.42],
      accentCol: [0.2, 0.9, 1.0],
      scale: 1.0,
    },
  };

  function hasLineOfSight(level, x1, y1, z1, x2, y2, z2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dz = z2 - z1;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.01) return true;
    const nx = dx / dist, ny = dy / dist, nz = dz / dist;

    for (const b of level.boxes) {
      if (!b.solid) continue;
      const t = Apex.Math.rayAABB(x1, y1, z1, nx, ny, nz, b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ);
      if (t < dist - 0.1) return false;
    }
    return true;
  }

  function resolveHorizontalCollision(entity, level) {
    const r = entity.radius;
    const yBot = entity.y + 0.12;
    const yTop = entity.y + entity.height;

    for (const b of level.boxes) {
      if (!b.solid) continue;
      if (yTop <= b.minY || yBot >= b.maxY) continue;

      const cx = Apex.Math.clamp(entity.x, b.minX, b.maxX);
      const cz = Apex.Math.clamp(entity.z, b.minZ, b.maxZ);
      const dx = entity.x - cx;
      const dz = entity.z - cz;
      const distSq = dx * dx + dz * dz;

      if (distSq < r * r) {
        const dist = Math.sqrt(distSq);
        if (dist > 1e-5) {
          const push = r - dist;
          entity.x += (dx / dist) * push;
          entity.z += (dz / dist) * push;
        } else {
          // Inside box center fallback
          const overlapX = Math.min(Math.abs(entity.x - b.minX), Math.abs(b.maxX - entity.x));
          const overlapZ = Math.min(Math.abs(entity.z - b.minZ), Math.abs(b.maxZ - entity.z));
          if (overlapX < overlapZ) {
            entity.x = entity.x < b.x ? b.minX - r : b.maxX + r;
          } else {
            entity.z = entity.z < b.z ? b.minZ - r : b.maxZ + r;
          }
        }
      }
    }
  }

  function createEnemy(typeKey, spawn, diffMult = 1.0) {
    const t = ENEMY_TYPES[typeKey] || ENEMY_TYPES.trooper;
    return {
      typeKey,
      def: t,
      x: spawn.x,
      y: spawn.y,
      z: spawn.z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      hp: Math.round(t.hp * diffMult),
      maxHp: Math.round(t.hp * diffMult),
      radius: t.radius,
      height: t.height,
      speed: t.speed * (typeKey === "dummy" ? 1 : 0.92 + diffMult * 0.08),
      fireTimer: 0.6 + Math.random() * t.fireCooldown,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      strafeTimer: 1.5 + Math.random() * 1.5,
      walkPhase: Math.random() * Math.PI * 2,
      hitFlash: 0,
      laserCharge: 0,
      // Dummy range patrol
      homeX: spawn.x,
      patrolAmp: spawn.patrolAmp || 0,
      patrolPhase: Math.random() * Math.PI * 2,
      respawnTimer: 0,
      dead: false,
    };
  }

  function updateEnemy(e, dt, player, level, world) {
    if (e.dead) return;
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 6);

    // Dummy training bot patrol
    if (e.typeKey === "dummy") {
      if (e.patrolAmp > 0) {
        e.patrolPhase += dt * 1.3;
        e.x = e.homeX + Math.sin(e.patrolPhase) * e.patrolAmp;
        e.walkPhase += dt * 7;
      }
      e.yaw = Math.atan2(player.x - e.x, player.z - e.z);
      return;
    }

    const dx = player.x - e.x;
    const dz = player.z - e.z;
    const horizDist = Math.hypot(dx, dz);
    const targetYaw = Math.atan2(dx, dz);
    e.yaw = targetYaw;

    const eyeY = e.y + e.def.headY;
    const playerEyeY = player.y + player.eyeHeight * 0.85;
    const canSee = horizDist <= e.def.range + 10 && hasLineOfSight(level, e.x, eyeY, e.z, player.x, playerEyeY, player.z);

    e.strafeTimer -= dt;
    if (e.strafeTimer <= 0) {
      e.strafeTimer = 1.1 + Math.random() * 1.6;
      e.strafeDir = -e.strafeDir;
    }

    // Movement logic
    const dirX = horizDist > 0.01 ? dx / horizDist : 0;
    const dirZ = horizDist > 0.01 ? dz / horizDist : 1;
    const rightX = -dirZ;
    const rightZ = dirX;

    let moveX = 0;
    let moveZ = 0;

    if (e.typeKey === "sniper") {
      if (horizDist < 14) {
        moveX = -dirX * 0.8 + rightX * e.strafeDir * 0.4;
        moveZ = -dirZ * 0.8 + rightZ * e.strafeDir * 0.4;
      } else if (!canSee || horizDist > 34) {
        moveX = dirX * 0.75;
        moveZ = dirZ * 0.75;
      } else {
        moveX = rightX * e.strafeDir * 0.35;
        moveZ = rightZ * e.strafeDir * 0.35;
      }
    } else if (e.typeKey === "rusher") {
      if (horizDist > 4.2 || !canSee) {
        moveX = dirX + rightX * e.strafeDir * 0.35;
        moveZ = dirZ + rightZ * e.strafeDir * 0.35;
      } else {
        moveX = rightX * e.strafeDir * 0.9;
        moveZ = rightZ * e.strafeDir * 0.9;
      }
    } else {
      // Trooper & Heavy
      const preferredDist = e.typeKey === "heavy" ? 10 : 12;
      if (!canSee || horizDist > preferredDist + 4) {
        moveX = dirX + rightX * e.strafeDir * 0.3;
        moveZ = dirZ + rightZ * e.strafeDir * 0.3;
      } else if (horizDist < preferredDist - 3) {
        moveX = -dirX * 0.5 + rightX * e.strafeDir * 0.75;
        moveZ = -dirZ * 0.5 + rightZ * e.strafeDir * 0.75;
      } else {
        moveX = rightX * e.strafeDir * 0.85;
        moveZ = rightZ * e.strafeDir * 0.85;
      }
    }

    const mLen = Math.hypot(moveX, moveZ);
    if (mLen > 0.01) {
      const spd = e.speed * (e.laserCharge > 0 ? 0.25 : 1.0);
      e.x += (moveX / mLen) * spd * dt;
      e.z += (moveZ / mLen) * spd * dt;
      e.walkPhase += dt * spd * 2.1;
    }

    // Gravity & ground check
    e.vy -= 22 * dt;
    e.y += e.vy * dt;
    let groundY = 0;
    for (const b of level.boxes) {
      if (!b.solid) continue;
      if (e.x + e.radius > b.minX && e.x - e.radius < b.maxX && e.z + e.radius > b.minZ && e.z - e.radius < b.maxZ) {
        if (b.maxY <= e.y + 0.55 && b.maxY > groundY) {
          groundY = b.maxY;
        }
      }
    }
    if (e.y <= groundY) {
      e.y = groundY;
      e.vy = 0;
    }

    resolveHorizontalCollision(e, level);

    // Attack logic
    if (canSee && horizDist <= e.def.range) {
      e.fireTimer -= dt;
      if (e.typeKey === "sniper" && e.fireTimer < 1.0) {
        e.laserCharge = 1.0 - Math.max(0, e.fireTimer);
      } else {
        e.laserCharge = 0;
      }

      if (e.fireTimer <= 0) {
        e.fireTimer = e.def.fireCooldown * (0.85 + Math.random() * 0.35);
        e.laserCharge = 0;

        // Spawn enemy projectile aimed toward player chest/eye with slight spread
        const aimX = player.x - e.x;
        const aimY = playerEyeY - eyeY;
        const aimZ = player.z - e.z;
        const aimLen = Math.hypot(aimX, aimY, aimZ) || 1;
        const spread = e.typeKey === "sniper" ? 0.01 : e.typeKey === "heavy" ? 0.07 : 0.035;
        const count = e.typeKey === "heavy" ? 3 : 1;

        for (let k = 0; k < count; k++) {
          const sx = aimX / aimLen + (Math.random() - 0.5) * spread;
          const sy = aimY / aimLen + (Math.random() - 0.5) * spread * 0.6;
          const sz = aimZ / aimLen + (Math.random() - 0.5) * spread;
          const sLen = Math.hypot(sx, sy, sz) || 1;
          const projSpeed = e.typeKey === "sniper" ? 48 : e.typeKey === "rusher" ? 26 : 22;

          world.enemyProjectiles.push({
            x: e.x + (sx / sLen) * 0.6,
            y: eyeY - 0.2,
            z: e.z + (sz / sLen) * 0.6,
            vx: (sx / sLen) * projSpeed,
            vy: (sy / sLen) * projSpeed,
            vz: (sz / sLen) * projSpeed,
            dmg: e.def.dmg * world.diffDmgMult,
            color: e.def.accentCol,
            life: 2.5,
            sourceX: e.x,
            sourceZ: e.z,
          });
        }
      }
    } else {
      e.laserCharge = 0;
    }
  }

  function renderEnemy(e, renderer, meshes, matScratch) {
    if (e.dead) return;
    const Mat4 = Apex.Math.Mat4;
    const s = e.def.scale;
    const flash = e.hitFlash > 0 ? [e.hitFlash * 0.85, e.hitFlash * 0.85, e.hitFlash * 0.85] : [0, 0, 0];
    const swing = Math.sin(e.walkPhase) * 0.38;

    const drawPart = (lx, ly, lz, sx, sy, sz, rx, color, emissive, tex = "metal") => {
      // Rotate local offset around enemy yaw
      const cy = Math.cos(e.yaw), syaw = Math.sin(e.yaw);
      const wx = e.x + (lx * cy + lz * syaw) * s;
      const wz = e.z + (-lx * syaw + lz * cy) * s;
      const wy = e.y + ly * s;
      Mat4.fromTRS(wx, wy, wz, rx, e.yaw, 0, sx * s, sy * s, sz * s, matScratch);
      const em = [emissive[0] + flash[0], emissive[1] + flash[1], emissive[2] + flash[2]];
      renderer.drawMesh(meshes.unitBox, matScratch, renderer.textures[tex], color, em, 32, 1);
    };

    // Legs
    drawPart(-0.18, 0.38, 0, 0.22, 0.76, 0.24, swing, e.def.bodyCol, [0, 0, 0]);
    drawPart(0.18, 0.38, 0, 0.22, 0.76, 0.24, -swing, e.def.bodyCol, [0, 0, 0]);

    // Torso
    drawPart(0, 1.08, 0, 0.62, 0.68, 0.36, 0, e.def.bodyCol, [0, 0, 0], "crate");

    // Glowing Chest Core
    drawPart(0, 1.12, 0.19, 0.22, 0.22, 0.05, 0, e.def.accentCol, e.def.accentCol, "white");

    // Shoulder Pauldrons
    drawPart(-0.42, 1.24, 0, 0.22, 0.34, 0.32, -swing * 0.5, e.def.bodyCol, [0, 0, 0]);
    drawPart(0.42, 1.24, 0, 0.22, 0.34, 0.32, swing * 0.5, e.def.bodyCol, [0, 0, 0]);

    // Gun Arm
    drawPart(0.42, 1.05, 0.32, 0.14, 0.14, 0.55, 0, [0.15, 0.18, 0.22], [0, 0, 0]);

    // Head + Glowing Visor
    drawPart(0, 1.62, 0, 0.38, 0.36, 0.38, 0, [0.18, 0.22, 0.28], [0, 0, 0]);
    drawPart(0, 1.64, 0.18, 0.3, 0.11, 0.06, 0, e.def.accentCol, e.def.accentCol, "white");

    // Floating 3D HP bar if damaged
    if (e.hp < e.maxHp) {
      const ratio = Math.max(0, e.hp / e.maxHp);
      const barY = e.y + e.height + 0.28;
      Mat4.fromTRS(e.x, barY, e.z, 0, e.yaw, 0, 0.9, 0.08, 0.04, matScratch);
      renderer.drawMesh(meshes.unitBox, matScratch, renderer.textures.white, [0.12, 0.14, 0.18], [0, 0, 0], 4, 1);

      Mat4.fromTRS(e.x, barY, e.z, 0, e.yaw, 0, 0.86 * ratio, 0.06, 0.06, matScratch);
      const barCol = ratio > 0.5 ? [0.25, 0.95, 0.45] : ratio > 0.25 ? [0.98, 0.8, 0.15] : [0.98, 0.25, 0.35];
      renderer.drawMesh(meshes.unitBox, matScratch, renderer.textures.white, barCol, barCol, 4, 1);
    }
  }

  Apex.Entities = {
    ENEMY_TYPES,
    createEnemy,
    updateEnemy,
    renderEnemy,
    hasLineOfSight,
    resolveHorizontalCollision,
  };
})(window);

// Main Game Controller: FPS Physics, Combat, Wave/Mode Logic, HUD & Minimap
(function (global) {
  "use strict";

  const Apex = (global.Apex = global.Apex || {});
  const { clamp, lerp, damp, degToRad, Mat4, rayAABB, raySphere, getAimVectors } = Apex.Math;

  const DIFF_CONFIG = {
    easy: { hpMult: 0.75, dmgMult: 0.65, scoreMult: 0.8 },
    normal: { hpMult: 1.0, dmgMult: 1.0, scoreMult: 1.0 },
    hard: { hpMult: 1.35, dmgMult: 1.35, scoreMult: 1.3 },
    nightmare: { hpMult: 1.75, dmgMult: 1.75, scoreMult: 1.75 },
  };

  class Game {
    constructor() {
      this.canvas = document.getElementById("game-canvas");
      this.minimapCanvas = document.getElementById("minimap-canvas");
      this.minimapCtx = this.minimapCanvas.getContext("2d");

      this.renderer = new Apex.Renderer.Renderer(this.canvas);
      this.weaponMeshes = Apex.Weapons.buildWeaponMeshes(this.renderer.gl);

      this.state = "menu"; // menu | playing | paused | result
      this.mode = "survival"; // survival | timeattack | range
      this.difficulty = "normal";

      this.settings = this.loadSettings();
      this.highScores = this.loadHighScores();

      this.keys = {};
      this.mouseDownLeft = false;
      this.mouseDownRight = false;

      this.level = null;
      this.enemies = [];
      this.enemyProjectiles = [];
      this.grenades = [];
      this.tracers = [];
      this.particles = [];
      this.pointLights = [];
      this.damagePopups = [];

      this.player = null;
      this.weapons = [];
      this.currentWeaponIdx = 0;

      this.stats = {
        score: 0,
        kills: 0,
        headshots: 0,
        shotsFired: 0,
        shotsHit: 0,
        totalDamage: 0,
        streak: 0,
        streakTimer: 0,
        wave: 1,
        waveToSpawn: 0,
        waveDelay: 0,
        elapsed: 0,
        timeAttackRemaining: 20,
      };

      this.ui = this.cacheDOM();
      this.bindUI();
      this.applySettingsToDOM();
      this.updateHighScoreUI();
      this.buildWeaponSlotsUI();

      // Scratch matrices to avoid per-frame allocations
      this.viewMat = new Float32Array(16);
      this.projMat = new Float32Array(16);
      this.viewProjMat = new Float32Array(16);
      this.vmProjMat = new Float32Array(16);
      this.matScratch = new Float32Array(16);
      this.matWeapon = new Float32Array(16);
      this.matPart = new Float32Array(16);

      this.lastTime = performance.now();
      this.previewLevel = Apex.Levels.compileLevelMeshes(this.renderer.gl, Apex.Levels.buildCyberArena());
      this.renderer.resize();
      window.addEventListener("resize", () => this.renderer.resize());

      requestAnimationFrame((t) => this.loop(t));
    }

    cacheDOM() {
      return {
        hud: document.getElementById("hud"),
        menu: document.getElementById("menu-overlay"),
        pause: document.getElementById("pause-overlay"),
        settings: document.getElementById("settings-overlay"),
        result: document.getElementById("result-overlay"),
        scope: document.getElementById("scope-overlay"),
        crosshair: document.getElementById("crosshair"),
        hitmarker: document.getElementById("hitmarker"),
        dmgVig: document.getElementById("damage-vignette"),
        dashVig: document.getElementById("dash-vignette"),
        dmgIndicators: document.getElementById("damage-indicators"),
        dmgNumbers: document.getElementById("damage-numbers"),
        killFeed: document.getElementById("kill-feed"),
        banner: document.getElementById("banner-announce"),
        bannerSub: document.getElementById("banner-sub"),
        bannerMain: document.getElementById("banner-main"),
        reloadWrap: document.getElementById("reload-bar-wrap"),
        reloadFill: document.getElementById("reload-fill"),
        promptHint: document.getElementById("prompt-hint"),

        modeLabel: document.getElementById("hud-mode-label"),
        waveVal: document.getElementById("hud-wave-value"),
        enemiesVal: document.getElementById("hud-enemies"),
        scoreVal: document.getElementById("hud-score"),
        streakVal: document.getElementById("hud-streak"),

        hpBar: document.getElementById("hp-bar"),
        hpNum: document.getElementById("hp-num"),
        armorBar: document.getElementById("armor-bar"),
        armorNum: document.getElementById("armor-num"),
        dashCdFill: document.getElementById("dash-cd-fill"),
        focusCdFill: document.getElementById("focus-cd-fill"),
        chipFocus: document.getElementById("chip-focus"),
        grenadeCount: document.getElementById("grenade-count"),
        weaponSlots: document.getElementById("weapon-slots"),

        weaponCode: document.getElementById("weapon-code"),
        weaponName: document.getElementById("weapon-name"),
        ammoMag: document.getElementById("ammo-mag"),
        ammoReserve: document.getElementById("ammo-reserve"),
        fireMode: document.getElementById("fire-mode-badge"),

        bestSurvival: document.getElementById("best-survival"),
        bestTimeAttack: document.getElementById("best-timeattack"),
      };
    }

    loadSettings() {
      try {
        const raw = localStorage.getItem("apex_strike_settings");
        if (raw) return Object.assign({ sens: 1.0, fov: 78, vol: 0.7, chColor: "#38bdf8" }, JSON.parse(raw));
      } catch (_) {}
      return { sens: 1.0, fov: 78, vol: 0.7, chColor: "#38bdf8" };
    }

    saveSettings() {
      try {
        localStorage.setItem("apex_strike_settings", JSON.stringify(this.settings));
      } catch (_) {}
    }

    loadHighScores() {
      try {
        const raw = localStorage.getItem("apex_strike_scores");
        if (raw) return Object.assign({ survival: 0, timeattack: null }, JSON.parse(raw));
      } catch (_) {}
      return { survival: 0, timeattack: null };
    }

    saveHighScores() {
      try {
        localStorage.setItem("apex_strike_scores", JSON.stringify(this.highScores));
      } catch (_) {}
    }

    updateHighScoreUI() {
      this.ui.bestSurvival.textContent = this.highScores.survival.toLocaleString();
      this.ui.bestTimeAttack.textContent =
        this.highScores.timeattack !== null ? `${this.highScores.timeattack.toFixed(2)}s` : "--";
    }

    bindUI() {
      // Mode buttons
      document.querySelectorAll(".mode-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          this.mode = btn.dataset.mode;
        });
      });

      // Difficulty buttons
      document.querySelectorAll(".diff-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.querySelectorAll(".diff-btn").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          this.difficulty = btn.dataset.diff;
        });
      });

      document.getElementById("btn-start").addEventListener("click", () => this.startGame());
      document.getElementById("btn-resume").addEventListener("click", () => this.resumeGame());
      document.getElementById("btn-restart").addEventListener("click", () => this.startGame());
      document.getElementById("btn-quit").addEventListener("click", () => this.returnToMenu());
      document.getElementById("btn-result-retry").addEventListener("click", () => this.startGame());
      document.getElementById("btn-result-menu").addEventListener("click", () => this.returnToMenu());

      const openSettings = () => {
        this.settingsReturnTo = this.state;
        this.ui.settings.classList.remove("hidden");
      };
      document.getElementById("btn-open-settings").addEventListener("click", openSettings);
      document.getElementById("btn-pause-settings").addEventListener("click", openSettings);
      document.getElementById("btn-close-settings").addEventListener("click", () => {
        this.ui.settings.classList.add("hidden");
        this.saveSettings();
      });

      // Settings sliders
      const optSens = document.getElementById("opt-sens");
      const optFov = document.getElementById("opt-fov");
      const optVol = document.getElementById("opt-vol");

      optSens.addEventListener("input", () => {
        this.settings.sens = parseFloat(optSens.value);
        document.getElementById("val-sens").textContent = this.settings.sens.toFixed(2);
      });
      optFov.addEventListener("input", () => {
        this.settings.fov = parseInt(optFov.value, 10);
        document.getElementById("val-fov").textContent = `${this.settings.fov}°`;
      });
      optVol.addEventListener("input", () => {
        this.settings.vol = parseFloat(optVol.value);
        document.getElementById("val-vol").textContent = `${Math.round(this.settings.vol * 100)}%`;
        Apex.Sound.setVolume(this.settings.vol);
      });

      document.querySelectorAll(".color-pick").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.querySelectorAll(".color-pick").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          this.settings.chColor = btn.dataset.color;
          document.documentElement.style.setProperty("--ch-color", this.settings.chColor);
        });
      });

      // Keyboard & Mouse
      window.addEventListener("keydown", (e) => this.onKeyDown(e));
      window.addEventListener("keyup", (e) => {
        this.keys[e.code] = false;
      });

      this.canvas.addEventListener("mousedown", (e) => {
        if (this.state !== "playing") return;
        if (document.pointerLockElement !== this.canvas) {
          this.requestLock();
        }
        Apex.Sound.init();
        if (e.button === 0) {
          this.mouseDownLeft = true;
          this.tryShoot(true);
        } else if (e.button === 2) {
          this.mouseDownRight = true;
        }
      });

      window.addEventListener("mouseup", (e) => {
        if (e.button === 0) this.mouseDownLeft = false;
        if (e.button === 2) this.mouseDownRight = false;
      });

      window.addEventListener("contextmenu", (e) => {
        if (this.state === "playing") e.preventDefault();
      });

      window.addEventListener("wheel", (e) => {
        if (this.state !== "playing") return;
        const dir = e.deltaY > 0 ? 1 : -1;
        const next = (this.currentWeaponIdx + dir + this.weapons.length) % this.weapons.length;
        this.switchWeapon(next);
      });

      document.addEventListener("mousemove", (e) => {
        if (this.state !== "playing") return;
        if (document.pointerLockElement !== this.canvas) return;
        const adsSens = this.player.adsAmount > 0.4 ? (this.currentWeapon().def.isScoped ? 0.35 : 0.65) : 1.0;
        const factor = 0.0021 * this.settings.sens * adsSens;
        this.player.yaw -= e.movementX * factor;
        this.player.pitch = clamp(this.player.pitch - e.movementY * factor, -1.48, 1.48);
      });

      document.addEventListener("pointerlockchange", () => {
        if (this.state === "playing" && document.pointerLockElement !== this.canvas) {
          this.pauseGame();
        }
      });
    }

    applySettingsToDOM() {
      document.getElementById("opt-sens").value = this.settings.sens;
      document.getElementById("val-sens").textContent = this.settings.sens.toFixed(2);
      document.getElementById("opt-fov").value = this.settings.fov;
      document.getElementById("val-fov").textContent = `${this.settings.fov}°`;
      document.getElementById("opt-vol").value = this.settings.vol;
      document.getElementById("val-vol").textContent = `${Math.round(this.settings.vol * 100)}%`;
      Apex.Sound.setVolume(this.settings.vol);
      document.documentElement.style.setProperty("--ch-color", this.settings.chColor);
      document.querySelectorAll(".color-pick").forEach((b) => {
        b.classList.toggle("active", b.dataset.color === this.settings.chColor);
      });
    }

    buildWeaponSlotsUI() {
      this.ui.weaponSlots.innerHTML = "";
      Apex.Weapons.DEFS.forEach((def, idx) => {
        const div = document.createElement("div");
        div.className = "w-slot" + (idx === 0 ? " active" : "");
        div.innerHTML = `<div class="w-slot-key">${def.slot}</div><div class="w-slot-name">${def.shortName}</div>`;
        this.ui.weaponSlots.appendChild(div);
      });
    }

    requestLock() {
      try {
        if (this.canvas.requestPointerLock) {
          this.canvas.requestPointerLock();
        }
      } catch (_) {}
    }

    startGame() {
      Apex.Sound.init();
      const gl = this.renderer.gl;
      const rawLevel = this.mode === "range" ? Apex.Levels.buildFiringRange() : Apex.Levels.buildCyberArena();
      this.level = Apex.Levels.compileLevelMeshes(gl, rawLevel);

      const diff = DIFF_CONFIG[this.difficulty] || DIFF_CONFIG.normal;
      this.diffHpMult = diff.hpMult;
      this.diffDmgMult = diff.dmgMult;
      this.diffScoreMult = diff.scoreMult;

      const sp = this.level.playerSpawn;
      this.player = {
        x: sp.x,
        y: sp.y,
        z: sp.z,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: sp.yaw,
        pitch: 0,
        radius: 0.44,
        height: 1.8,
        eyeHeight: 1.62,
        grounded: true,
        hp: 100,
        maxHp: 100,
        armor: 50,
        maxArmor: 50,
        grenades: 2,
        dashCd: 0,
        dashActive: 0,
        focusCd: 0,
        focusActive: 0,
        walkBob: 0,
        stepAccum: 0,
        adsAmount: 0,
        fireCooldown: 0,
        reloadTimer: 0,
        reloading: false,
        recoilKickZ: 0,
        recoilKickPitch: 0,
        cameraShake: 0,
        inspectTimer: 0,
        switchAnim: 0,
        damageFlash: 0,
      };

      this.weapons = Apex.Weapons.DEFS.map((d) => Apex.Weapons.createWeaponState(d));
      this.currentWeaponIdx = 0;

      this.enemies = [];
      this.enemyProjectiles = [];
      this.grenades = [];
      this.tracers = [];
      this.particles = [];
      this.pointLights = [];
      this.clearDamagePopups();
      this.ui.killFeed.innerHTML = "";

      this.stats = {
        score: 0,
        kills: 0,
        headshots: 0,
        shotsFired: 0,
        shotsHit: 0,
        totalDamage: 0,
        streak: 0,
        streakTimer: 0,
        wave: 1,
        waveToSpawn: 0,
        waveDelay: 0,
        elapsed: 0,
        timeAttackRemaining: 20,
      };

      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.keys = {};

      // Mode setup
      if (this.mode === "survival") {
        this.ui.modeLabel.textContent = "WAVE SURVIVAL";
        this.startWave(1);
      } else if (this.mode === "timeattack") {
        this.ui.modeLabel.textContent = "TIME ATTACK (20 KILLS)";
        this.stats.timeAttackRemaining = 20;
        this.spawnBatch(6);
        this.showBanner("TIME ATTACK", "20 KILLS TRIAL");
      } else {
        this.ui.modeLabel.textContent = "FIRING RANGE";
        this.spawnRangeDummies();
        this.showBanner("TRAINING GROUND", "사격장 모드 (무제한 탄약)");
      }

      this.state = "playing";
      this.ui.menu.classList.add("hidden");
      this.ui.pause.classList.add("hidden");
      this.ui.result.classList.add("hidden");
      this.ui.settings.classList.add("hidden");
      this.ui.hud.classList.remove("hidden");
      this.updateWeaponHUD();
      this.requestLock();
    }

    pauseGame() {
      if (this.state !== "playing") return;
      this.state = "paused";
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.ui.pause.classList.remove("hidden");
    }

    resumeGame() {
      if (this.state !== "paused") return;
      this.state = "playing";
      this.ui.pause.classList.add("hidden");
      this.ui.settings.classList.add("hidden");
      this.requestLock();
    }

    returnToMenu() {
      this.state = "menu";
      if (document.pointerLockElement) document.exitPointerLock();
      this.ui.hud.classList.add("hidden");
      this.ui.pause.classList.add("hidden");
      this.ui.result.classList.add("hidden");
      this.ui.scope.classList.add("hidden");
      this.ui.menu.classList.remove("hidden");
      this.updateHighScoreUI();
    }

    endGame(victory) {
      this.state = "result";
      if (document.pointerLockElement) document.exitPointerLock();
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.ui.scope.classList.add("hidden");
      this.ui.hud.classList.add("hidden");
      this.ui.result.classList.remove("hidden");

      const acc = this.stats.shotsFired > 0 ? Math.round((this.stats.shotsHit / this.stats.shotsFired) * 100) : 0;
      document.getElementById("result-badge").textContent = victory ? "MISSION COMPLETE" : "MIA // OPERATIVE DOWN";
      document.getElementById("result-title").textContent = victory ? "임무 완수!" : "전투 불능";
      document.getElementById("res-score").textContent = this.stats.score.toLocaleString();
      document.getElementById("res-wave").textContent =
        this.mode === "timeattack" ? `${this.stats.elapsed.toFixed(2)}s` : `WAVE ${this.stats.wave}`;
      document.getElementById("res-kills").textContent = this.stats.kills;
      document.getElementById("res-headshots").textContent = this.stats.headshots;
      document.getElementById("res-accuracy").textContent = `${acc}%`;
      document.getElementById("res-damage").textContent = Math.round(this.stats.totalDamage).toLocaleString();

      if (this.mode === "survival" && this.stats.score > this.highScores.survival) {
        this.highScores.survival = this.stats.score;
        this.saveHighScores();
      }
      if (this.mode === "timeattack" && victory) {
        if (this.highScores.timeattack === null || this.stats.elapsed < this.highScores.timeattack) {
          this.highScores.timeattack = this.stats.elapsed;
          this.saveHighScores();
        }
      }
    }

    onKeyDown(e) {
      this.keys[e.code] = true;
      if (e.code === "Escape") {
        if (this.state === "playing") this.pauseGame();
        else if (this.state === "paused") this.resumeGame();
        return;
      }
      if (this.state !== "playing") return;

      if (e.code === "Digit1") this.switchWeapon(0);
      else if (e.code === "Digit2") this.switchWeapon(1);
      else if (e.code === "Digit3") this.switchWeapon(2);
      else if (e.code === "Digit4") this.switchWeapon(3);
      else if (e.code === "Digit5") this.switchWeapon(4);
      else if (e.code === "KeyR") this.startReload();
      else if (e.code === "KeyG") this.throwGrenade();
      else if (e.code === "KeyC") this.triggerDash();
      else if (e.code === "KeyQ") this.triggerFocus();
      else if (e.code === "KeyV") this.player.inspectTimer = 1.1;
      else if (e.code === "Space" && this.player.grounded) {
        this.player.vy = 8.4;
        this.player.grounded = false;
        Apex.Sound.playJump();
      }
    }

    currentWeapon() {
      return this.weapons[this.currentWeaponIdx];
    }

    switchWeapon(idx) {
      if (idx === this.currentWeaponIdx || idx < 0 || idx >= this.weapons.length) return;
      this.currentWeaponIdx = idx;
      this.player.reloading = false;
      this.player.reloadTimer = 0;
      this.player.switchAnim = 1.0;
      this.player.inspectTimer = 0;
      this.ui.reloadWrap.classList.add("hidden");
      this.updateWeaponHUD();
    }

    updateWeaponHUD() {
      const w = this.currentWeapon();
      this.ui.weaponCode.textContent = w.def.code;
      this.ui.weaponName.textContent = w.def.name;
      this.ui.ammoMag.textContent = w.mag;
      this.ui.ammoMag.classList.toggle("low", w.mag <= Math.ceil(w.def.magSize * 0.25));
      this.ui.ammoReserve.textContent = this.mode === "range" ? "∞" : w.reserve;
      this.ui.fireMode.textContent = w.def.fireMode;

      const slots = this.ui.weaponSlots.children;
      for (let i = 0; i < slots.length; i++) {
        slots[i].classList.toggle("active", i === this.currentWeaponIdx);
      }
    }

    startReload() {
      const w = this.currentWeapon();
      if (this.player.reloading) return;
      if (w.mag >= w.def.magSize) return;
      if (this.mode !== "range" && w.reserve <= 0) return;

      this.player.reloading = true;
      this.player.reloadTimer = w.def.reloadTime;
      this.player.inspectTimer = 0;
      this.ui.reloadWrap.classList.remove("hidden");
      Apex.Sound.playReload();
    }

    finishReload() {
      const w = this.currentWeapon();
      const needed = w.def.magSize - w.mag;
      if (this.mode === "range") {
        w.mag = w.def.magSize;
      } else {
        const take = Math.min(needed, w.reserve);
        w.mag += take;
        w.reserve -= take;
      }
      this.player.reloading = false;
      this.ui.reloadWrap.classList.add("hidden");
      this.updateWeaponHUD();
    }

    triggerDash() {
      const p = this.player;
      if (p.dashCd > 0 || p.dashActive > 0) return;
      const { right, flatForward } = getAimVectors(p.yaw, p.pitch);
      let mx = 0, mz = 0;
      if (this.keys["KeyW"]) { mx += flatForward.x; mz += flatForward.z; }
      if (this.keys["KeyS"]) { mx -= flatForward.x; mz -= flatForward.z; }
      if (this.keys["KeyD"]) { mx += right.x; mz += right.z; }
      if (this.keys["KeyA"]) { mx -= right.x; mz -= right.z; }
      const len = Math.hypot(mx, mz);
      if (len < 0.01) {
        mx = flatForward.x;
        mz = flatForward.z;
      } else {
        mx /= len;
        mz /= len;
      }
      p.vx = mx * 19.5;
      p.vz = mz * 19.5;
      p.dashActive = 0.26;
      p.dashCd = 2.2;
      Apex.Sound.playDash();
    }

    triggerFocus() {
      const p = this.player;
      if (p.focusCd > 0 || p.focusActive > 0) return;
      p.focusActive = 3.5;
      p.focusCd = 11.0;
      this.showBanner("TACTICAL FOCUS", "시간 감속 활성화");
    }

    throwGrenade() {
      const p = this.player;
      if (p.grenades <= 0) return;
      p.grenades--;
      const { forward } = getAimVectors(p.yaw, p.pitch);
      const speed = 17.5;
      this.grenades.push({
        x: p.x + forward.x * 0.5,
        y: p.y + p.eyeHeight - 0.1,
        z: p.z + forward.z * 0.5,
        vx: forward.x * speed + p.vx * 0.25,
        vy: forward.y * speed + 4.2,
        vz: forward.z * speed + p.vz * 0.25,
        fuse: 1.5,
      });
    }

    tryShoot(isClick) {
      const p = this.player;
      const w = this.currentWeapon();
      if (p.reloading) return;
      if (!w.def.auto && !isClick) return;
      if (p.fireCooldown > 0) return;

      if (w.mag <= 0) {
        if (isClick) {
          Apex.Sound.playEmptyClick();
          this.startReload();
        }
        return;
      }

      w.mag--;
      p.fireCooldown = 1 / w.def.fireRate;
      p.inspectTimer = 0;
      this.stats.shotsFired++;

      Apex.Sound.playShoot(w.def.id);

      // Muzzle flash light & weapon recoil kick
      const { forward, right } = getAimVectors(p.yaw, p.pitch);
      const muzzleX = p.x + forward.x * 0.8 + right.x * 0.2;
      const muzzleY = p.y + p.eyeHeight - 0.1 + forward.y * 0.6;
      const muzzleZ = p.z + forward.z * 0.8 + right.z * 0.2;

      this.addPointLight(muzzleX, muzzleY, muzzleZ, 2.8, 2.1, 1.1, 0.07);
      p.recoilKickZ = Math.min(0.12, p.recoilKickZ + 0.045);
      p.recoilKickPitch = Math.min(0.16, p.recoilKickPitch + w.def.recoilPitch * 0.8);
      p.cameraShake = Math.max(p.cameraShake, w.def.id === "shotgun" || w.def.id === "sniper" ? 0.028 : 0.008);

      // Camera climb
      const adsScale = lerp(1.0, 0.65, p.adsAmount);
      p.pitch = clamp(p.pitch + w.def.recoilPitch * adsScale, -1.48, 1.48);
      p.yaw += (Math.random() - 0.5) * 2 * w.def.recoilYaw * adsScale;

      const moveSpeed = Math.hypot(p.vx, p.vz);
      const spread = lerp(w.def.spreadHip, w.def.spreadAds, p.adsAmount) + (moveSpeed > 2 ? 0.006 : 0);

      let anyHit = false;
      let anyHeadshot = false;

      for (let pel = 0; pel < w.def.pellets; pel++) {
        const rx = (Math.random() - 0.5) * 2 * spread;
        const ry = (Math.random() - 0.5) * 2 * spread;
        const rz = (Math.random() - 0.5) * 2 * spread;
        const dx = forward.x + rx;
        const dy = forward.y + ry;
        const dz = forward.z + rz;
        const dLen = Math.hypot(dx, dy, dz) || 1;
        const ndx = dx / dLen, ndy = dy / dLen, ndz = dz / dLen;

        const ox = p.x, oy = p.y + p.eyeHeight, oz = p.z;

        // 1. Find nearest wall hit
        let wallDist = 140;
        for (const b of this.level.boxes) {
          if (!b.solid) continue;
          const t = rayAABB(ox, oy, oz, ndx, ndy, ndz, b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ);
          if (t < wallDist) wallDist = t;
        }

        // 2. Find enemy hits (supports piercing for rail sniper)
        const hits = [];
        for (const e of this.enemies) {
          if (e.dead) continue;
          const s = e.def.scale;
          const headT = raySphere(ox, oy, oz, ndx, ndy, ndz, e.x, e.y + e.def.headY * s, e.z, e.def.headR * s * 1.18);
          const r = e.radius;
          const bodyT = rayAABB(ox, oy, oz, ndx, ndy, ndz, e.x - r, e.y, e.z - r, e.x + r, e.y + e.height, e.z + r);

          if (headT < wallDist) {
            hits.push({ enemy: e, t: headT, headshot: true });
          } else if (bodyT < wallDist) {
            hits.push({ enemy: e, t: bodyT, headshot: false });
          }
        }
        hits.sort((a, b) => a.t - b.t);

        let tracerEndDist = wallDist;
        if (hits.length > 0) {
          const maxTargets = w.def.pierce ? hits.length : 1;
          for (let hIdx = 0; hIdx < maxTargets; hIdx++) {
            const hit = hits[hIdx];
            anyHit = true;
            if (hit.headshot) anyHeadshot = true;

            const dmg = Math.round(w.def.damage * (hit.headshot ? w.def.headMult : 1.0));
            const hx = ox + ndx * hit.t;
            const hy = oy + ndy * hit.t;
            const hz = oz + ndz * hit.t;

            this.damageEnemy(hit.enemy, dmg, hit.headshot, hx, hy, hz, w.def.name);
            this.spawnSparks(hx, hy, hz, hit.headshot ? [1, 0.85, 0.2] : [1, 0.35, 0.2], 7);
            if (!w.def.pierce) tracerEndDist = hit.t;
          }
        } else {
          // Check static firing range targets
          let hitStatic = false;
          if (this.mode === "range" && this.level.rangeTargets) {
            for (const rt of this.level.rangeTargets) {
              const t = raySphere(ox, oy, oz, ndx, ndy, ndz, rt.x, rt.y, rt.z, 0.72);
              if (t <= wallDist + 0.25) {
                const hx = ox + ndx * t;
                const hy = oy + ndy * t;
                const hz = oz + ndz * t;
                const centerDist = Math.hypot(hx - rt.x, hy - rt.y);
                const isBullseye = centerDist < 0.25;
                const dmg = Math.round(w.def.damage * (isBullseye ? w.def.headMult : 1.0));
                anyHit = true;
                if (isBullseye) anyHeadshot = true;
                this.stats.totalDamage += dmg;
                this.spawnDamagePopup(hx, hy + 0.25, hz, dmg, isBullseye);
                this.spawnSparks(hx, hy, hz, isBullseye ? [1, 0.85, 0.2] : [0.3, 0.9, 1], 6);
                hitStatic = true;
                break;
              }
            }
          }
          if (!hitStatic && wallDist < 135) {
            const wx = ox + ndx * wallDist;
            const wy = oy + ndy * wallDist;
            const wz = oz + ndz * wallDist;
            this.spawnSparks(wx, wy, wz, [0.95, 0.78, 0.45], 4);
          }
        }

        // Tracer line
        const endX = ox + ndx * Math.min(tracerEndDist, 85);
        const endY = oy + ndy * Math.min(tracerEndDist, 85);
        const endZ = oz + ndz * Math.min(tracerEndDist, 85);
        this.tracers.push({
          x1: muzzleX,
          y1: muzzleY,
          z1: muzzleZ,
          x2: endX,
          y2: endY,
          z2: endZ,
          color: w.def.tracerColor,
          life: w.def.id === "sniper" ? 0.22 : 0.08,
          maxLife: w.def.id === "sniper" ? 0.22 : 0.08,
        });
      }

      if (anyHit) {
        this.stats.shotsHit++;
        this.triggerHitmarker(anyHeadshot);
        Apex.Sound.playHitmarker(anyHeadshot);
      }

      this.updateWeaponHUD();
      if (w.mag === 0) {
        this.startReload();
      }
    }

    damageEnemy(e, dmg, isHeadshot, hx, hy, hz, weaponName) {
      if (e.dead) return;
      e.hp -= dmg;
      e.hitFlash = 1.0;
      this.stats.totalDamage += dmg;
      this.spawnDamagePopup(hx, hy + 0.22, hz, dmg, isHeadshot);

      if (e.hp <= 0) {
        e.dead = true;
        this.stats.kills++;
        if (isHeadshot) this.stats.headshots++;
        this.stats.streak++;
        this.stats.streakTimer = 5.0;

        const streakBonus = 1 + Math.min(this.stats.streak - 1, 5) * 0.15;
        const hsBonus = isHeadshot ? 1.4 : 1.0;
        const gained = Math.round(e.def.score * this.diffScoreMult * streakBonus * hsBonus);
        this.stats.score += gained;

        Apex.Sound.playKill();
        this.spawnSparks(e.x, e.y + 1.0, e.z, e.def.accentCol, 22);
        this.addPointLight(e.x, e.y + 1.1, e.z, e.def.accentCol[0] * 2, e.def.accentCol[1] * 2, e.def.accentCol[2] * 2, 0.25);

        const hsTag = isHeadshot ? " [HEADSHOT]" : "";
        this.pushKillFeed(`${weaponName} ➔ ${e.def.name}${hsTag} (+${gained})`, isHeadshot);

        if (e.typeKey === "dummy") {
          e.respawnTimer = 2.2;
        }

        if (this.mode === "timeattack") {
          this.stats.timeAttackRemaining--;
          if (this.stats.timeAttackRemaining <= 0) {
            this.endGame(true);
          }
        }
      }
    }

    damagePlayer(amount, srcX, srcZ) {
      const p = this.player;
      if (amount <= 0) return;

      let rem = amount;
      if (p.armor > 0) {
        const absorb = Math.min(p.armor, rem * 0.65);
        p.armor -= absorb;
        rem -= absorb;
      }
      p.hp = Math.max(0, p.hp - rem);
      p.damageFlash = 1.0;
      p.cameraShake = Math.max(p.cameraShake, 0.035);
      Apex.Sound.playDamageTaken();

      // Directional damage indicator arc
      if (srcX !== undefined) {
        const toSrcX = srcX - p.x;
        const toSrcZ = srcZ - p.z;
        const { flatForward, right } = getAimVectors(p.yaw, 0);
        const fDot = toSrcX * flatForward.x + toSrcZ * flatForward.z;
        const rDot = toSrcX * right.x + toSrcZ * right.z;
        const angleDeg = (Math.atan2(rDot, fDot) * 180) / Math.PI;

        const arc = document.createElement("div");
        arc.className = "dmg-arc";
        arc.style.transform = `rotate(${angleDeg}deg)`;
        this.ui.dmgIndicators.appendChild(arc);
        setTimeout(() => arc.remove(), 420);
      }

      if (p.hp <= 0) {
        this.endGame(false);
      }
    }

    triggerHitmarker(crit) {
      const hm = this.ui.hitmarker;
      hm.classList.remove("active", "crit");
      void hm.offsetWidth;
      hm.classList.add("active");
      if (crit) hm.classList.add("crit");
      clearTimeout(this.hmTimer);
      this.hmTimer = setTimeout(() => hm.classList.remove("active", "crit"), 110);
    }

    pushKillFeed(text, headshot) {
      const item = document.createElement("div");
      item.className = "kill-item" + (headshot ? " headshot" : "");
      item.textContent = text;
      this.ui.killFeed.prepend(item);
      while (this.ui.killFeed.children.length > 5) {
        this.ui.killFeed.lastChild.remove();
      }
      setTimeout(() => item.remove(), 3500);
    }

    showBanner(sub, main) {
      this.ui.bannerSub.textContent = sub;
      this.ui.bannerMain.textContent = main;
      this.ui.banner.classList.remove("hidden");
      clearTimeout(this.bannerTimer);
      this.bannerTimer = setTimeout(() => this.ui.banner.classList.add("hidden"), 2300);
    }

    spawnDamagePopup(wx, wy, wz, amount, crit) {
      const el = document.createElement("div");
      el.className = "dmg-pop" + (crit ? " crit" : "");
      el.textContent = crit ? `${amount}!` : `${amount}`;
      this.ui.dmgNumbers.appendChild(el);
      this.damagePopups.push({ wx, wy, wz, vy: 1.4, life: 0.65, el });
    }

    clearDamagePopups() {
      for (const dp of this.damagePopups) dp.el.remove();
      this.damagePopups = [];
    }

    addPointLight(x, y, z, r, g, b, life) {
      this.pointLights.push({ x, y, z, r, g, b, life, maxLife: life });
    }

    spawnSparks(x, y, z, color, count) {
      for (let i = 0; i < count; i++) {
        const speed = 2.5 + Math.random() * 7.5;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI;
        this.particles.push({
          x,
          y,
          z,
          vx: Math.sin(phi) * Math.cos(theta) * speed,
          vy: Math.abs(Math.cos(phi)) * speed + 1.5,
          vz: Math.sin(phi) * Math.sin(theta) * speed,
          size: 0.06 + Math.random() * 0.08,
          color,
          life: 0.25 + Math.random() * 0.35,
          maxLife: 0.6,
        });
      }
    }

    startWave(waveNum) {
      this.stats.wave = waveNum;
      this.stats.waveToSpawn = 5 + waveNum * 3;
      this.stats.waveDelay = 0.6;
      this.showBanner("WAVE INCOMING", `WAVE ${waveNum}`);
      Apex.Sound.playWaveBanner();

      // Supply refill between waves
      if (waveNum > 1) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 20);
        this.player.armor = Math.min(this.player.maxArmor, this.player.armor + 25);
        this.player.grenades = Math.min(3, this.player.grenades + 1);
        for (const w of this.weapons) {
          w.reserve = Math.min(w.def.reserveMax, w.reserve + Math.ceil(w.def.magSize * 1.5));
        }
        this.updateWeaponHUD();
      }
    }

    pickEnemyTypeForWave(wave) {
      const r = Math.random();
      if (wave === 1) return r < 0.75 ? "trooper" : "rusher";
      if (wave === 2) return r < 0.5 ? "trooper" : r < 0.85 ? "rusher" : "sniper";
      if (r < 0.38) return "trooper";
      if (r < 0.66) return "rusher";
      if (r < 0.84) return "sniper";
      return "heavy";
    }

    spawnBatch(count) {
      const spawns = this.level.enemySpawns;
      for (let i = 0; i < count; i++) {
        // Choose spawn farthest from player to avoid unfair pop-in
        let best = spawns[Math.floor(Math.random() * spawns.length)];
        let bestDist = 0;
        for (let t = 0; t < 4; t++) {
          const cand = spawns[Math.floor(Math.random() * spawns.length)];
          const d = Math.hypot(cand.x - this.player.x, cand.z - this.player.z);
          if (d > bestDist) {
            bestDist = d;
            best = cand;
          }
        }
        const type = this.pickEnemyTypeForWave(this.stats.wave);
        this.enemies.push(Apex.Entities.createEnemy(type, best, this.diffHpMult));
      }
    }

    spawnRangeDummies() {
      const specs = [
        { x: 0, y: 0, z: -12, patrolAmp: 5.5 },
        { x: -3, y: 0, z: -24, patrolAmp: 6.5 },
        { x: 3, y: 0, z: -37, patrolAmp: 7.5 },
      ];
      for (const s of specs) {
        this.enemies.push(Apex.Entities.createEnemy("dummy", s, 1.0));
      }
    }

    loop(now) {
      const rawDt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;

      if (this.state === "playing") {
        this.update(rawDt);
        this.render();
      } else if (this.state === "menu") {
        this.renderMenuBackdrop(now * 0.001);
      } else if (this.level) {
        this.render();
      } else {
        this.renderMenuBackdrop(now * 0.001);
      }

      requestAnimationFrame((t) => this.loop(t));
    }

    renderMenuBackdrop(t) {
      if (!this.previewLevel) return;
      const aspect = this.canvas.width / Math.max(1, this.canvas.height);
      Mat4.perspective(degToRad(68), aspect, 0.1, 160, this.projMat);
      const radius = 21;
      const camPos = {
        x: Math.cos(t * 0.18) * radius,
        y: 8.5 + Math.sin(t * 0.35) * 1.4,
        z: Math.sin(t * 0.18) * radius,
      };
      Mat4.lookAt(camPos, { x: 0, y: 2.0, z: 0 }, { x: 0, y: 1, z: 0 }, this.viewMat);
      Mat4.multiply(this.projMat, this.viewMat, this.viewProjMat);

      const lights = [
        { x: 0, y: 4.5, z: 0, r: 0.7, g: 1.8, b: 2.6 },
        { x: Math.cos(t * 0.6) * 12, y: 3.5, z: Math.sin(t * 0.6) * 12, r: 2.0, g: 0.8, b: 0.4 },
      ];
      this.renderer.beginFrame(camPos, this.viewProjMat, lights);
      this.renderer.setBlend(false);
      for (const b of this.previewLevel.boxes) {
        Mat4.fromTRS(b.x, b.y, b.z, 0, 0, 0, 1, 1, 1, this.matScratch);
        this.renderer.drawMesh(b.mesh, this.matScratch, this.renderer.textures[b.tex], b.color, b.emissive, 18, 1);
      }
    }

    update(dt) {
      const p = this.player;
      const w = this.currentWeapon();

      this.stats.elapsed += dt;
      if (this.stats.streakTimer > 0) {
        this.stats.streakTimer -= dt;
        if (this.stats.streakTimer <= 0) this.stats.streak = 0;
      }

      // Tactical focus time scale
      if (p.focusActive > 0) {
        p.focusActive = Math.max(0, p.focusActive - dt);
      }
      if (p.focusCd > 0) p.focusCd = Math.max(0, p.focusCd - dt);
      if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);
      if (p.dashActive > 0) p.dashActive = Math.max(0, p.dashActive - dt);

      const worldScale = p.focusActive > 0 ? 0.35 : 1.0;
      const worldDt = dt * worldScale;

      // ADS & Sniper scope
      const wantAds = this.mouseDownRight && !p.reloading;
      p.adsAmount = damp(p.adsAmount, wantAds ? 1 : 0, 14, dt);
      const showScope = !!w.def.isScoped && p.adsAmount > 0.72;
      this.ui.scope.classList.toggle("hidden", !showScope);
      this.ui.crosshair.classList.toggle("hidden", showScope);

      // Player movement
      const { right, flatForward } = getAimVectors(p.yaw, p.pitch);
      let wishX = 0, wishZ = 0;
      if (this.keys["KeyW"]) { wishX += flatForward.x; wishZ += flatForward.z; }
      if (this.keys["KeyS"]) { wishX -= flatForward.x; wishZ -= flatForward.z; }
      if (this.keys["KeyD"]) { wishX += right.x; wishZ += right.z; }
      if (this.keys["KeyA"]) { wishX -= right.x; wishZ -= right.z; }

      const wishLen = Math.hypot(wishX, wishZ);
      if (wishLen > 0) {
        wishX /= wishLen;
        wishZ /= wishLen;
      }

      const sprinting = (this.keys["ShiftLeft"] || this.keys["ShiftRight"]) && wishLen > 0 && !wantAds;
      const baseSpeed = sprinting ? 11.0 : wantAds ? 5.2 : 7.8;
      const targetSpeed = baseSpeed * w.def.moveMult;

      if (p.dashActive <= 0) {
        const accel = p.grounded ? 15 : 5;
        p.vx = damp(p.vx, wishX * targetSpeed, accel, dt);
        p.vz = damp(p.vz, wishZ * targetSpeed, accel, dt);
      }

      p.vy -= 22 * dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.y += p.vy * dt;

      // Ground & platform collision
      let groundY = 0;
      for (const b of this.level.boxes) {
        if (!b.solid) continue;
        if (p.x + p.radius > b.minX && p.x - p.radius < b.maxX && p.z + p.radius > b.minZ && p.z - p.radius < b.maxZ) {
          if (b.maxY <= p.y + 0.6 && b.maxY > groundY) {
            groundY = b.maxY;
          }
        }
      }
      if (p.y <= groundY) {
        p.y = groundY;
        p.vy = 0;
        p.grounded = true;
      } else {
        p.grounded = false;
      }

      Apex.Entities.resolveHorizontalCollision(p, this.level);

      // Camera eye height & bob
      const targetEye = p.dashActive > 0 ? 1.05 : 1.62;
      p.eyeHeight = damp(p.eyeHeight, targetEye, 16, dt);
      const horizSpeed = Math.hypot(p.vx, p.vz);
      if (p.grounded && horizSpeed > 1.2 && p.dashActive <= 0) {
        p.walkBob += dt * horizSpeed * 1.45;
        p.stepAccum += dt * horizSpeed;
        if (p.stepAccum > 3.6) {
          p.stepAccum = 0;
          Apex.Sound.playFootstep();
        }
      }

      // Weapons & Auto-fire
      if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);
      if (this.mouseDownLeft && w.def.auto) {
        this.tryShoot(false);
      }
      if (p.reloading) {
        p.reloadTimer -= dt;
        const pct = clamp(1 - p.reloadTimer / w.def.reloadTime, 0, 1) * 100;
        this.ui.reloadFill.style.width = `${pct}%`;
        if (p.reloadTimer <= 0) this.finishReload();
      }

      p.recoilKickZ = damp(p.recoilKickZ, 0, 14, dt);
      p.recoilKickPitch = damp(p.recoilKickPitch, 0, 14, dt);
      p.cameraShake = Math.max(0, p.cameraShake - dt * 0.14);
      p.damageFlash = Math.max(0, p.damageFlash - dt * 3.0);
      p.switchAnim = Math.max(0, p.switchAnim - dt * 4.5);
      if (p.inspectTimer > 0) p.inspectTimer = Math.max(0, p.inspectTimer - dt);

      // Pickups
      for (const pk of this.level.pickups) {
        if (pk.timer > 0) {
          pk.timer -= dt;
          continue;
        }
        const d = Math.hypot(p.x - pk.x, p.z - pk.z);
        if (d < 1.5 && Math.abs(p.y + 0.6 - pk.y) < 1.8) {
          let used = false;
          if (pk.type === "medkit" && p.hp < p.maxHp) {
            p.hp = Math.min(p.maxHp, p.hp + 45);
            used = true;
          } else if (pk.type === "shield" && p.armor < p.maxArmor) {
            p.armor = Math.min(p.maxArmor, p.armor + 35);
            used = true;
          } else if (pk.type === "ammo") {
            for (const ws of this.weapons) {
              ws.reserve = Math.min(ws.def.reserveMax, ws.reserve + ws.def.magSize * 2);
            }
            p.grenades = Math.min(3, p.grenades + 1);
            this.updateWeaponHUD();
            used = true;
          }
          if (used) {
            pk.timer = 18;
            Apex.Sound.playKill();
          }
        }
      }

      // Enemies update
      let aliveCount = 0;
      for (const e of this.enemies) {
        if (e.dead) {
          if (e.typeKey === "dummy") {
            e.respawnTimer -= dt;
            if (e.respawnTimer <= 0) {
              e.dead = false;
              e.hp = e.maxHp;
            }
          }
          continue;
        }
        aliveCount++;
        Apex.Entities.updateEnemy(e, worldDt, p, this.level, this);
      }

      // Clean up dead non-dummy enemies
      if (this.mode !== "range") {
        this.enemies = this.enemies.filter((e) => !e.dead);
      }

      // Wave / Mode Spawning
      if (this.mode === "survival") {
        if (this.stats.waveToSpawn > 0) {
          this.stats.waveDelay -= worldDt;
          if (this.stats.waveDelay <= 0 && aliveCount < 9) {
            const batch = Math.min(this.stats.waveToSpawn, 4);
            this.spawnBatch(batch);
            this.stats.waveToSpawn -= batch;
            this.stats.waveDelay = 2.6;
          }
        } else if (aliveCount === 0) {
          this.startWave(this.stats.wave + 1);
        }
      } else if (this.mode === "timeattack") {
        const needed = this.stats.timeAttackRemaining - aliveCount;
        if (needed > 0 && aliveCount < 7) {
          this.spawnBatch(Math.min(needed, 7 - aliveCount));
        }
      }

      // Enemy Projectiles
      for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
        const pr = this.enemyProjectiles[i];
        pr.life -= worldDt;
        if (pr.life <= 0) {
          this.enemyProjectiles.splice(i, 1);
          continue;
        }
        pr.x += pr.vx * worldDt;
        pr.y += pr.vy * worldDt;
        pr.z += pr.vz * worldDt;

        // Wall collision
        let hitWall = false;
        for (const b of this.level.boxes) {
          if (!b.solid) continue;
          if (pr.x > b.minX && pr.x < b.maxX && pr.y > b.minY && pr.y < b.maxY && pr.z > b.minZ && pr.z < b.maxZ) {
            hitWall = true;
            break;
          }
        }
        if (hitWall) {
          this.spawnSparks(pr.x, pr.y, pr.z, pr.color, 4);
          this.enemyProjectiles.splice(i, 1);
          continue;
        }

        // Player hit check
        const distPlayer = Math.hypot(pr.x - p.x, pr.z - p.z);
        if (distPlayer < 0.6 && pr.y >= p.y && pr.y <= p.y + p.eyeHeight + 0.2) {
          this.damagePlayer(pr.dmg, pr.sourceX, pr.sourceZ);
          this.enemyProjectiles.splice(i, 1);
        }
      }

      // Grenades
      for (let i = this.grenades.length - 1; i >= 0; i--) {
        const g = this.grenades[i];
        g.fuse -= worldDt;
        g.vy -= 20 * worldDt;

        const nx = g.x + g.vx * worldDt;
        const ny = g.y + g.vy * worldDt;
        const nz = g.z + g.vz * worldDt;

        if (ny <= 0.18) {
          g.y = 0.18;
          g.vy = Math.abs(g.vy) * 0.45;
          g.vx *= 0.72;
          g.vz *= 0.72;
        } else {
          g.x = nx;
          g.y = ny;
          g.z = nz;
        }

        // Simple wall bounce
        for (const b of this.level.boxes) {
          if (!b.solid || b.maxY < 0.3) continue;
          if (g.x > b.minX - 0.18 && g.x < b.maxX + 0.18 && g.y > b.minY && g.y < b.maxY && g.z > b.minZ - 0.18 && g.z < b.maxZ + 0.18) {
            g.vx *= -0.5;
            g.vz *= -0.5;
            g.x += g.vx * worldDt * 2;
            g.z += g.vz * worldDt * 2;
          }
        }

        if (g.fuse <= 0) {
          this.detonateGrenade(g);
          this.grenades.splice(i, 1);
        }
      }

      // Tracers & Particles & Lights
      for (let i = this.tracers.length - 1; i >= 0; i--) {
        this.tracers[i].life -= dt;
        if (this.tracers[i].life <= 0) this.tracers.splice(i, 1);
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        pt.vy -= 18 * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.z += pt.vz * dt;
        if (pt.y < 0.05) {
          pt.y = 0.05;
          pt.vy *= -0.35;
        }
      }
      for (let i = this.pointLights.length - 1; i >= 0; i--) {
        this.pointLights[i].life -= dt;
        if (this.pointLights[i].life <= 0) this.pointLights.splice(i, 1);
      }

      // HUD Updates
      this.updateHUD(aliveCount, horizSpeed, dt);
    }

    detonateGrenade(g) {
      Apex.Sound.playExplosion();
      this.player.cameraShake = Math.max(this.player.cameraShake, 0.14);
      this.addPointLight(g.x, g.y + 0.5, g.z, 3.5, 1.8, 0.5, 0.38);
      this.spawnSparks(g.x, g.y + 0.3, g.z, [1.0, 0.55, 0.15], 34);

      const radius = 8.0;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - g.x, e.y + 1.0 - g.y, e.z - g.z);
        if (d < radius) {
          const dmg = Math.round(190 * (1 - d / radius));
          this.damageEnemy(e, dmg, false, e.x, e.y + 1.2, e.z, "FRAG GRENADE");
        }
      }

      const pd = Math.hypot(this.player.x - g.x, this.player.y + 1.0 - g.y, this.player.z - g.z);
      if (pd < radius * 0.75) {
        this.damagePlayer(Math.round(35 * (1 - pd / (radius * 0.75))), g.x, g.z);
      }
    }

    updateHUD(aliveCount, horizSpeed, dt) {
      const p = this.player;
      const w = this.currentWeapon();

      this.ui.hpBar.style.width = `${(p.hp / p.maxHp) * 100}%`;
      this.ui.hpNum.textContent = Math.ceil(p.hp);
      this.ui.armorBar.style.width = `${(p.armor / p.maxArmor) * 100}%`;
      this.ui.armorNum.textContent = Math.ceil(p.armor);

      this.ui.dashCdFill.style.width = `${(1 - p.dashCd / 2.2) * 100}%`;
      this.ui.focusCdFill.style.width = `${(1 - p.focusCd / 11.0) * 100}%`;
      this.ui.chipFocus.classList.toggle("active-glow", p.focusActive > 0);
      this.ui.grenadeCount.textContent = p.grenades;

      this.ui.dmgVig.style.opacity = p.damageFlash * 0.9;
      this.ui.dashVig.style.opacity = p.dashActive > 0 ? 0.85 : p.focusActive > 0 ? 0.45 : 0;

      if (this.mode === "survival") {
        this.ui.waveVal.textContent = `WAVE ${this.stats.wave}`;
        this.ui.enemiesVal.textContent = aliveCount + this.stats.waveToSpawn;
      } else if (this.mode === "timeattack") {
        this.ui.waveVal.textContent = `${this.stats.elapsed.toFixed(1)}s`;
        this.ui.enemiesVal.textContent = this.stats.timeAttackRemaining;
      } else {
        this.ui.waveVal.textContent = "FREE PRACTICE";
        this.ui.enemiesVal.textContent = aliveCount;
      }

      this.ui.scoreVal.textContent = this.stats.score.toLocaleString();
      this.ui.streakVal.textContent = this.stats.streak > 1 ? `${this.stats.streak}x` : this.stats.streak;

      // Dynamic crosshair spread gap
      const spreadPx = clamp(
        (lerp(w.def.spreadHip, w.def.spreadAds, p.adsAmount) * 420) + horizSpeed * 0.55 + p.recoilKickZ * 95,
        4,
        34
      );
      this.ui.crosshair.style.setProperty("--gap", `${spreadPx.toFixed(1)}px`);

      // Update floating damage popups
      const cssW = window.innerWidth;
      const cssH = window.innerHeight;
      for (let i = this.damagePopups.length - 1; i >= 0; i--) {
        const dp = this.damagePopups[i];
        dp.life -= dt;
        if (dp.life <= 0) {
          dp.el.remove();
          this.damagePopups.splice(i, 1);
          continue;
        }
        dp.wy += dp.vy * dt;
        const proj = Mat4.projectToScreen(dp.wx, dp.wy, dp.wz, this.viewProjMat, cssW, cssH);
        if (proj) {
          dp.el.style.left = `${proj.x}px`;
          dp.el.style.top = `${proj.y}px`;
          dp.el.style.opacity = clamp(dp.life * 2.2, 0, 1);
        } else {
          dp.el.style.opacity = 0;
        }
      }

      this.drawMinimap();
    }

    drawMinimap() {
      const ctx = this.minimapCtx;
      const W = this.minimapCanvas.width;
      const H = this.minimapCanvas.height;
      const cx = W * 0.5;
      const cy = H * 0.5;
      const scale = 3.2; // pixels per meter
      const p = this.player;

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "rgba(6, 12, 22, 0.9)";
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.translate(cx, cy);
      // Rotate map opposite to player yaw so forward is always UP on radar
      ctx.rotate(p.yaw);

      // Obstacles
      ctx.fillStyle = "rgba(71, 85, 105, 0.72)";
      for (const b of this.level.boxes) {
        if (!b.solid || b.minY < -0.1) continue; // skip floor
        const rx = (b.minX - p.x) * scale;
        const rz = (b.minZ - p.z) * scale;
        ctx.fillRect(rx, rz, b.w * scale, b.d * scale);
      }

      // Pickups
      for (const pk of this.level.pickups) {
        if (pk.timer > 0) continue;
        const px = (pk.x - p.x) * scale;
        const pz = (pk.z - p.z) * scale;
        ctx.fillStyle = pk.type === "medkit" ? "#4ade80" : pk.type === "shield" ? "#38bdf8" : "#facc15";
        ctx.beginPath();
        ctx.arc(px, pz, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Enemies
      for (const e of this.enemies) {
        if (e.dead) continue;
        const ex = (e.x - p.x) * scale;
        const ez = (e.z - p.z) * scale;
        ctx.fillStyle = e.typeKey === "dummy" ? "#38bdf8" : "#f43f5e";
        ctx.beginPath();
        ctx.arc(ex, ez, e.typeKey === "heavy" ? 4.8 : 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Player FOV cone & triangle
      ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx - 26, cy - 52);
      ctx.lineTo(cx + 26, cy - 52);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.moveTo(cx, cy - 6);
      ctx.lineTo(cx - 4.5, cy + 5);
      ctx.lineTo(cx + 4.5, cy + 5);
      ctx.closePath();
      ctx.fill();
    }

    render() {
      const p = this.player;
      const w = this.currentWeapon();
      const gl = this.renderer.gl;
      const aspect = this.canvas.width / Math.max(1, this.canvas.height);

      // Camera FOV with ADS & Dash boost
      const targetFov = lerp(this.settings.fov, w.def.adsFov, p.adsAmount) + (p.dashActive > 0 ? 9 : 0);
      Mat4.perspective(degToRad(targetFov), aspect, 0.08, 180, this.projMat);

      const bobY = Math.sin(p.walkBob) * 0.04 * (1 - p.adsAmount * 0.75);
      const shakeX = (Math.random() - 0.5) * p.cameraShake;
      const shakeY = (Math.random() - 0.5) * p.cameraShake;

      const camPos = {
        x: p.x + shakeX,
        y: p.y + p.eyeHeight + bobY + shakeY,
        z: p.z,
      };
      const { forward } = getAimVectors(p.yaw, p.pitch);
      const lookTarget = {
        x: camPos.x + forward.x,
        y: camPos.y + forward.y,
        z: camPos.z + forward.z,
      };
      Mat4.lookAt(camPos, lookTarget, { x: 0, y: 1, z: 0 }, this.viewMat);
      Mat4.multiply(this.projMat, this.viewMat, this.viewProjMat);

      // Active point lights (fade out over life)
      const activeLights = this.pointLights.slice(0, 4).map((pl) => {
        const k = pl.life / pl.maxLife;
        return { x: pl.x, y: pl.y, z: pl.z, r: pl.r * k, g: pl.g * k, b: pl.b * k };
      });

      this.renderer.beginFrame(camPos, this.viewProjMat, activeLights);
      this.renderer.setBlend(false);

      // 1. Level Geometry
      for (const b of this.level.boxes) {
        Mat4.fromTRS(b.x, b.y, b.z, 0, 0, 0, 1, 1, 1, this.matScratch);
        this.renderer.drawMesh(b.mesh, this.matScratch, this.renderer.textures[b.tex], b.color, b.emissive, 18, 1);
      }

      // 2. Pickups
      const timeSec = performance.now() * 0.001;
      for (const pk of this.level.pickups) {
        if (pk.timer > 0) continue;
        const bob = Math.sin(timeSec * 3.2 + pk.x) * 0.12;
        const col = pk.type === "medkit" ? [0.2, 0.95, 0.45] : pk.type === "shield" ? [0.2, 0.8, 1.0] : [1.0, 0.82, 0.2];
        Mat4.fromTRS(pk.x, pk.y + bob, pk.z, 0.4, timeSec * 2.0, 0.3, 0.55, 0.55, 0.55, this.matScratch);
        this.renderer.drawMesh(this.renderer.meshes.unitBox, this.matScratch, this.renderer.textures.white, col, [col[0] * 0.45, col[1] * 0.45, col[2] * 0.45], 40, 1);
      }

      // 3. Enemies
      for (const e of this.enemies) {
        Apex.Entities.renderEnemy(e, this.renderer, this.renderer.meshes, this.matScratch);
      }

      // 4. Grenades
      for (const g of this.grenades) {
        const blink = Math.sin(g.fuse * 24) > 0 ? [1.0, 0.2, 0.2] : [0.1, 0.1, 0.1];
        Mat4.fromTRS(g.x, g.y, g.z, timeSec * 5, timeSec * 6, 0, 0.24, 0.28, 0.24, this.matScratch);
        this.renderer.drawMesh(this.renderer.meshes.sphere, this.matScratch, this.renderer.textures.white, [0.2, 0.25, 0.3], blink, 32, 1);
      }

      // 5. Additive Emissive FX (Sniper laser telegraphs, Projectiles, Tracers, Sparks)
      this.renderer.setBlend(true);

      // Sniper laser telegraphs
      for (const e of this.enemies) {
        if (!e.dead && e.laserCharge > 0) {
          this.drawBeam(e.x, e.y + e.def.headY, e.z, p.x, p.y + p.eyeHeight * 0.82, p.z, 0.025, [1.0, 0.12, 0.25], e.laserCharge * 0.85);
        }
      }

      // Enemy Projectiles
      for (const pr of this.enemyProjectiles) {
        Mat4.fromTRS(pr.x, pr.y, pr.z, 0, 0, 0, 0.22, 0.22, 0.22, this.matScratch);
        this.renderer.drawMesh(this.renderer.meshes.sphere, this.matScratch, this.renderer.textures.white, pr.color, pr.color, 8, 0.95);
      }

      // Bullet Tracers
      for (const tr of this.tracers) {
        const alpha = clamp(tr.life / tr.maxLife, 0, 1);
        this.drawBeam(tr.x1, tr.y1, tr.z1, tr.x2, tr.y2, tr.z2, 0.035, tr.color, alpha * 0.95);
      }

      // Sparks
      for (const pt of this.particles) {
        const alpha = clamp(pt.life / pt.maxLife, 0, 1);
        Mat4.fromTRS(pt.x, pt.y, pt.z, 0, 0, 0, pt.size, pt.size, pt.size, this.matScratch);
        this.renderer.drawMesh(this.renderer.meshes.unitBox, this.matScratch, this.renderer.textures.white, pt.color, pt.color, 4, alpha);
      }

      this.renderer.setBlend(false);

      // 6. 3D Weapon Viewmodel Pass (skip when sniper scope overlay is active)
      if (!(w.def.isScoped && p.adsAmount > 0.72)) {
        Mat4.perspective(degToRad(62), aspect, 0.03, 12, this.vmProjMat);
        this.renderer.beginViewmodelPass(this.vmProjMat, { x: 0, y: 0, z: 0 });

        const hip = w.def.hipPos;
        const ads = w.def.adsPos;
        const bobX = Math.cos(p.walkBob * 0.5) * 0.012 * (1 - p.adsAmount * 0.85);
        const bobV = Math.abs(Math.sin(p.walkBob)) * 0.01 * (1 - p.adsAmount * 0.85);

        let wx = lerp(hip[0], ads[0], p.adsAmount) + bobX;
        let wy = lerp(hip[1], ads[1], p.adsAmount) - bobV - p.switchAnim * 0.24;
        let wz = lerp(hip[2], ads[2], p.adsAmount) + p.recoilKickZ;

        let rx = p.recoilKickPitch;
        let ry = 0;
        let rz = 0;

        if (p.reloading) {
          const prog = 1 - p.reloadTimer / w.def.reloadTime;
          const dip = Math.sin(prog * Math.PI);
          wy -= dip * 0.16;
          rx -= dip * 0.45;
          rz += dip * 0.35;
        } else if (p.inspectTimer > 0) {
          const t = 1 - p.inspectTimer / 1.1;
          ry += Math.sin(t * Math.PI) * 0.85;
          rx += Math.sin(t * Math.PI) * 0.25;
        }

        Mat4.fromTRS(wx, wy, wz, rx, ry, rz, 1, 1, 1, this.matWeapon);
        const parts = this.weaponMeshes[w.def.id];
        for (const part of parts) {
          Mat4.fromTRS(part.pos[0], part.pos[1], part.pos[2], part.rot[0], part.rot[1], part.rot[2], 1, 1, 1, this.matPart);
          Mat4.multiply(this.matWeapon, this.matPart, this.matScratch);
          this.renderer.drawMesh(part.mesh, this.matScratch, this.renderer.textures[part.tex], part.color, part.emissive, 48, 1);
        }
      }
    }

    drawBeam(x1, y1, z1, x2, y2, z2, thickness, color, alpha) {
      const mx = (x1 + x2) * 0.5;
      const my = (y1 + y2) * 0.5;
      const mz = (z1 + z2) * 0.5;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dy, dz);
      if (len < 0.01) return;

      const yaw = Math.atan2(dx, dz);
      const horiz = Math.hypot(dx, dz);
      const pitch = -Math.atan2(dy, horiz);

      Mat4.fromTRS(mx, my, mz, pitch, yaw, 0, thickness, thickness, len, this.matScratch);
      this.renderer.drawMesh(this.renderer.meshes.unitBox, this.matScratch, this.renderer.textures.white, color, color, 4, alpha);
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    Apex.instance = new Game();
  });
})(window);

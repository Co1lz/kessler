/**
 * KESSLER — Playable Zero-G Orbital Heist Vertical Slice (game.js)
 * Full 60fps HTML5 Canvas vertical slice featuring:
 *  - Momentum-based Zero-G RCS movement, High-Tension Grapple Tether, and Mag-Boots
 *  - Shatterable observation viewports causing Explosive Vacuum Decompression
 *    that flushes untethered drones & mercenaries out into burning re-entry plasma
 *  - Real-time Orbital Decay Clock (Micro-G -> Plasma Shear -> Hull Breakup at 75 km)
 *    with shifting deceleration G-forces and station structural tilt
 *  - 3 playable contracts (Aegis-9, Helios Ring, Icarus Bio-Ark) + persistent stash
 */

(() => {
  const TILE = 64;
  const COLS = 28;
  const ROWS = 18;
  const BREAKUP_ALT = 75.0;

  // Tile codes:
  // '.' = 0 (Outer space / burning plasma wake)
  // '_' = 1 (Pressurized station deck)
  // '#' = 2 (Solid titanium bulkhead)
  // 'G' = 3 (Breakable Panoramic Observation Glass)
  // 'P' = Drop Pod spawn marker (deck)
  // 'S' = Player airlock spawn marker (deck)
  // 'C' = Primary Quantum Core Vault (deck)
  // 'V' = Optional High-Value Bonus Vault (deck)
  // 'D' = Sentinel Drone / Hostile spawn
  // 'T' = Automated Laser Turret spawn

  const MAPS = [
    // CONTRACT 0: AEGIS-9 BLACK SITE
    {
      name: 'AEGIS-9 BLACK SITE',
      startAlt: 124.0,
      decayRate: 0.42, // km per second (~116s max window)
      coreValue: 1600000,
      bonusValue: 1100000,
      flushBonus: 250000,
      grid: [
        '............................',
        '............................',
        '..#########GGGG######GGG##..',
        '..#_______#____#_________#..',
        '..#_S_____#__D___D___V___G..',
        '..#_______#____#_________G..',
        '..####_#######_######_####..',
        '.....#_#....#___#...#_#.....',
        '..####_######___#####_####..',
        '..#__________D___________G..',
        '..#___V______________C___G..',
        '..#____D_____________D___#..',
        '..#########_######_#######..',
        '..........#_#....#_#........',
        '........###_######_###......',
        '........#_____P______#......',
        '........##############......',
        '............................'
      ]
    },
    // CONTRACT 1: HELIOS SOVEREIGN RING
    {
      name: 'HELIOS SOVEREIGN RING',
      startAlt: 114.0,
      decayRate: 0.46,
      coreValue: 2600000,
      bonusValue: 1800000,
      flushBonus: 300000,
      grid: [
        '............................',
        '..######GGGG######GGGG####..',
        '..#____#_________#_______#..',
        '..#_S____D____T____D__V__G..',
        '..#____#_________#_______G..',
        '..###_##_#######_##_######..',
        '..#______#.....#_________#..',
        '..G__V___#.....#____D____G..',
        '..G__D___#######____T____G..',
        '..#______#.....#_________#..',
        '..###_##_#.....####_######..',
        '..#____#_#######___#_____#..',
        '..#_P____D______D_____C__G..',
        '..#____#___________#__V__G..',
        '..##########GGG###########..',
        '............................',
        '............................',
        '............................'
      ]
    },
    // CONTRACT 2: ICARUS THERMOSPHERE BIO-ARK
    {
      name: 'ICARUS THERMOSPHERE BIO-ARK',
      startAlt: 104.0,
      decayRate: 0.50,
      coreValue: 4400000,
      bonusValue: 3000000,
      flushBonus: 400000,
      grid: [
        '............................',
        '..#####GGGG#######GGGG####..',
        '..#_S__#_________#_______#..',
        '..#______D____T_____D_V__G..',
        '..####_###_#####_###_#####..',
        '..#______#_#...#_#_______#..',
        '..G__V_D___#...#___D__C__G..',
        '..G______T_#...#_T_______G..',
        '..####_#####...#####_#####..',
        '.....#_#...........#_#......',
        '..####_#############_#####..',
        '..#______D_______D_______G..',
        '..G__V_______T________P__G..',
        '..#__________D___________#..',
        '..######GGGG######GGGG####..',
        '............................',
        '............................',
        '............................'
      ]
    }
  ];

  const overlay = document.getElementById('gameOverlay');
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // HUD DOM refs
  const hudStationName = document.getElementById('hudStationName');
  const hudHpText = document.getElementById('hudHpText');
  const hudHpBar = document.getElementById('hudHpBar');
  const hudMagStatus = document.getElementById('hudMagStatus');
  const hudTetherStatus = document.getElementById('hudTetherStatus');
  const hudAltitude = document.getElementById('hudAltitude');
  const hudPhaseLabel = document.getElementById('hudPhaseLabel');
  const hudDecayBar = document.getElementById('hudDecayBar');
  const hudGVector = document.getElementById('hudGVector');
  const hudLootVal = document.getElementById('hudLootVal');
  const hudVaultsVal = document.getElementById('hudVaultsVal');
  const hudObjective = document.getElementById('hudObjective');
  const hudPrompt = document.getElementById('hudPrompt');
  const hudToast = document.getElementById('hudToast');

  const debriefModal = document.getElementById('gameDebrief');
  const debriefBadge = document.getElementById('debriefBadge');
  const debriefTitle = document.getElementById('debriefTitle');
  const debriefSummary = document.getElementById('debriefSummary');
  const debriefHaul = document.getElementById('debriefHaul');
  const debriefAlt = document.getElementById('debriefAlt');
  const debriefVaults = document.getElementById('debriefVaults');
  const debriefFlushes = document.getElementById('debriefFlushes');
  const debriefNextBtn = document.getElementById('debriefNextBtn');

  let running = false;
  let ended = false;
  let currentContractIdx = 0;
  let lastTime = 0;
  let viewW = window.innerWidth;
  let viewH = window.innerHeight;

  // Input state
  const keys = {};
  const mouse = { x: 0, y: 0, worldX: 0, worldY: 0, down: false };
  const touchInput = { moveX: 0, moveY: 0, firing: false, using: false };

  // World state
  let tiles = [];
  let glassHp = {};
  let breaches = []; // { tx, ty, wx, wy, timer }
  let vaults = [];   // { x, y, isPrimary, value, progress, cracked }
  let pod = { x: 0, y: 0 };
  let enemies = [];
  let bullets = [];
  let particles = [];
  let floatTexts = [];
  let lootDrops = [];

  let altitude = 124.0;
  let startAlt = 124.0;
  let decayRate = 0.42;
  let flushBonusVal = 250000;
  let vacuumFlushes = 0;
  let alarmCooldown = 0;
  let toastTimeout = null;

  const player = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    r: 16,
    angle: 0,
    hp: 100,
    maxHp: 100,
    magBoots: false,
    tether: null, // { x, y, lootRef }
    fireCd: 0,
    credits: 0,
    hasPrimaryCore: false,
    vaultsCracked: 0
  };

  // Ambient background streaks
  const plasmaLines = Array.from({ length: 55 }, () => ({
    x: Math.random() * 2000 - 200,
    y: Math.random() * 1400 - 100,
    len: 50 + Math.random() * 120,
    spd: 8 + Math.random() * 10
  }));

  function resizeGameCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = viewW * dpr;
    canvas.height = viewH * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', () => {
    if (running) resizeGameCanvas();
  });

  function showHudBanner(text) {
    hudToast.textContent = text;
    hudToast.hidden = false;
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => { hudToast.hidden = true; }, 2600);
  }

  function addFloatText(x, y, text, color = '#ffbb44') {
    floatTexts.push({ x, y, text, color, life: 1.35 });
  }

  function spawnParticles(x, y, count, color, speed = 160) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.25 + Math.random() * 0.75) * speed;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.35 + Math.random() * 0.45,
        maxLife: 0.8,
        color,
        size: 2 + Math.random() * 3
      });
    }
  }

  // ---------------- Load Contract Map ----------------
  function loadContract(idx) {
    currentContractIdx = idx % MAPS.length;
    const spec = MAPS[currentContractIdx];

    tiles = [];
    glassHp = {};
    breaches = [];
    vaults = [];
    enemies = [];
    bullets = [];
    particles = [];
    floatTexts = [];
    lootDrops = [];

    altitude = spec.startAlt;
    startAlt = spec.startAlt;
    decayRate = spec.decayRate;
    flushBonusVal = spec.flushBonus;
    vacuumFlushes = 0;
    ended = false;
    debriefModal.hidden = true;

    player.vx = 0;
    player.vy = 0;
    player.hp = 100;
    player.magBoots = false;
    player.tether = null;
    player.fireCd = 0;
    player.credits = 0;
    player.hasPrimaryCore = false;
    player.vaultsCracked = 0;

    for (let r = 0; r < ROWS; r++) {
      const row = [];
      const line = spec.grid[r] || '.'.repeat(COLS);
      for (let c = 0; c < COLS; c++) {
        const ch = line[c] || '.';
        const wx = c * TILE + TILE / 2;
        const wy = r * TILE + TILE / 2;

        if (ch === '.') {
          row.push(0);
        } else if (ch === '#') {
          row.push(2);
        } else if (ch === 'G') {
          row.push(3);
          glassHp[`${c},${r}`] = 3;
        } else {
          row.push(1);
          if (ch === 'S') {
            player.x = wx;
            player.y = wy;
          } else if (ch === 'P') {
            pod = { x: wx, y: wy };
          } else if (ch === 'C') {
            vaults.push({ x: wx, y: wy, isPrimary: true, value: spec.coreValue, progress: 0, cracked: false });
          } else if (ch === 'V') {
            vaults.push({ x: wx, y: wy, isPrimary: false, value: spec.bonusValue, progress: 0, cracked: false });
          } else if (ch === 'D') {
            enemies.push({
              x: wx, y: wy, vx: 0, vy: 0, r: 15,
              hp: 45 + currentContractIdx * 12,
              maxHp: 45 + currentContractIdx * 12,
              type: 'drone',
              fireCd: 0.6 + Math.random() * 1.2,
              patrolAngle: Math.random() * Math.PI * 2
            });
          } else if (ch === 'T') {
            enemies.push({
              x: wx, y: wy, vx: 0, vy: 0, r: 16,
              hp: 75,
              maxHp: 75,
              type: 'turret',
              fireCd: 1.0,
              patrolAngle: 0
            });
          }
        }
      }
      tiles.push(row);
    }

    hudStationName.textContent = spec.name;
    showHudBanner(`DROP INITIATED // ${spec.name}`);
    updateHud();
  }

  function getTile(tx, ty) {
    if (ty < 0 || ty >= ROWS || tx < 0 || tx >= COLS) return 0;
    return tiles[ty][tx];
  }

  function isSolidTile(t) {
    return t === 2 || t === 3;
  }

  function shatterGlass(tx, ty) {
    if (getTile(tx, ty) !== 3) return;
    tiles[ty][tx] = 4; // Breached viewport!
    const wx = tx * TILE + TILE / 2;
    const wy = ty * TILE + TILE / 2;

    // Determine outward normal toward outer space (tile 0)
    let outX = 0, outY = 0;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dx, dy] of dirs) {
      if (getTile(tx + dx, ty + dy) === 0) {
        outX += dx;
        outY += dy;
      }
    }
    const len = Math.hypot(outX, outY) || 1;
    breaches.push({ tx, ty, wx, wy, outX: outX / len, outY: outY / len, burstTimer: 6.5 });

    spawnParticles(wx, wy, 26, '#7ef2ff', 280);
    addFloatText(wx, wy - 16, 'VIEWPORT BREACHED — VACUUM!', '#2be4ff');
    if (window.kesslerAudio) window.kesslerAudio.playDecompression();
  }

  // Circle vs solid tile grid collision resolution
  function resolveWallCollisions(ent, bounce = 0.35) {
    const minTx = Math.floor((ent.x - ent.r - 4) / TILE);
    const maxTx = Math.floor((ent.x + ent.r + 4) / TILE);
    const minTy = Math.floor((ent.y - ent.r - 4) / TILE);
    const maxTy = Math.floor((ent.y + ent.r + 4) / TILE);

    let touchedWall = false;
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (!isSolidTile(getTile(tx, ty))) continue;
        const rx = tx * TILE;
        const ry = ty * TILE;
        const nearestX = Math.max(rx, Math.min(ent.x, rx + TILE));
        const nearestY = Math.max(ry, Math.min(ent.y, ry + TILE));
        const dx = ent.x - nearestX;
        const dy = ent.y - nearestY;
        const distSq = dx * dx + dy * dy;
        if (distSq < ent.r * ent.r) {
          touchedWall = true;
          const dist = Math.sqrt(distSq) || 0.001;
          const overlap = ent.r - dist;
          const nx = dx / dist;
          const ny = dy / dist;
          ent.x += nx * overlap;
          ent.y += ny * overlap;

          const vn = ent.vx * nx + ent.vy * ny;
          if (vn < 0) {
            ent.vx -= (1 + bounce) * vn * nx;
            ent.vy -= (1 + bounce) * vn * ny;
          }
        }
      }
    }
    return touchedWall;
  }

  // Raycast for Grapple Tether
  function fireGrappleTether() {
    if (player.tether) {
      player.tether = null;
      return;
    }

    const dirX = Math.cos(player.angle);
    const dirY = Math.sin(player.angle);
    const maxDist = 420;

    // 1. Check if tether snags a floating loot drop first
    for (const drop of lootDrops) {
      const dx = drop.x - player.x;
      const dy = drop.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist < maxDist) {
        const dot = (dx / dist) * dirX + (dy / dist) * dirY;
        if (dot > 0.88) {
          player.tether = { x: drop.x, y: drop.y, lootRef: drop };
          if (window.kesslerAudio) window.kesslerAudio.playTether();
          return;
        }
      }
    }

    // 2. Step along ray to anchor onto solid bulkhead (#)
    for (let d = 18; d <= maxDist; d += 8) {
      const px = player.x + dirX * d;
      const py = player.y + dirY * d;
      const tx = Math.floor(px / TILE);
      const ty = Math.floor(py / TILE);
      const t = getTile(tx, ty);
      if (t === 2) {
        player.tether = { x: px, y: py, lootRef: null };
        spawnParticles(px, py, 8, '#ffae38', 110);
        if (window.kesslerAudio) window.kesslerAudio.playTether();
        return;
      }
      if (t === 3) {
        // Grapple hook cracks glass on impact!
        const key = `${tx},${ty}`;
        glassHp[key] = (glassHp[key] || 3) - 1;
        spawnParticles(px, py, 8, '#6beeff', 120);
        if (glassHp[key] <= 0) shatterGlass(tx, ty);
        return;
      }
    }
  }

  function firePlayerPulse() {
    if (player.fireCd > 0) return;
    player.fireCd = 0.16;

    const dirX = Math.cos(player.angle);
    const dirY = Math.sin(player.angle);
    bullets.push({
      x: player.x + dirX * 20,
      y: player.y + dirY * 20,
      vx: dirX * 680 + player.vx * 0.25,
      vy: dirY * 680 + player.vy * 0.25,
      fromPlayer: true,
      dmg: 20,
      life: 1.1
    });

    // Subtle zero-G recoil kick unless Mag-Boots locked
    if (!player.magBoots) {
      player.vx -= dirX * 16;
      player.vy -= dirY * 16;
    }
    if (window.kesslerAudio) window.kesslerAudio.playPulseShot(false);
  }

  // ---------------- Main Simulation Step ----------------
  function updateGame(dt) {
    if (ended) return;

    // 1. Orbital Decay & Heat Progression
    altitude = Math.max(BREAKUP_ALT, altitude - decayRate * dt);
    const heatRatio = Math.max(0, Math.min(1, (118 - altitude) / (118 - BREAKUP_ALT)));
    if (window.kesslerAudio) window.kesslerAudio.updateAmbient(heatRatio);

    if (altitude <= 87 && altitude > BREAKUP_ALT) {
      alarmCooldown -= dt;
      if (alarmCooldown <= 0) {
        alarmCooldown = 2.6;
        if (window.kesslerAudio) window.kesslerAudio.playAlarm();
      }
    }

    if (altitude <= BREAKUP_ALT) {
      finishMission(false, 'Atmospheric breakup reached at 75.0 km before drop pod separation.');
      return;
    }

    // Re-entry deceleration G-vector (pulls toward windward hull shear when above 0.25 heat)
    const timeSec = performance.now() * 0.001;
    const gMag = heatRatio > 0.2 ? (heatRatio - 0.2) * 145 : 0;
    const gVecX = Math.cos(timeSec * 0.7) * gMag * 0.55 + gMag * 0.55;
    const gVecY = Math.sin(timeSec * 0.9) * gMag * 0.45;

    // 2. Player Aim & RCS Movement
    if (touchInput.moveX !== 0 || touchInput.moveY !== 0) {
      if (!touchInput.firing) {
        player.angle = Math.atan2(touchInput.moveY, touchInput.moveX);
      }
    } else {
      player.angle = Math.atan2(mouse.worldY - player.y, mouse.worldX - player.x);
    }

    let moveX = touchInput.moveX;
    let moveY = touchInput.moveY;
    if (keys['KeyW'] || keys['ArrowUp']) moveY -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) moveY += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) moveX -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) moveX += 1;

    const moveLen = Math.hypot(moveX, moveY);
    if (moveLen > 0.05) {
      const nx = moveX / moveLen;
      const ny = moveY / moveLen;
      const accel = player.magBoots ? 680 : 440;
      player.vx += nx * accel * dt;
      player.vy += ny * accel * dt;

      // RCS thruster gas particles
      if (Math.random() < 0.55) {
        particles.push({
          x: player.x - nx * 16,
          y: player.y - ny * 16,
          vx: -nx * 120 + (Math.random() - 0.5) * 40,
          vy: -ny * 120 + (Math.random() - 0.5) * 40,
          life: 0.22,
          maxLife: 0.22,
          color: '#b8f3ff',
          size: 2.6
        });
      }
      if (window.kesslerAudio) window.kesslerAudio.playThruster();
    }

    // Tether Reel Physics
    if (player.tether) {
      if (player.tether.lootRef) {
        const drop = player.tether.lootRef;
        const dx = player.x - drop.x;
        const dy = player.y - drop.y;
        const dist = Math.hypot(dx, dy) || 1;
        drop.x += (dx / dist) * 620 * dt;
        drop.y += (dy / dist) * 620 * dt;
        player.tether.x = drop.x;
        player.tether.y = drop.y;
        if (dist < 24 || drop.collected) {
          player.tether = null;
        }
      } else {
        const dx = player.tether.x - player.x;
        const dy = player.tether.y - player.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 28) {
          player.tether = null;
        } else {
          player.vx += (dx / dist) * 920 * dt;
          player.vy += (dy / dist) * 920 * dt;
        }
      }
    }

    // Apply Re-Entry G-Shear & Vacuum Breaches to Player (unless Mag-Boots or Tether anchored)
    const anchored = player.magBoots || (player.tether && !player.tether.lootRef);
    if (!anchored) {
      player.vx += gVecX * dt;
      player.vy += gVecY * dt;

      for (const b of breaches) {
        const dx = b.wx - player.x;
        const dy = b.wy - player.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 260 && dist > 4) {
          const pull = (1 - dist / 260) * (b.burstTimer > 0 ? 310 : 120);
          player.vx += ((dx / dist) * 0.75 + b.outX * 0.45) * pull * dt;
          player.vy += ((dy / dist) * 0.75 + b.outY * 0.45) * pull * dt;
        }
      }
    }

    // Damping & Velocity Cap
    const damp = player.magBoots ? Math.pow(0.03, dt) : Math.pow(0.52, dt);
    player.vx *= damp;
    player.vy *= damp;
    const maxSpd = player.magBoots ? 235 : 370;
    const spd = Math.hypot(player.vx, player.vy);
    if (spd > maxSpd) {
      player.vx = (player.vx / spd) * maxSpd;
      player.vy = (player.vy / spd) * maxSpd;
    }

    player.x += player.vx * dt;
    player.y += player.vy * dt;
    resolveWallCollisions(player, player.magBoots ? 0.05 : 0.35);

    // Outer-space plasma burn check if player drifts completely outside the hull
    const pTile = getTile(Math.floor(player.x / TILE), Math.floor(player.y / TILE));
    if (pTile === 0) {
      player.hp -= (12 + heatRatio * 24) * dt;
      if (Math.random() < 0.35) spawnParticles(player.x, player.y, 2, '#ff771a', 90);
    }

    // Weapon Fire
    player.fireCd = Math.max(0, player.fireCd - dt);
    if (mouse.down || touchInput.firing) {
      if (touchInput.firing && enemies.length > 0) {
        // Smart mobile auto-aim toward closest visible hostile within 420px
        let bestDist = 420;
        for (const e of enemies) {
          const d = Math.hypot(e.x - player.x, e.y - player.y);
          if (d < bestDist) {
            bestDist = d;
            player.angle = Math.atan2(e.y - player.y, e.x - player.x);
          }
        }
      }
      firePlayerPulse();
    }

    // 3. Update Breaches
    for (const b of breaches) {
      if (b.burstTimer > 0) {
        b.burstTimer -= dt;
        if (Math.random() < 0.45) {
          particles.push({
            x: b.wx - b.outX * 26 + (Math.random() - 0.5) * 28,
            y: b.wy - b.outY * 26 + (Math.random() - 0.5) * 28,
            vx: b.outX * 260,
            vy: b.outY * 260,
            life: 0.35,
            maxLife: 0.35,
            color: '#9cf6ff',
            size: 2.2
          });
        }
      }
    }

    // 4. Vault Decryption & Drop Pod Extraction
    let promptMsg = '';
    const holdingUse = Boolean(keys['KeyF'] || keys['KeyQ'] || touchInput.using);

    for (const v of vaults) {
      if (v.cracked) continue;
      const d = Math.hypot(player.x - v.x, player.y - v.y);
      if (d < 54) {
        // Auto-decrypts steadily in proximity, 2.4x faster while holding [F] / USE
        const rate = holdingUse ? 0.85 : 0.36;
        v.progress = Math.min(1, v.progress + rate * dt);
        promptMsg = holdingUse
          ? `TORCHING VAULT LOCK... ${Math.round(v.progress * 100)}%`
          : `DECRYPTING VAULT (${Math.round(v.progress * 100)}%) — HOLD [F] TO OVERDRIVE`;

        if (v.progress >= 1) {
          v.cracked = true;
          player.vaultsCracked++;
          player.credits += v.value;
          if (v.isPrimary) {
            player.hasPrimaryCore = true;
            showHudBanner('PRIMARY CORE SECURED — DROP POD ARMED!');
          } else {
            showHudBanner(`VAULT CRACKED +₡${v.value.toLocaleString('en-US')}`);
          }
          addFloatText(v.x, v.y - 20, `+₡${(v.value / 1e6).toFixed(1)}M`, '#ffbb3b');
          spawnParticles(v.x, v.y, 28, '#ffbb3b', 220);
          if (window.kesslerAudio) window.kesslerAudio.playVaultUnlock();
        }
      }
    }

    // Drop Pod Check
    const podDist = Math.hypot(player.x - pod.x, player.y - pod.y);
    if (podDist < 54) {
      if (player.hasPrimaryCore) {
        promptMsg = 'PRESS [F] OR TAP [USE / POD] TO LAUNCH HEAT-SHIELD DROP POD!';
        if (holdingUse) {
          finishMission(true, `Heat-shield pod detached cleanly at ${altitude.toFixed(1)} km altitude.`);
          return;
        }
      } else {
        promptMsg = 'DROP POD LOCKED — CRACK THE PRIMARY QUANTUM CORE FIRST';
      }
    }

    if (promptMsg) {
      hudPrompt.textContent = promptMsg;
      hudPrompt.hidden = false;
    } else {
      hudPrompt.hidden = true;
    }

    // 5. Update Floating Loot Drops
    for (let i = lootDrops.length - 1; i >= 0; i--) {
      const drop = lootDrops[i];
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      drop.vx *= 0.96;
      drop.vy *= 0.96;
      if (Math.hypot(player.x - drop.x, player.y - drop.y) < 30) {
        drop.collected = true;
        player.credits += drop.value;
        addFloatText(drop.x, drop.y, `+₡${Math.round(drop.value / 1000)}K`, '#26f7a5');
        if (window.kesslerAudio) window.kesslerAudio.playLoot();
        lootDrops.splice(i, 1);
      }
    }

    // 6. Update Enemies (Drones, Mercs & Turrets + Vacuum Flush Deaths!)
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const dx = player.x - e.x;
      const dy = player.y - e.y;
      const dist = Math.hypot(dx, dy);

      if (e.type === 'drone') {
        // Patrol or pursue player
        if (dist < 380) {
          const desired = dist > 155 ? 1 : -0.4;
          e.vx += (dx / dist) * 210 * desired * dt;
          e.vy += (dy / dist) * 210 * desired * dt;
        } else {
          e.patrolAngle += dt * 0.9;
          e.vx += Math.cos(e.patrolAngle) * 80 * dt;
          e.vy += Math.sin(e.patrolAngle) * 80 * dt;
        }

        // Re-entry G-shear & Vacuum Decompression Suction!
        e.vx += gVecX * 0.65 * dt;
        e.vy += gVecY * 0.65 * dt;

        for (const b of breaches) {
          const bx = b.wx - e.x;
          const by = b.wy - e.y;
          const bDist = Math.hypot(bx, by);
          if (bDist < 310 && bDist > 2) {
            const suction = (1 - bDist / 310) * (b.burstTimer > 0 ? 780 : 340);
            e.vx += ((bx / bDist) * 0.72 + b.outX * 0.55) * suction * dt;
            e.vy += ((by / bDist) * 0.72 + b.outY * 0.55) * suction * dt;
          }
        }

        e.vx *= Math.pow(0.32, dt);
        e.vy *= Math.pow(0.32, dt);
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        resolveWallCollisions(e, 0.5);

        // Did enemy get sucked out into atmospheric plasma (tile 0)?
        const et = getTile(Math.floor(e.x / TILE), Math.floor(e.y / TILE));
        if (et === 0) {
          vacuumFlushes++;
          player.credits += flushBonusVal;
          spawnParticles(e.x, e.y, 30, '#ff771a', 260);
          addFloatText(e.x, e.y, `VACUUM FLUSH +₡${Math.round(flushBonusVal / 1000)}K!`, '#2be4ff');
          showHudBanner(`VACUUM FLUSH! +₡${flushBonusVal.toLocaleString('en-US')}`);
          if (window.kesslerAudio) window.kesslerAudio.playLoot();
          enemies.splice(i, 1);
          continue;
        }
      }

      // Enemy Firing Logic (Line-of-sight check)
      e.fireCd -= dt;
      if (dist < 360 && e.fireCd <= 0) {
        e.fireCd = e.type === 'turret' ? 1.05 : 1.45;
        if (hasLineOfSight(e.x, e.y, player.x, player.y)) {
          const ang = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.12;
          bullets.push({
            x: e.x + Math.cos(ang) * 18,
            y: e.y + Math.sin(ang) * 18,
            vx: Math.cos(ang) * 410,
            vy: Math.sin(ang) * 410,
            fromPlayer: false,
            dmg: e.type === 'turret' ? 13 : 10,
            life: 1.3
          });
          if (window.kesslerAudio) window.kesslerAudio.playPulseShot(true);
        }
      }
    }

    // 7. Update Projectiles
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0) {
        bullets.splice(i, 1);
        continue;
      }

      const tx = Math.floor(b.x / TILE);
      const ty = Math.floor(b.y / TILE);
      const tile = getTile(tx, ty);

      if (tile === 2) {
        spawnParticles(b.x, b.y, 5, b.fromPlayer ? '#2be4ff' : '#ff4d6d', 90);
        bullets.splice(i, 1);
        continue;
      }
      if (tile === 3) {
        const key = `${tx},${ty}`;
        glassHp[key] = (glassHp[key] || 3) - 1;
        spawnParticles(b.x, b.y, 9, '#8af4ff', 130);
        if (glassHp[key] <= 0) {
          shatterGlass(tx, ty);
        }
        bullets.splice(i, 1);
        continue;
      }

      if (b.fromPlayer) {
        let hitEnemy = false;
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          if (Math.hypot(b.x - e.x, b.y - e.y) < e.r + 5) {
            e.hp -= b.dmg;
            e.vx += b.vx * 0.14;
            e.vy += b.vy * 0.14;
            spawnParticles(b.x, b.y, 8, '#ff9d2e', 140);
            hitEnemy = true;
            if (e.hp <= 0) {
              spawnParticles(e.x, e.y, 22, '#ff4d2e', 210);
              lootDrops.push({
                x: e.x,
                y: e.y,
                vx: (Math.random() - 0.5) * 50,
                vy: (Math.random() - 0.5) * 50,
                value: 150000
              });
              enemies.splice(j, 1);
              if (window.kesslerAudio) window.kesslerAudio.playHit();
            }
            break;
          }
        }
        if (hitEnemy) {
          bullets.splice(i, 1);
          continue;
        }
      } else {
        if (Math.hypot(b.x - player.x, b.y - player.y) < player.r + 4) {
          player.hp -= b.dmg;
          spawnParticles(b.x, b.y, 10, '#ff2e55', 150);
          if (window.kesslerAudio) window.kesslerAudio.playHit();
          bullets.splice(i, 1);
          if (player.hp <= 0) {
            player.hp = 0;
            finishMission(false, 'EVA rig breached under hostile security fire.');
            return;
          }
        }
      }
    }

    // 8. Update Particles & Float Texts
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const f = floatTexts[i];
      f.y -= 28 * dt;
      f.life -= dt;
      if (f.life <= 0) floatTexts.splice(i, 1);
    }

    updateHud(gMag);
  }

  function hasLineOfSight(x1, y1, x2, y2) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.ceil(dist / 16);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = x1 + (x2 - x1) * t;
      const y = y1 + (y2 - y1) * t;
      if (isSolidTile(getTile(Math.floor(x / TILE), Math.floor(y / TILE)))) {
        return false;
      }
    }
    return true;
  }

  // ---------------- Update Visor DOM HUD ----------------
  function updateHud(gMag = 0) {
    const hpPct = Math.max(0, Math.round(player.hp));
    hudHpText.textContent = `${hpPct}%`;
    hudHpBar.style.width = `${hpPct}%`;
    hudHpBar.style.background = hpPct > 40
      ? 'linear-gradient(90deg, #26f7a5, #58ffd1)'
      : 'linear-gradient(90deg, #ff2e55, #ff7a33)';

    hudMagStatus.textContent = player.magBoots ? 'MAG-BOOTS: LOCKED' : 'MAG-BOOTS: OFF';
    hudMagStatus.classList.toggle('on', player.magBoots);

    hudTetherStatus.textContent = player.tether ? 'TETHER: REELING' : 'TETHER: READY';
    hudTetherStatus.classList.toggle('tether-on', Boolean(player.tether));

    hudAltitude.textContent = `${altitude.toFixed(1)} KM`;
    const pct = Math.max(0, Math.min(100, ((altitude - BREAKUP_ALT) / (startAlt - BREAKUP_ALT)) * 100));
    hudDecayBar.style.width = `${pct}%`;

    hudPhaseLabel.classList.remove('warn', 'crit');
    if (altitude > 106) {
      hudPhaseLabel.textContent = 'MICRO-G';
    } else if (altitude > 88) {
      hudPhaseLabel.textContent = 'PLASMA SHEAR';
      hudPhaseLabel.classList.add('warn');
    } else {
      hudPhaseLabel.textContent = 'HULL BREAKUP';
      hudPhaseLabel.classList.add('crit');
    }

    const gDisplay = (0.02 + (gMag / 90)).toFixed(2);
    hudGVector.textContent = `BREAKUP AT 75.0 KM // DECEL: ${gDisplay} G`;

    hudLootVal.textContent = '₡ ' + Math.round(player.credits).toLocaleString('en-US');
    hudVaultsVal.textContent = `VAULTS: ${player.vaultsCracked} / ${vaults.length}`;

    if (player.hasPrimaryCore) {
      hudObjective.textContent = 'OBJ: LAUNCH HEAT-SHIELD DROP POD!';
      hudObjective.style.color = '#26f7a5';
    } else {
      hudObjective.textContent = 'OBJ: CRACK PRIMARY QUANTUM CORE';
      hudObjective.style.color = '#2be4ff';
    }
  }

  // ---------------- Render Game World ----------------
  function renderGame(now) {
    const heat = Math.max(0, Math.min(1, (118 - altitude) / (118 - BREAKUP_ALT)));

    // Background outer space + Earth upper atmosphere limb glow
    const skyGrad = ctx.createLinearGradient(0, 0, viewW, viewH);
    skyGrad.addColorStop(0, '#03060c');
    skyGrad.addColorStop(0.6, `rgba(${Math.round(14 + heat * 120)}, ${Math.round(20 + heat * 35)}, 36, 1)`);
    skyGrad.addColorStop(1, `rgba(${Math.round(30 + heat * 225)}, ${Math.round(24 + heat * 75)}, 22, 1)`);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, viewW, viewH);

    // Rushing atmospheric re-entry plasma streaks behind station
    ctx.strokeStyle = `rgba(255, 130, 40, ${0.14 + heat * 0.55})`;
    ctx.lineWidth = 2 + heat * 2.5;
    for (const l of plasmaLines) {
      l.x -= l.spd * (0.6 + heat * 2.1);
      l.y += l.spd * (0.25 + heat * 0.9);
      if (l.x < -200 || l.y > viewH + 200) {
        l.x = viewW + Math.random() * 300;
        l.y = -100 + Math.random() * viewH;
      }
      ctx.beginPath();
      ctx.moveTo(l.x, l.y);
      ctx.lineTo(l.x + l.len, l.y - l.len * 0.42);
      ctx.stroke();
    }

    // Camera transform with subtle re-entry tilt & hull shudder
    const camShakeX = heat > 0.5 ? (Math.random() - 0.5) * heat * 7 : 0;
    const camShakeY = heat > 0.5 ? (Math.random() - 0.5) * heat * 7 : 0;
    const camTilt = Math.sin(now * 0.0012) * heat * 0.045;

    ctx.save();
    ctx.translate(viewW / 2 + camShakeX, viewH / 2 + camShakeY);
    ctx.rotate(camTilt);
    ctx.translate(-player.x, -player.y);

    // Update world mouse coordinates
    mouse.worldX = player.x + (mouse.x - viewW / 2);
    mouse.worldY = player.y + (mouse.y - viewH / 2);

    // 1. Render Station Tiles
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = tiles[r][c];
        if (t === 0) continue;
        const x = c * TILE;
        const y = r * TILE;

        if (t === 1 || t === 4) {
          // Pressurized deck plate
          ctx.fillStyle = '#0d1524';
          ctx.fillRect(x, y, TILE, TILE);
          ctx.strokeStyle = 'rgba(43, 228, 255, 0.07)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);

          if (t === 4) {
            // Breached viewport hazard frame
            ctx.fillStyle = 'rgba(255, 90, 26, 0.22)';
            ctx.fillRect(x, y, TILE, TILE);
          }
        } else if (t === 2) {
          // Solid Titanium Bulkhead with 2.5D bevel
          ctx.fillStyle = '#1c293d';
          ctx.fillRect(x, y, TILE, TILE);
          ctx.fillStyle = '#293b56';
          ctx.fillRect(x + 4, y + 4, TILE - 8, TILE - 12);
          ctx.strokeStyle = heat > 0.72 ? 'rgba(255, 118, 42, 0.55)' : '#090e17';
          ctx.lineWidth = 2;
          ctx.strokeRect(x, y, TILE, TILE);
        } else if (t === 3) {
          // Laminated Quartz Observation Viewport Glass (Breakable!)
          const hp = glassHp[`${c},${r}`] || 3;
          ctx.fillStyle = 'rgba(43, 228, 255, 0.24)';
          ctx.fillRect(x, y, TILE, TILE);
          ctx.strokeStyle = '#2be4ff';
          ctx.lineWidth = 3;
          ctx.strokeRect(x + 3, y + 3, TILE - 6, TILE - 6);

          if (hp < 3) {
            // Fracture spiderweb lines
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(x + 10, y + 10);
            ctx.lineTo(x + TILE - 12, y + TILE - 14);
            if (hp === 1) {
              ctx.moveTo(x + TILE - 10, y + 12);
              ctx.lineTo(x + 14, y + TILE - 10);
            }
            ctx.stroke();
          }
        }
      }
    }

    // 2. Render Heat-Shield Drop Pod Bay
    const podArmed = player.hasPrimaryCore;
    ctx.save();
    ctx.translate(pod.x, pod.y);
    ctx.strokeStyle = podArmed ? '#26f7a5' : 'rgba(255, 170, 51, 0.45)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = podArmed ? 'rgba(38, 247, 165, 0.16)' : 'rgba(255, 170, 51, 0.08)';
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fill();

    // Ablative Capsule Icon
    ctx.fillStyle = podArmed ? '#26f7a5' : '#cbd9ec';
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#07101c';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('POD', 0, 4);
    ctx.restore();

    // 3. Render Corporate Vaults
    for (const v of vaults) {
      ctx.save();
      ctx.translate(v.x, v.y);

      const baseCol = v.cracked ? '#3c4f69' : (v.isPrimary ? '#ff6a1a' : '#ffbb3b');
      ctx.strokeStyle = baseCol;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 38, 0, Math.PI * 2);
      ctx.stroke();

      if (!v.cracked && v.progress > 0) {
        ctx.strokeStyle = '#2be4ff';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, 43, -Math.PI / 2, -Math.PI / 2 + v.progress * Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = v.cracked ? '#182233' : baseCol;
      ctx.fillRect(-16, -16, 32, 32);
      ctx.fillStyle = '#060c14';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(v.cracked ? 'OPEN' : (v.isPrimary ? 'CORE' : 'VAULT'), 0, 4);
      ctx.restore();
    }

    // 4. Render Floating Loot Drops
    for (const drop of lootDrops) {
      ctx.fillStyle = '#26f7a5';
      ctx.beginPath();
      ctx.arc(drop.x, drop.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // 5. Render Hostile Drones & Turrets
    for (const e of enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);
      if (e.type === 'turret') {
        ctx.fillStyle = '#2b394f';
        ctx.fillRect(-16, -16, 32, 32);
        const ang = Math.atan2(player.y - e.y, player.x - e.x);
        ctx.rotate(ang);
        ctx.fillStyle = '#ff2e55';
        ctx.fillRect(0, -4, 22, 8);
      } else {
        ctx.fillStyle = '#ff2e55';
        ctx.beginPath();
        ctx.arc(0, 0, e.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffc2ce';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(5, -3, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Mini health bar if damaged
      if (e.hp < e.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(e.x - 16, e.y - 25, 32, 4);
        ctx.fillStyle = '#ff2e55';
        ctx.fillRect(e.x - 16, e.y - 25, 32 * (e.hp / e.maxHp), 4);
      }
    }

    // 6. Render Active Grapple Tether Cable
    if (player.tether) {
      ctx.strokeStyle = '#ffae38';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.lineTo(player.tether.x, player.tether.y);
      ctx.stroke();

      ctx.fillStyle = '#fff3d1';
      ctx.beginPath();
      ctx.arc(player.tether.x, player.tether.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. Render Player EVA Drop-Breaker
    ctx.save();
    ctx.translate(player.x, player.y);

    // Objective Waypoint Compass Chevron around player
    let target = pod;
    if (!player.hasPrimaryCore) {
      const coreVault = vaults.find(v => v.isPrimary && !v.cracked);
      if (coreVault) target = coreVault;
    }
    const objAng = Math.atan2(target.y - player.y, target.x - player.x);
    ctx.save();
    ctx.rotate(objAng);
    ctx.fillStyle = player.hasPrimaryCore ? '#26f7a5' : '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(34, 0);
    ctx.lineTo(26, -6);
    ctx.lineTo(26, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Mag-boots ring indicator
    if (player.magBoots) {
      ctx.strokeStyle = '#2be4ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, player.r + 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.rotate(player.angle);
    // Armored EVA shoulders & helmet
    ctx.fillStyle = '#e7f1ff';
    ctx.beginPath();
    ctx.arc(0, 0, player.r, 0, Math.PI * 2);
    ctx.fill();

    // Cryo-Cyan Visor
    ctx.fillStyle = '#2be4ff';
    ctx.fillRect(3, -8, 11, 16);

    // Pulse Breacher Barrel
    ctx.fillStyle = '#ff7b29';
    ctx.fillRect(10, 4, 14, 5);
    ctx.restore();

    // 8. Render Projectiles, Particles & Floating Popups
    for (const b of bullets) {
      ctx.fillStyle = b.fromPlayer ? '#2be4ff' : '#ff3d60';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.fromPlayer ? 4 : 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (const f of floatTexts) {
      ctx.globalAlpha = Math.min(1, f.life);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // Screen-edge Re-Entry Plasma Heat Vignette when altitude < 95 km
    if (heat > 0.35) {
      const vig = ctx.createRadialGradient(viewW / 2, viewH / 2, viewH * 0.32, viewW / 2, viewH / 2, viewW * 0.75);
      vig.addColorStop(0, 'rgba(255, 80, 20, 0)');
      vig.addColorStop(1, `rgba(255, 68, 16, ${(heat - 0.35) * 0.48})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, viewW, viewH);
    }
  }

  // ---------------- Finish Mission & Debrief ----------------
  function finishMission(success, reasonText) {
    ended = true;
    mouse.down = false;
    touchInput.firing = false;

    if (success) {
      const prev = Number(localStorage.getItem('kessler_career_stash') || 0);
      localStorage.setItem('kessler_career_stash', String(prev + Math.round(player.credits)));
      if (typeof window.refreshCareerStashUI === 'function') window.refreshCareerStashUI();
      if (window.kesslerAudio) window.kesslerAudio.playVaultUnlock();
    } else {
      if (window.kesslerAudio) window.kesslerAudio.playHit();
    }

    debriefBadge.textContent = success ? 'EXTRACTION CONFIRMED' : 'SIGNAL LOST IN RE-ENTRY';
    debriefTitle.textContent = success ? 'DROP POD CLEARED' : 'MIA // BURNED IN ORBIT';
    debriefSummary.textContent = reasonText;
    debriefHaul.textContent = success ? ('₡ ' + Math.round(player.credits).toLocaleString('en-US')) : '₡ 0 (LOST)';
    debriefAlt.textContent = `${altitude.toFixed(1)} KM`;
    debriefVaults.textContent = `${player.vaultsCracked} / ${vaults.length}`;
    debriefFlushes.textContent = String(vacuumFlushes);

    const nextIdx = (currentContractIdx + 1) % MAPS.length;
    debriefNextBtn.textContent = `Deploy: ${MAPS[nextIdx].name} →`;
    debriefModal.hidden = false;
  }

  // ---------------- Game Loop & Lifecycle ----------------
  function gameLoop(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    updateGame(dt);
    renderGame(now);
    requestAnimationFrame(gameLoop);
  }

  window.launchKesslerGame = (stationIdx = 0) => {
    overlay.hidden = false;
    document.body.classList.add('modal-lock');
    if (typeof window.setSitePaused === 'function') window.setSitePaused(true);

    resizeGameCanvas();
    loadContract(stationIdx);

    if (window.kesslerAudio) {
      window.kesslerAudio.init();
      window.kesslerAudio.startAmbient();
    }

    if (!running) {
      running = true;
      lastTime = performance.now();
      requestAnimationFrame(gameLoop);
    }
  };

  function closeKesslerGame() {
    running = false;
    overlay.hidden = true;
    document.body.classList.remove('modal-lock');
    if (typeof window.setSitePaused === 'function') window.setSitePaused(false);
    if (window.kesslerAudio) window.kesslerAudio.stopAmbient();
  }

  // ---------------- Input Listeners ----------------
  window.addEventListener('keydown', e => {
    if (!running) return;
    keys[e.code] = true;

    if (e.code === 'Space') {
      e.preventDefault();
      player.magBoots = !player.magBoots;
      if (window.kesslerAudio) window.kesslerAudio.playMagBoots(player.magBoots);
    } else if (e.code === 'KeyE') {
      e.preventDefault();
      fireGrappleTether();
    } else if (e.code === 'Escape') {
      closeKesslerGame();
    }
  });

  window.addEventListener('keyup', e => {
    keys[e.code] = false;
  });

  canvas.addEventListener('mousemove', e => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });

  canvas.addEventListener('mousedown', e => {
    if (ended) return;
    if (e.button === 0) {
      mouse.down = true;
    } else if (e.button === 2) {
      fireGrappleTether();
    }
  });

  window.addEventListener('mouseup', e => {
    if (e.button === 0) mouse.down = false;
  });

  canvas.addEventListener('contextmenu', e => e.preventDefault());

  // HUD & Debrief Buttons
  document.getElementById('gameExitBtn').addEventListener('click', closeKesslerGame);
  document.getElementById('gameRestartBtn').addEventListener('click', () => loadContract(currentContractIdx));
  document.getElementById('gameMuteBtn').addEventListener('click', () => {
    if (window.kesslerAudio) {
      const m = window.kesslerAudio.toggleMute();
      const label = m ? 'SFX: OFF' : 'SFX: ON';
      document.getElementById('gameMuteBtn').textContent = label;
      const gBtn = document.getElementById('globalMuteBtn');
      if (gBtn) gBtn.textContent = label;
    }
  });

  debriefNextBtn.addEventListener('click', () => loadContract((currentContractIdx + 1) % MAPS.length));
  document.getElementById('debriefRetryBtn').addEventListener('click', () => loadContract(currentContractIdx));
  document.getElementById('debriefExitBtn').addEventListener('click', closeKesslerGame);

  // Mobile Virtual Stick & Touch Buttons
  const moveZone = document.getElementById('touchMoveZone');
  const moveKnob = document.getElementById('touchMoveKnob');

  if (moveZone && moveKnob) {
    const handleStick = (touch) => {
      const rect = moveZone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.38;
      let dx = touch.clientX - cx;
      let dy = touch.clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      moveKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      touchInput.moveX = dx / maxR;
      touchInput.moveY = dy / maxR;
    };

    const resetStick = () => {
      moveKnob.style.transform = 'translate(-50%, -50%)';
      touchInput.moveX = 0;
      touchInput.moveY = 0;
    };

    moveZone.addEventListener('touchstart', e => {
      e.preventDefault();
      handleStick(e.touches[0]);
    }, { passive: false });

    moveZone.addEventListener('touchmove', e => {
      e.preventDefault();
      handleStick(e.touches[0]);
    }, { passive: false });

    moveZone.addEventListener('touchend', resetStick);
    moveZone.addEventListener('touchcancel', resetStick);
  }

  const bindHoldBtn = (id, field) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.addEventListener('touchstart', e => { e.preventDefault(); touchInput[field] = true; }, { passive: false });
    btn.addEventListener('touchend', () => { touchInput[field] = false; });
    btn.addEventListener('touchcancel', () => { touchInput[field] = false; });
    btn.addEventListener('mousedown', () => { touchInput[field] = true; });
    btn.addEventListener('mouseup', () => { touchInput[field] = false; });
  };

  bindHoldBtn('touchFireBtn', 'firing');
  bindHoldBtn('touchUseBtn', 'using');

  const touchTetherBtn = document.getElementById('touchTetherBtn');
  if (touchTetherBtn) {
    touchTetherBtn.addEventListener('click', fireGrappleTether);
  }

  const touchMagBtn = document.getElementById('touchMagBtn');
  if (touchMagBtn) {
    touchMagBtn.addEventListener('click', () => {
      player.magBoots = !player.magBoots;
      if (window.kesslerAudio) window.kesslerAudio.playMagBoots(player.magBoots);
    });
  }
})();

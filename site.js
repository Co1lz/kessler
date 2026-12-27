/**
 * KESSLER — Official AAA Website Interactive Systems
 * 1. Hero 3D Orbital Kessler Cascade & Re-Entry Horizon Canvas
 * 2. Interactive Re-Entry Telemetry & Viewport Decompression Physics Lab
 * 3. Black-Site Dossier Blueprint Renderer & Direct Mission Launcher
 * 4. 3 Real-Time Animated In-Engine Diorama Captures + Lightbox
 * 5. Letterboxed In-Engine Tactical Briefing Cinema Player
 */

(() => {
  const STATIONS = [
    {
      id: 0,
      code: 'AEGIS-9',
      title: 'AEGIS-9 // ORBITAL BLACK SITE',
      shortName: 'Aegis-9',
      lore: 'Abandoned DARPA-corp signal station caught in a steep inclination decay. Features one Primary Quantum Black-Box and two high-yield Prototype Vaults flanking brittle panoramic observation decks.',
      perigee: '124.0 KM',
      payout: '₡ 4,200,000',
      threat: 'SENTINEL DRONES',
      vaults: '1 CORE + 2 BONUS',
      ringCount: 1,
      accent: '#2be4ff'
    },
    {
      id: 1,
      code: 'HELIOS',
      title: 'HELIOS // SOVEREIGN VAULT RING',
      shortName: 'Helios Ring',
      lore: 'Off-world private bullion repository spinning down over the Atlantic terminator. Heavily contested by rival Syndicate Drop-Breakers and automated point-defense turrets.',
      perigee: '114.0 KM',
      payout: '₡ 8,800,000',
      threat: 'SYNDICATE + TURRETS',
      vaults: '1 CORE + 3 BONUS',
      ringCount: 2,
      accent: '#ff9d2e'
    },
    {
      id: 2,
      code: 'ICARUS',
      title: 'ICARUS // THERMOSPHERE BIO-ARK',
      shortName: 'Icarus Ark',
      lore: 'Already skimming the upper thermosphere at 104 km. Structural trusses are buckling under 1.8 G deceleration—crack its sovereign gene-vaults fast before total hull breakup.',
      perigee: '104.0 KM',
      payout: '₡ 14,600,000',
      threat: 'WAR-DRONES + SHEAR',
      vaults: '1 CORE + 3 BONUS',
      ringCount: 3,
      accent: '#ff3a5e'
    }
  ];

  window.KESSLER_STATIONS = STATIONS;

  let selectedStation = 0;
  let gameActive = false;
  window.setSitePaused = (paused) => { gameActive = paused; };

  // Format currency helper
  function formatCredits(n) {
    return '₡ ' + Math.round(n).toLocaleString('en-US');
  }

  function refreshCareerStashUI() {
    const saved = Number(localStorage.getItem('kessler_career_stash') || 0);
    const el = document.getElementById('siteCareerStash');
    if (el) el.textContent = formatCredits(saved);
  }
  window.refreshCareerStashUI = refreshCareerStashUI;
  refreshCareerStashUI();

  // ---------------- Global Audio Mute Sync ----------------
  const globalMuteBtn = document.getElementById('globalMuteBtn');
  const gameMuteBtn = document.getElementById('gameMuteBtn');
  function syncMuteButtons() {
    const label = window.kesslerAudio && window.kesslerAudio.muted ? 'SFX: OFF' : 'SFX: ON';
    if (globalMuteBtn) globalMuteBtn.textContent = label;
    if (gameMuteBtn) gameMuteBtn.textContent = label;
  }
  if (globalMuteBtn) {
    globalMuteBtn.addEventListener('click', () => {
      if (window.kesslerAudio) window.kesslerAudio.toggleMute();
      syncMuteButtons();
    });
  }

  // ---------------- Toast Helper ----------------
  let toastTimer = null;
  function showSiteToast(msg) {
    const el = document.getElementById('toastBanner');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 4200);
  }

  document.querySelectorAll('.wishlist-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const edition = btn.getAttribute('data-edition');
      if (window.kesslerAudio) window.kesslerAudio.playLoot();
      showSiteToast(`${edition} registered to Drop-Breaker queue. Launch the Playable Vertical Slice above to test live orbital drops now!`);
    });
  });

  // ---------------- Launch Game Triggers ----------------
  function triggerGameLaunch(stationIdx = 0) {
    if (typeof window.launchKesslerGame === 'function') {
      window.launchKesslerGame(stationIdx);
    }
  }

  ['navPlayBtn', 'heroPlayBtn', 'footerPlayBtn'].forEach(id => {
    const btn = document.getElementById(id);
    if (btn) btn.addEventListener('click', () => triggerGameLaunch(selectedStation));
  });

  // ---------------- 1. HERO ORBITAL KESSLER CASCADE CANVAS ----------------
  const heroCanvas = document.getElementById('heroCanvas');
  const heroCtx = heroCanvas.getContext('2d');
  let heroW = 0, heroH = 0;
  let mouseX = 0, mouseY = 0;

  const stars = Array.from({ length: 150 }, () => ({
    x: Math.random(),
    y: Math.random() * 0.85,
    r: Math.random() * 1.4 + 0.3,
    a: Math.random() * 0.7 + 0.2
  }));

  const orbitalDebris = Array.from({ length: 115 }, (_, i) => ({
    angle: (i / 115) * Math.PI * 2 + Math.random() * 0.2,
    radius: 0.36 + Math.random() * 0.34,
    speed: 0.00028 + Math.random() * 0.00055,
    size: 1.5 + Math.random() * 4.2,
    tilt: (Math.random() - 0.5) * 0.16,
    burning: Math.random() < 0.26
  }));

  const reentryStreaks = [];

  function resizeHero() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    heroW = heroCanvas.clientWidth || window.innerWidth;
    heroH = heroCanvas.clientHeight || window.innerHeight;
    heroCanvas.width = heroW * dpr;
    heroCanvas.height = heroH * dpr;
    heroCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resizeHero);
  window.addEventListener('mousemove', e => {
    mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
    mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
  });
  resizeHero();

  let debrisCountNum = 4819204;
  let heroPerigee = 123.84;

  function renderHero(now) {
    const cx = heroW * 0.66 + mouseX * 18;
    const cy = heroH * 1.28 + mouseY * 12;
    const earthR = Math.max(heroW, heroH) * 0.82;

    heroCtx.fillStyle = '#04060b';
    heroCtx.fillRect(0, 0, heroW, heroH);

    // Stars
    for (const s of stars) {
      heroCtx.fillStyle = `rgba(210, 230, 255, ${s.a})`;
      heroCtx.beginPath();
      heroCtx.arc(s.x * heroW, s.y * heroH, s.r, 0, Math.PI * 2);
      heroCtx.fill();
    }

    // Atmospheric glow limb (Cryo-Cyan upper ionosphere + Re-Entry Plasma horizon)
    const atmoGrad = heroCtx.createRadialGradient(cx, cy, earthR * 0.94, cx, cy, earthR * 1.13);
    atmoGrad.addColorStop(0, '#071326');
    atmoGrad.addColorStop(0.45, 'rgba(255, 94, 26, 0.55)');
    atmoGrad.addColorStop(0.66, 'rgba(43, 228, 255, 0.28)');
    atmoGrad.addColorStop(1, 'rgba(4, 6, 11, 0)');
    heroCtx.fillStyle = atmoGrad;
    heroCtx.beginPath();
    heroCtx.arc(cx, cy, earthR * 1.13, 0, Math.PI * 2);
    heroCtx.fill();

    // Earth nightside curvature
    const earthGrad = heroCtx.createRadialGradient(cx - earthR * 0.2, cy - earthR * 0.3, earthR * 0.1, cx, cy, earthR);
    earthGrad.addColorStop(0, '#0a1628');
    earthGrad.addColorStop(0.75, '#040811');
    earthGrad.addColorStop(1, '#122642');
    heroCtx.fillStyle = earthGrad;
    heroCtx.beginPath();
    heroCtx.arc(cx, cy, earthR, 0, Math.PI * 2);
    heroCtx.fill();

    // Subtle city-light clusters along Earth nightside
    heroCtx.save();
    heroCtx.beginPath();
    heroCtx.arc(cx, cy, earthR * 0.995, 0, Math.PI * 2);
    heroCtx.clip();
    for (let i = 0; i < 28; i++) {
      const ang = -Math.PI * 0.78 + i * 0.048 + Math.sin(i * 3) * 0.02;
      const dist = earthR * (0.91 - (i % 5) * 0.028);
      const lx = cx + Math.cos(ang) * dist;
      const ly = cy + Math.sin(ang) * dist;
      heroCtx.fillStyle = i % 3 === 0 ? 'rgba(255, 176, 92, 0.35)' : 'rgba(255, 215, 150, 0.18)';
      heroCtx.beginPath();
      heroCtx.arc(lx, ly, 2 + (i % 4), 0, Math.PI * 2);
      heroCtx.fill();
    }
    heroCtx.restore();

    // Fracturing Orbital Megastructure Silhouette in upper-right orbit
    const stX = heroW * 0.70 + Math.sin(now * 0.0004) * 14 - mouseX * 22;
    const stY = heroH * 0.38 + Math.cos(now * 0.00035) * 8 - mouseY * 14;

    // Re-entry plasma wake behind megastructure
    const wakeGrad = heroCtx.createLinearGradient(stX - 240, stY - 120, stX + 90, stY + 55);
    wakeGrad.addColorStop(0, 'rgba(255, 80, 20, 0)');
    wakeGrad.addColorStop(0.6, 'rgba(255, 102, 26, 0.22)');
    wakeGrad.addColorStop(1, 'rgba(255, 195, 90, 0.55)');
    heroCtx.strokeStyle = wakeGrad;
    heroCtx.lineWidth = 34;
    heroCtx.beginPath();
    heroCtx.moveTo(stX - 250, stY - 115);
    heroCtx.lineTo(stX + 25, stY + 12);
    heroCtx.stroke();

    heroCtx.save();
    heroCtx.translate(stX, stY);
    heroCtx.rotate(-0.34 + Math.sin(now * 0.0005) * 0.03);

    // Ring station geometry
    heroCtx.strokeStyle = 'rgba(205, 228, 255, 0.75)';
    heroCtx.lineWidth = 5;
    heroCtx.beginPath();
    heroCtx.ellipse(0, 0, 112, 42, 0, 0.2, Math.PI * 1.65);
    heroCtx.stroke();

    // Broken burning ring segment
    heroCtx.strokeStyle = '#ff852e';
    heroCtx.lineWidth = 4;
    heroCtx.beginPath();
    heroCtx.ellipse(14, 7, 112, 42, 0.08, Math.PI * 1.72, Math.PI * 2.08);
    heroCtx.stroke();

    // Central reactor spine
    heroCtx.strokeStyle = '#2be4ff';
    heroCtx.lineWidth = 3;
    heroCtx.beginPath();
    heroCtx.moveTo(-18, -58);
    heroCtx.lineTo(14, 56);
    heroCtx.stroke();

    // Glowing fracture core
    const coreGlow = heroCtx.createRadialGradient(8, 4, 2, 8, 4, 38);
    coreGlow.addColorStop(0, '#fff4d2');
    coreGlow.addColorStop(0.35, 'rgba(255, 115, 28, 0.85)');
    coreGlow.addColorStop(1, 'rgba(255, 60, 10, 0)');
    heroCtx.fillStyle = coreGlow;
    heroCtx.beginPath();
    heroCtx.arc(8, 4, 38, 0, Math.PI * 2);
    heroCtx.fill();
    heroCtx.restore();

    // Cascading Kessler Debris Belt
    for (const d of orbitalDebris) {
      d.angle += d.speed;
      const rx = heroW * 0.62;
      const ry = heroH * 0.26;
      const px = heroW * 0.58 + Math.cos(d.angle) * rx * d.radius;
      const py = heroH * 0.48 + Math.sin(d.angle) * ry * d.radius + Math.cos(d.angle) * rx * d.tilt;

      if (d.burning) {
        heroCtx.strokeStyle = 'rgba(255, 122, 36, 0.45)';
        heroCtx.lineWidth = 1.5;
        heroCtx.beginPath();
        heroCtx.moveTo(px - 18, py - 7);
        heroCtx.lineTo(px, py);
        heroCtx.stroke();
        heroCtx.fillStyle = '#ffae42';
      } else {
        heroCtx.fillStyle = 'rgba(155, 210, 255, 0.65)';
      }
      heroCtx.fillRect(px, py, d.size, d.size * 0.7);
    }

    // Spawn periodic atmospheric burn-up meteors
    if (Math.random() < 0.07 && reentryStreaks.length < 9) {
      reentryStreaks.push({
        x: Math.random() * heroW * 0.9,
        y: Math.random() * heroH * 0.55,
        vx: 5.5 + Math.random() * 4.5,
        vy: 2.2 + Math.random() * 2.4,
        life: 1
      });
    }
    for (let i = reentryStreaks.length - 1; i >= 0; i--) {
      const s = reentryStreaks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.life -= 0.022;
      if (s.life <= 0) {
        reentryStreaks.splice(i, 1);
        continue;
      }
      const g = heroCtx.createLinearGradient(s.x - s.vx * 11, s.y - s.vy * 11, s.x, s.y);
      g.addColorStop(0, 'rgba(255, 90, 20, 0)');
      g.addColorStop(1, `rgba(255, 195, 110, ${s.life})`);
      heroCtx.strokeStyle = g;
      heroCtx.lineWidth = 2.2;
      heroCtx.beginPath();
      heroCtx.moveTo(s.x - s.vx * 11, s.y - s.vy * 11);
      heroCtx.lineTo(s.x, s.y);
      heroCtx.stroke();
    }
  }

  // Live Hero Telemetry Ticker
  setInterval(() => {
    if (gameActive) return;
    debrisCountNum += Math.floor(Math.random() * 7);
    heroPerigee -= 0.01;
    if (heroPerigee < 118.0) heroPerigee = 123.84;

    const navDebris = document.getElementById('navDebrisCounter');
    const altEl = document.getElementById('heroLiveAlt');
    const tempEl = document.getElementById('heroLiveTemp');
    if (navDebris) navDebris.textContent = debrisCountNum.toLocaleString('en-US');
    if (altEl) altEl.textContent = heroPerigee.toFixed(2) + ' km';
    if (tempEl) {
      const t = Math.round(1420 + (123.84 - heroPerigee) * 145 + Math.random() * 18);
      tempEl.textContent = t.toLocaleString('en-US') + ' °C';
    }
  }, 1100);

  // ---------------- 2. INTERACTIVE RE-ENTRY PHYSICS SANDBOX ----------------
  const labCanvas = document.getElementById('physicsLabCanvas');
  const labCtx = labCanvas.getContext('2d');
  const altSlider = document.getElementById('altitudeSlider');
  const labVentBtn = document.getElementById('labVentBtn');

  let labAlt = 122;
  let labViewportBroken = false;
  let labVentTimer = 0;

  const labProps = Array.from({ length: 14 }, (_, i) => ({
    x: 90 + (i % 7) * 85,
    y: 70 + Math.floor(i / 7) * 90,
    vx: (Math.random() - 0.5) * 0.8,
    vy: (Math.random() - 0.5) * 0.8,
    type: i === 4 || i === 10 ? 'drone' : (i % 3 === 0 ? 'core' : 'crate')
  }));

  function updateLabTelemetry() {
    const heat = Math.max(0, Math.min(1, (130 - labAlt) / 56));
    const gForce = (heat * heat * 2.45 + 0.02).toFixed(2);
    const skinTemp = Math.round(220 + heat * heat * 2650);

    document.getElementById('labAltVal').textContent = labAlt.toFixed(1) + ' KM';
    document.getElementById('labGForceVal').textContent = gForce + ' G';
    document.getElementById('labHullTempVal').textContent = skinTemp.toLocaleString('en-US') + ' °C';

    const badge = document.getElementById('labPhaseBadge');
    if (labAlt > 108) {
      badge.textContent = 'PHASE 1: MICROGRAVITY';
      badge.style.color = '#2be4ff';
    } else if (labAlt > 88) {
      badge.textContent = 'PHASE 2: PLASMA SHEAR';
      badge.style.color = '#ffaa33';
    } else {
      badge.textContent = 'PHASE 3: HULL BREAKUP';
      badge.style.color = '#ff496c';
    }
  }

  if (altSlider) {
    altSlider.addEventListener('input', () => {
      labAlt = Number(altSlider.value);
      updateLabTelemetry();
    });
  }

  document.querySelectorAll('[data-alt-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      labAlt = Number(btn.getAttribute('data-alt-preset'));
      if (altSlider) altSlider.value = String(labAlt);
      updateLabTelemetry();
    });
  });

  if (labVentBtn) {
    labVentBtn.addEventListener('click', () => {
      if (!labViewportBroken) {
        labViewportBroken = true;
        labVentTimer = 180;
        labVentBtn.textContent = '↻ Reseal Viewport';
        if (window.kesslerAudio) window.kesslerAudio.playDecompression();
      } else {
        labViewportBroken = false;
        labVentTimer = 0;
        labVentBtn.textContent = '⚡ Shatter Viewport';
        // Respawn any flushed props
        labProps.forEach((p, idx) => {
          p.x = 90 + (idx % 7) * 75;
          p.y = 75 + Math.floor(idx / 7) * 85;
          p.vx = (Math.random() - 0.5) * 1.2;
          p.vy = (Math.random() - 0.5) * 1.2;
        });
      }
    });
  }

  function renderPhysicsLab(now) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = labCanvas.clientWidth || 800;
    const h = labCanvas.clientHeight || 270;
    if (labCanvas.width !== w * dpr || labCanvas.height !== h * dpr) {
      labCanvas.width = w * dpr;
      labCanvas.height = h * dpr;
    }
    labCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const heat = Math.max(0, Math.min(1, (130 - labAlt) / 56));
    const tilt = heat * 0.14 * Math.sin(now * 0.0022) + heat * 0.11;
    const shake = heat > 0.65 ? (Math.random() - 0.5) * (heat * 5) : 0;

    // Exterior space + atmospheric plasma stream on right side
    labCtx.fillStyle = '#04070e';
    labCtx.fillRect(0, 0, w, h);

    if (heat > 0.08) {
      const pGrad = labCtx.createLinearGradient(w, 0, w * 0.45, 0);
      pGrad.addColorStop(0, `rgba(255, 110, 26, ${0.18 + heat * 0.68})`);
      pGrad.addColorStop(0.5, `rgba(255, 62, 16, ${heat * 0.32})`);
      pGrad.addColorStop(1, 'rgba(255, 60, 10, 0)');
      labCtx.fillStyle = pGrad;
      labCtx.fillRect(0, 0, w, h);
    }

    labCtx.save();
    labCtx.translate(w * 0.44 + shake, h * 0.5 + shake);
    labCtx.rotate(tilt);

    const roomW = Math.min(w * 0.72, 660);
    const roomH = 184;
    const rx = -roomW / 2;
    const ry = -roomH / 2;

    // Station corridor deck
    labCtx.fillStyle = '#0c1422';
    labCtx.fillRect(rx, ry, roomW, roomH);

    // Interior grid lines
    labCtx.strokeStyle = 'rgba(43, 228, 255, 0.09)';
    labCtx.lineWidth = 1;
    for (let gx = rx + 40; gx < rx + roomW; gx += 48) {
      labCtx.beginPath();
      labCtx.moveTo(gx, ry);
      labCtx.lineTo(gx, ry + roomH);
      labCtx.stroke();
    }

    // Thick hull bulkheads (Top, Bottom, Left)
    labCtx.strokeStyle = heat > 0.7 ? '#ff7b3a' : '#4a6282';
    labCtx.lineWidth = 8;
    labCtx.beginPath();
    labCtx.moveTo(rx + roomW, ry);
    labCtx.lineTo(rx, ry);
    labCtx.lineTo(rx, ry + roomH);
    labCtx.lineTo(rx + roomW, ry + roomH);
    labCtx.stroke();

    // Right wall: Reinforced Observation Viewport
    if (!labViewportBroken) {
      labCtx.strokeStyle = '#2be4ff';
      labCtx.lineWidth = 6;
      labCtx.beginPath();
      labCtx.moveTo(rx + roomW, ry + 16);
      labCtx.lineTo(rx + roomW, ry + roomH - 16);
      labCtx.stroke();
    } else {
      // Jagged broken glass stubs + suction wind lines
      labCtx.strokeStyle = '#8ef4ff';
      labCtx.lineWidth = 5;
      labCtx.beginPath();
      labCtx.moveTo(rx + roomW, ry + 8);
      labCtx.lineTo(rx + roomW, ry + 32);
      labCtx.moveTo(rx + roomW, ry + roomH - 32);
      labCtx.lineTo(rx + roomW, ry + roomH - 8);
      labCtx.stroke();

      if (labVentTimer > 0) labVentTimer--;
      labCtx.strokeStyle = 'rgba(200, 245, 255, 0.35)';
      labCtx.lineWidth = 1.5;
      for (let s = 0; s < 6; s++) {
        const sy = ry + 35 + s * 22 + Math.sin(now * 0.02 + s) * 5;
        const sx = rx + 60 + ((now * 0.6 + s * 90) % (roomW - 40));
        labCtx.beginPath();
        labCtx.moveTo(sx, sy);
        labCtx.lineTo(sx + 38, sy);
        labCtx.stroke();
      }
    }

    // Tethered Drop-Breaker silhouette on left bulkhead (immune to suction!)
    const dbX = rx + 76;
    const dbY = ry + roomH * 0.5 + Math.sin(now * 0.004) * 8;
    labCtx.strokeStyle = '#ff9d2e';
    labCtx.lineWidth = 2;
    labCtx.beginPath();
    labCtx.moveTo(rx + 4, ry + 38);
    labCtx.lineTo(dbX, dbY);
    labCtx.stroke();

    labCtx.fillStyle = '#eef6ff';
    labCtx.beginPath();
    labCtx.arc(dbX, dbY, 10, 0, Math.PI * 2);
    labCtx.fill();
    labCtx.fillStyle = '#2be4ff';
    labCtx.fillRect(dbX + 2, dbY - 4, 8, 6);

    // Update & draw floating zero-G props / drones
    const gPullX = Math.sin(tilt) * heat * 0.22;
    const gPullY = heat * heat * 0.36;

    for (const p of labProps) {
      let lx = rx + (p.x / 660) * roomW;
      let ly = ry + (p.y / 184) * roomH;

      p.vx += gPullX;
      p.vy += gPullY;

      if (labViewportBroken && lx < rx + roomW + 180) {
        p.vx += 0.34;
        p.vy += (ry + roomH * 0.5 - ly) * 0.004;
      } else if (!labViewportBroken) {
        // Gentle zero-G drift
        p.vx *= 0.992;
        p.vy *= 0.992;
      }

      p.x += p.vx;
      p.y += p.vy;

      // Collisions with intact walls
      if (p.x < 18) { p.x = 18; p.vx *= -0.7; }
      if (!labViewportBroken && p.x > 642) { p.x = 642; p.vx *= -0.7; }
      if (p.y < 18) { p.y = 18; p.vy *= -0.65; }
      if (p.y > 166) { p.y = 166; p.vy *= -0.65; }

      lx = rx + (p.x / 660) * roomW;
      ly = ry + (p.y / 184) * roomH;

      if (lx > rx + roomW + 220) continue;

      if (p.type === 'drone') {
        labCtx.fillStyle = '#ff2e55';
        labCtx.beginPath();
        labCtx.arc(lx, ly, 9, 0, Math.PI * 2);
        labCtx.fill();
        labCtx.strokeStyle = '#ffd0d9';
        labCtx.lineWidth = 1.5;
        labCtx.stroke();
      } else if (p.type === 'core') {
        labCtx.fillStyle = '#ffae33';
        labCtx.fillRect(lx - 6, ly - 6, 12, 12);
      } else {
        labCtx.fillStyle = '#537399';
        labCtx.fillRect(lx - 7, ly - 5, 14, 10);
      }
    }

    labCtx.restore();
  }
  updateLabTelemetry();

  // ---------------- 3. BLACK-SITE BLUEPRINT DOSSIER ----------------
  const bpCanvas = document.getElementById('blueprintCanvas');
  const bpCtx = bpCanvas.getContext('2d');

  function selectStation(idx) {
    selectedStation = idx;
    const st = STATIONS[idx];
    document.querySelectorAll('.station-tab').forEach((tab, i) => {
      const active = i === idx;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    document.getElementById('stationTitle').textContent = st.title;
    document.getElementById('stationLore').textContent = st.lore;
    document.getElementById('stationPerigee').textContent = st.perigee;
    document.getElementById('stationPayout').textContent = st.payout;
    document.getElementById('stationThreat').textContent = st.threat;
    document.getElementById('stationVaultCount').textContent = st.vaults;

    const deployBtn = document.getElementById('deployStationBtn');
    if (deployBtn) deployBtn.textContent = `Deploy To ${st.shortName} →`;
  }

  document.querySelectorAll('.station-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const idx = Number(tab.getAttribute('data-station'));
      if (window.kesslerAudio) window.kesslerAudio.playMagBoots(true);
      selectStation(idx);
    });
  });

  const deployStationBtn = document.getElementById('deployStationBtn');
  if (deployStationBtn) {
    deployStationBtn.addEventListener('click', () => triggerGameLaunch(selectedStation));
  }

  function renderBlueprint(now) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = bpCanvas.clientWidth || 640;
    const h = bpCanvas.clientHeight || 290;
    if (bpCanvas.width !== w * dpr || bpCanvas.height !== h * dpr) {
      bpCanvas.width = w * dpr;
      bpCanvas.height = h * dpr;
    }
    bpCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const st = STATIONS[selectedStation];
    bpCtx.fillStyle = '#050912';
    bpCtx.fillRect(0, 0, w, h);

    // Blueprint coordinate grid
    bpCtx.strokeStyle = 'rgba(43, 228, 255, 0.07)';
    bpCtx.lineWidth = 1;
    for (let x = 0; x < w; x += 32) {
      bpCtx.beginPath(); bpCtx.moveTo(x, 0); bpCtx.lineTo(x, h); bpCtx.stroke();
    }
    for (let y = 0; y < h; y += 32) {
      bpCtx.beginPath(); bpCtx.moveTo(0, y); bpCtx.lineTo(w, y); bpCtx.stroke();
    }

    const cx = w * 0.5;
    const cy = h * 0.52;

    bpCtx.save();
    bpCtx.translate(cx, cy);
    bpCtx.rotate(Math.sin(now * 0.0005) * 0.05);

    // Schematic modules matching selected station
    bpCtx.strokeStyle = st.accent;
    bpCtx.lineWidth = 2;

    for (let r = 0; r < st.ringCount; r++) {
      const radX = 115 + r * 42;
      const radY = 58 + r * 22;
      bpCtx.setLineDash([12, 6]);
      bpCtx.beginPath();
      bpCtx.ellipse(0, 0, radX, radY, 0, 0, Math.PI * 2);
      bpCtx.stroke();
    }
    bpCtx.setLineDash([]);

    // Architectural sector boxes (Airlock, Promenade, Vault Core, Drop Pod)
    const modules = [
      { x: -165, y: -22, w: 66, h: 44, label: 'AIRLOCK' },
      { x: -72, y: -50, w: 144, h: 100, label: 'OBSERVATION DECK' },
      { x: 98, y: -42, w: 78, h: 38, label: 'PRIMARY VAULT' },
      { x: 98, y: 12, w: 78, h: 38, label: 'DROP POD BAY' }
    ];

    modules.forEach((m, idx) => {
      bpCtx.fillStyle = 'rgba(11, 22, 38, 0.88)';
      bpCtx.fillRect(m.x, m.y, m.w, m.h);
      bpCtx.strokeStyle = idx === 2 ? '#ffaa33' : st.accent;
      bpCtx.strokeRect(m.x, m.y, m.w, m.h);

      bpCtx.fillStyle = '#cbe3ff';
      bpCtx.font = '600 9px "JetBrains Mono", monospace';
      bpCtx.fillText(m.label, m.x + 6, m.y + m.h / 2 + 3);
    });

    // Connecting pressurized tunnels
    bpCtx.strokeStyle = 'rgba(43, 228, 255, 0.55)';
    bpCtx.beginPath();
    bpCtx.moveTo(-99, 0); bpCtx.lineTo(-72, 0);
    bpCtx.moveTo(72, -22); bpCtx.lineTo(98, -22);
    bpCtx.moveTo(72, 28); bpCtx.lineTo(98, 28);
    bpCtx.stroke();

    // Pulsing target marker on Primary Vault
    const pulse = 6 + Math.sin(now * 0.006) * 4;
    bpCtx.strokeStyle = '#ff621a';
    bpCtx.beginPath();
    bpCtx.arc(137, -23, pulse, 0, Math.PI * 2);
    bpCtx.stroke();

    bpCtx.restore();

    // Corner schematic stamp
    bpCtx.fillStyle = st.accent;
    bpCtx.font = '600 11px "JetBrains Mono", monospace';
    bpCtx.fillText(`SCHEMATIC // ${st.code} // RE-ENTRY VECTOR LOCKED`, 14, 22);
  }

  // ---------------- 4. REAL-TIME ENGINE DIORAMAS + LIGHTBOX ----------------
  const DIORAMA_META = [
    {
      title: 'CAM-01 // THERMOSPHERE TETHER DROP',
      desc: 'An EVA Drop-Breaker reels along a 40-meter high-tension tether outside Aegis-9 as upper-thermosphere ionization ignites the windward solar arrays.'
    },
    {
      title: 'CAM-02 // EXPLOSIVE VIEWPORT DECOMPRESSION',
      desc: 'Shattering laminated observation glass vents 101 kPa cabin air in 1.8 seconds—hurling untethered sentinel drones and bullion cases into the plasma wake.'
    },
    {
      title: 'CAM-03 // HEAT-SHIELD POD SEPARATION (76 KM)',
      desc: 'Twin ablative drop pods punch away from Helios Ring milliseconds before aerodynamic torque snaps the central reactor spine.'
    }
  ];

  function drawDioramaScene(ctx, w, h, sceneIdx, now) {
    ctx.fillStyle = '#04070e';
    ctx.fillRect(0, 0, w, h);

    if (sceneIdx === 0) {
      // Scene 0: Exterior EVA Tether Drop above burning Earth limb
      const grad = ctx.createLinearGradient(0, h, w, 0);
      grad.addColorStop(0, '#ff5916');
      grad.addColorStop(0.38, '#172642');
      grad.addColorStop(1, '#04060c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Earth arc
      ctx.fillStyle = '#050b16';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 2.1, h * 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ff9838';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Station hull upper-left
      ctx.fillStyle = '#121c2d';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.52, 0);
      ctx.lineTo(w * 0.34, h * 0.48);
      ctx.lineTo(0, h * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ff7b29';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Tether & swinging Drop-Breaker
      const ax = w * 0.31, ay = h * 0.36;
      const bx = w * 0.64 + Math.sin(now * 0.0025) * 18;
      const by = h * 0.55 + Math.cos(now * 0.002) * 10;

      ctx.strokeStyle = '#ffae38';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();

      // RCS puff
      ctx.fillStyle = 'rgba(200, 245, 255, 0.45)';
      ctx.beginPath();
      ctx.arc(bx + 14, by + 6, 7 + Math.sin(now * 0.02) * 3, 0, Math.PI * 2);
      ctx.fill();

      // Astronaut silhouette + glowing visor
      ctx.fillStyle = '#e7f1ff';
      ctx.beginPath();
      ctx.arc(bx, by, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2be4ff';
      ctx.fillRect(bx - 8, by - 4, 9, 6);
    } else if (sceneIdx === 1) {
      // Scene 1: Interior Vault Corridor Decompressing into Orange Plasma
      const ext = ctx.createLinearGradient(w * 0.6, 0, w, 0);
      ext.addColorStop(0, '#0a1220');
      ext.addColorStop(1, '#ff6a1a');
      ctx.fillStyle = ext;
      ctx.fillRect(0, 0, w, h);

      // Perspective corridor walls
      ctx.fillStyle = '#09101c';
      ctx.fillRect(0, 0, w * 0.74, h * 0.16);
      ctx.fillRect(0, h * 0.84, w * 0.74, h * 0.16);

      // Shattered glass shards & rushing particles
      for (let i = 0; i < 18; i++) {
        const px = ((now * 0.24 + i * 53) % (w * 0.92));
        const py = h * 0.22 + ((i * 37) % (h * 0.56)) + Math.sin(now * 0.008 + i) * 8;
        ctx.fillStyle = i % 3 === 0 ? '#ffbb3b' : '#8ceeff';
        ctx.fillRect(px, py, 8, 4);
      }

      // Flushed red sentinel drone tumbling toward breach
      const dx = w * 0.45 + ((now * 0.12) % (w * 0.45));
      const dy = h * 0.48 + Math.sin(now * 0.01) * 18;
      ctx.fillStyle = '#ff2a52';
      ctx.beginPath();
      ctx.arc(dx, dy, 14, 0, Math.PI * 2);
      ctx.fill();

      // Jagged viewport frame
      ctx.strokeStyle = '#2be4ff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w * 0.74, 0);
      ctx.lineTo(w * 0.74, h * 0.28);
      ctx.moveTo(w * 0.74, h * 0.74);
      ctx.lineTo(w * 0.74, h);
      ctx.stroke();
    } else {
      // Scene 2: Ring Station Breakup & Twin Heat-Shield Escape Pods
      const bg = ctx.createRadialGradient(w * 0.35, h * 0.32, 10, w * 0.35, h * 0.32, w * 0.7);
      bg.addColorStop(0, 'rgba(255, 130, 35, 0.55)');
      bg.addColorStop(0.5, '#0c1526');
      bg.addColorStop(1, '#03060b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Fracturing ring halves
      ctx.strokeStyle = '#d7e7ff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(w * 0.32, h * 0.32, w * 0.22, h * 0.12, -0.3, 0.2, Math.PI * 1.15);
      ctx.stroke();

      ctx.strokeStyle = '#ff8126';
      ctx.beginPath();
      ctx.ellipse(w * 0.38, h * 0.36, w * 0.22, h * 0.12, -0.18, Math.PI * 1.25, Math.PI * 2.05);
      ctx.stroke();

      // Twin escape pods streaking toward bottom-right cloud deck
      [[0.62, 0.62], [0.76, 0.74]].forEach(([pxR, pyR], idx) => {
        const px = w * pxR + Math.sin(now * 0.005 + idx) * 5;
        const py = h * pyR;

        const trail = ctx.createLinearGradient(w * 0.36, h * 0.34, px, py);
        trail.addColorStop(0, 'rgba(255, 90, 20, 0)');
        trail.addColorStop(1, 'rgba(255, 195, 90, 0.85)');
        ctx.strokeStyle = trail;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(w * 0.36, h * 0.34);
        ctx.lineTo(px, py);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }

  const dioramaCanvases = [0, 1, 2].map(i => document.getElementById(`diorama${i}`));
  let activeLightboxIdx = null;
  const lightboxModal = document.getElementById('lightboxModal');
  const lightboxCanvas = document.getElementById('lightboxCanvas');

  document.querySelectorAll('.capture-card').forEach(card => {
    const open = () => {
      activeLightboxIdx = Number(card.getAttribute('data-diorama'));
      const meta = DIORAMA_META[activeLightboxIdx];
      document.getElementById('lightboxTitle').textContent = meta.title;
      document.getElementById('lightboxDesc').textContent = meta.desc;
      lightboxModal.hidden = false;
      document.body.classList.add('modal-lock');
    };
    card.addEventListener('click', open);
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
    });
  });

  document.getElementById('closeLightboxBtn').addEventListener('click', () => {
    lightboxModal.hidden = true;
    activeLightboxIdx = null;
    document.body.classList.remove('modal-lock');
  });

  // ---------------- 5. IN-ENGINE TACTICAL BRIEFING CINEMA ----------------
  const briefingModal = document.getElementById('briefingModal');
  const briefingCanvas = document.getElementById('briefingCanvas');
  const briefingSubtitle = document.getElementById('briefingSubtitle');
  const briefingTimecode = document.getElementById('briefingTimecode');
  let briefingActive = false;
  let briefingStart = 0;

  const BRIEFING_SCRIPT = [
    { t: 0, scene: 0, text: '[2094 // ORBITAL COMMAND]: "Forty-eight hours ago, two defense satellites collided in low Earth orbit."' },
    { t: 6, scene: 0, text: '"The Kessler Cascade followed in minutes. Four million hypervelocity shards severed Earth from space."' },
    { t: 12, scene: 1, text: '"Now, sovereign vaults and black-site stations are losing altitude—dragging trillions toward atmospheric burn-up."' },
    { t: 18, scene: 2, text: '"You are a Drop-Breaker. Board them as they fracture, vent anyone in your way, and punch out before 75 kilometers."' }
  ];

  function openBriefing() {
    briefingModal.hidden = false;
    briefingActive = true;
    briefingStart = performance.now();
    document.body.classList.add('modal-lock');
    if (window.kesslerAudio) window.kesslerAudio.playVaultUnlock();
  }

  function closeBriefing() {
    briefingModal.hidden = true;
    briefingActive = false;
    document.body.classList.remove('modal-lock');
  }

  document.getElementById('heroTrailerBtn').addEventListener('click', openBriefing);
  document.getElementById('closeBriefingBtn').addEventListener('click', closeBriefing);
  document.getElementById('replayBriefingBtn').addEventListener('click', () => {
    briefingStart = performance.now();
  });
  document.getElementById('briefingLaunchGameBtn').addEventListener('click', () => {
    closeBriefing();
    triggerGameLaunch(selectedStation);
  });

  // Escape key closes active site modals
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (!briefingModal.hidden) closeBriefing();
      if (!lightboxModal.hidden) {
        lightboxModal.hidden = true;
        activeLightboxIdx = null;
        document.body.classList.remove('modal-lock');
      }
    }
  });

  // ---------------- MASTER WEBSITE ANIMATION LOOP ----------------
  function animateSite(now) {
    if (!gameActive) {
      renderHero(now);
      renderPhysicsLab(now);
      renderBlueprint(now);

      dioramaCanvases.forEach((c, idx) => {
        if (!c) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = c.clientWidth || 360;
        const h = c.clientHeight || 202;
        if (c.width !== w * dpr || c.height !== h * dpr) {
          c.width = w * dpr;
          c.height = h * dpr;
        }
        const ctx = c.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawDioramaScene(ctx, w, h, idx, now);
      });

      if (activeLightboxIdx !== null && lightboxCanvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = lightboxCanvas.clientWidth || 900;
        const h = lightboxCanvas.clientHeight || 506;
        if (lightboxCanvas.width !== w * dpr || lightboxCanvas.height !== h * dpr) {
          lightboxCanvas.width = w * dpr;
          lightboxCanvas.height = h * dpr;
        }
        const lctx = lightboxCanvas.getContext('2d');
        lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawDioramaScene(lctx, w, h, activeLightboxIdx, now);
      }

      if (briefingActive && briefingCanvas) {
        const elapsed = Math.min(24, (now - briefingStart) / 1000);
        const sec = Math.floor(elapsed);
        briefingTimecode.textContent = `00:${String(sec).padStart(2, '0')} / 00:24`;

        let activeBeat = BRIEFING_SCRIPT[0];
        for (const beat of BRIEFING_SCRIPT) {
          if (elapsed >= beat.t) activeBeat = beat;
        }
        briefingSubtitle.textContent = activeBeat.text;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = briefingCanvas.clientWidth || 900;
        const h = briefingCanvas.clientHeight || 506;
        if (briefingCanvas.width !== w * dpr || briefingCanvas.height !== h * dpr) {
          briefingCanvas.width = w * dpr;
          briefingCanvas.height = h * dpr;
        }
        const bctx = briefingCanvas.getContext('2d');
        bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawDioramaScene(bctx, w, h, activeBeat.scene, now * 1.25);

        // Cinema progress bar along bottom edge
        bctx.fillStyle = '#ff621a';
        bctx.fillRect(0, h - 4, w * (elapsed / 24), 4);
      }
    }
    requestAnimationFrame(animateSite);
  }
  requestAnimationFrame(animateSite);
})();

/* ============================================================
   Page 2: Midnight Bridge Kiss — High-Craft Canvas Scene (Video 2)
   ============================================================ */

(function (global) {
  class MidnightBridge {
    constructor(app) {
      this.app = app;
      this.state = {
        them: 'Simmi',
        you: 'Ani',
        scarf: 'them', // 'them' | 'you'
        date: '2027-01-01',
        tz: 'Asia/Kolkata',
        msg: 'next year, no bridge. just you.',
      };

      this.canvas = document.getElementById('bridgeCanvas');
      this.ctx = this.canvas.getContext('2d');
      this.timerOverlay = document.getElementById('bridgeTimerOverlay');
      this.countdownEl = document.getElementById('bridgeCountdown');
      this.untilLabel = document.getElementById('bridgeUntilLabel');

      this.revealOverlay = document.getElementById('bridgeRevealOverlay');
      this.revealYear = document.getElementById('bridgeRevealYear');
      this.revealGreeting = document.getElementById('bridgeRevealGreeting');
      this.revealMessage = document.getElementById('bridgeRevealMessage');
      this.revealFrom = document.getElementById('bridgeRevealFrom');

      // Animation state
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.rafId = null;
      this.lastFrameTime = 0;
      this.running = false;
      this.zoom = 0; // smooth camera zoom 0 (wide bridge) -> 1 (intimate moon close-up)
      this.kissBlend = 0; // 0 (standing facing) -> 1 (embracing kiss)
      this.fwBurstTimer = 0;

      // Procedural static caches
      this.stars = this.createStars(140);
      this.skyline = this.createSkyline();
      this.fairyLeft = this.createFairyGarland(-0.02, 0.03, 0.34, 0.24, 30, 0.12);
      this.fairyRight = this.createFairyGarland(1.02, 0.03, 0.66, 0.24, 30, 0.12);
      this.moonCanvas = this.createMoonTexture(360);

      // Shared fireworks engine drawn inside bridge canvas layer
      this.fireworks = new global.FireworksEngine(this.canvas, {
        maxParticles: 480,
        palettes: [
          ['#fff7dc', '#ffda80', '#f5b84c'],
          ['#ffdfec', '#ffa0c4', '#e8689f'],
          ['#e2f9ff', '#8be4ff', '#4bc5f2'],
          ['#fff4d6', '#ffd29e', '#f79c6e'],
        ],
        getBurstRegion: (w, h) => {
          const isPortrait = h > w;
          const leftSide = Math.random() < 0.5;
          const x = leftSide
            ? w * (isPortrait ? 0.16 + Math.random() * 0.24 : 0.14 + Math.random() * 0.24)
            : w * (isPortrait ? 0.6 + Math.random() * 0.24 : 0.62 + Math.random() * 0.24);
          const y = h * (isPortrait ? 0.18 + Math.random() * 0.22 : 0.2 + Math.random() * 0.24);
          return { x, y, scale: isPortrait ? 0.72 + Math.random() * 0.24 : 0.92 + Math.random() * 0.35 };
        },
      });

      this.handleResize();
      window.addEventListener('resize', () => this.handleResize());
    }

    createStars(count) {
      const list = [];
      let seed = 42;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      };
      for (let i = 0; i < count; i++) {
        list.push({
          x: rand(),
          y: rand() * 0.68,
          r: 0.55 + rand() * 1.45,
          phase: rand() * Math.PI * 2,
          speed: 0.7 + rand() * 1.8,
          alpha: 0.28 + rand() * 0.62,
        });
      }
      return list;
    }

    createSkyline() {
      const buildings = [];
      let seed = 1337;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      };
      let x = -0.05;
      while (x < 1.05) {
        const w = 0.022 + rand() * 0.044;
        const h = 0.06 + rand() * 0.145;
        const windows = [];
        const cols = Math.max(2, Math.floor(w * 95));
        const rows = Math.max(3, Math.floor(h * 82));
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if (rand() < 0.24) {
              windows.push({
                rx: (c + 0.5) / cols,
                ry: (r + 0.6) / (rows + 0.6),
                warm: rand() < 0.72,
                a: 0.35 + rand() * 0.55,
              });
            }
          }
        }
        buildings.push({ x, w, h, windows, spire: rand() < 0.16 });
        x += w + rand() * 0.006;
      }
      return buildings;
    }

    createFairyGarland(x1, y1, x2, y2, count, droop) {
      const pts = [];
      let seed = Math.round((x1 + x2 + y2) * 999);
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      };
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        const mx = x1 + (x2 - x1) * t;
        const my = y1 + (y2 - y1) * t + Math.sin(t * Math.PI) * droop;
        // Soft natural cluster tightly hugging the curved garland
        const spread = (1 - t * 0.45) * 0.042;
        const ox = (rand() - 0.5) * spread * 1.1;
        const oy = (rand() - 0.5) * spread * 0.9;
        pts.push({
          x: mx + ox,
          y: Math.max(-0.01, my + oy),
          r: 1.4 + rand() * 2.8,
          halo: 8 + rand() * 16,
          phase: rand() * Math.PI * 2,
          speed: 0.8 + rand() * 1.4,
          branch: t,
        });
      }
      return pts;
    }

    createMoonTexture(size) {
      const off = document.createElement('canvas');
      off.width = size;
      off.height = size;
      const c = off.getContext('2d');
      const cx = size / 2;
      const cy = size / 2;
      const r = size * 0.48;

      const base = c.createRadialGradient(cx - r * 0.16, cy - r * 0.18, r * 0.08, cx, cy, r);
      base.addColorStop(0, '#fffef8');
      base.addColorStop(0.55, '#f4efdf');
      base.addColorStop(0.86, '#dfd9c7');
      base.addColorStop(1, '#c5c1b2');

      c.fillStyle = base;
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.fill();

      c.save();
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.clip();

      // Subtle soft lunar maria / craters
      const spots = [
        [-0.24, -0.18, 0.22, 0.09],
        [0.14, -0.26, 0.18, 0.07],
        [0.24, 0.08, 0.25, 0.085],
        [-0.12, 0.22, 0.24, 0.075],
        [-0.36, 0.08, 0.14, 0.06],
        [0.02, -0.02, 0.13, 0.045],
        [0.32, -0.14, 0.11, 0.055],
      ];
      spots.forEach(([sx, sy, sr, alpha]) => {
        const g = c.createRadialGradient(cx + sx * r, cy + sy * r, 2, cx + sx * r, cy + sy * r, sr * r);
        g.addColorStop(0, `rgba(148, 152, 156, ${alpha})`);
        g.addColorStop(1, 'rgba(148, 152, 156, 0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(cx + sx * r, cy + sy * r, sr * r, 0, Math.PI * 2);
        c.fill();
      });
      c.restore();

      return off;
    }

    applyState(partial) {
      Object.assign(this.state, partial);
      this.syncRevealCopy();
    }

    syncRevealCopy() {
      const them = (this.state.them || 'Simmi').trim();
      const you = (this.state.you || 'Ani').trim();
      const msg = (this.state.msg || '').trim();
      const m = /^(\d{4})-/.exec(this.state.date || '');
      const year = m ? m[1] : '2027';

      this.revealYear.textContent = year;
      this.revealGreeting.textContent = `happy new year, ${them}`;
      this.revealMessage.textContent = msg;
      this.revealMessage.style.display = msg ? 'block' : 'none';
      this.revealFrom.textContent = you;
    }

    getTopbarTitle() {
      const them = (this.state.them || 'Simmi').trim();
      const you = (this.state.you || 'Ani').trim();
      return `${you} & ${them} — midnight`;
    }

    resetForPreview() {
      this.fireworks.particles.length = 0;
      this.fwBurstTimer = 0;
      this.zoom = 0.25;
      this.kissBlend = 0;
      this.revealOverlay.classList.remove('is-visible');
      this.timerOverlay.classList.remove('is-hidden');
      this.syncRevealCopy();
    }

    handleResize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.fireworks.width = this.width;
      this.fireworks.height = this.height;
    }

    onPageActivated() {
      this.handleResize();
      this.startLoop();
    }

    onPageDeactivated() {
      this.stopLoop();
    }

    startLoop() {
      if (this.running) return;
      this.running = true;
      this.lastFrameTime = performance.now();
      const frame = (now) => {
        if (!this.running) return;
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
        this.lastFrameTime = now;
        this.render(now / 1000, dt);
        this.rafId = requestAnimationFrame(frame);
      };
      this.rafId = requestAnimationFrame(frame);
    }

    stopLoop() {
      this.running = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    tick(nowMs) {
      const remaining = this.app.getRemainingMs(this.state.date, this.state.tz, nowMs);
      this.countdownEl.textContent = this.app.formatHMS(Math.max(0, remaining));
    }

    // Bridge arch height curve: peak at center (u=0.5)
    deckYAt(u, baseDeckY, archRise) {
      const d = (u - 0.5) * 2; // -1..1
      return baseDeckY - (1 - d * d) * archRise;
    }

    render(timeSec, dt) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;

      const nowMs = this.app.getNowMs(this.state.date, this.state.tz);
      const remaining = this.app.getRemainingMs(this.state.date, this.state.tz, nowMs);
      const isMidnight = remaining <= 0;

      // Update overlay timer text
      this.countdownEl.textContent = this.app.formatHMS(Math.max(0, remaining));
      this.timerOverlay.classList.toggle('is-hidden', isMidnight);
      this.revealOverlay.classList.toggle('is-visible', isMidnight);

      // Compute walking progress: approaches 1 cleanly as countdown nears 0
      // Notice even at 5-7 hours remaining they're visible across the bridge walking closer!
      let walkProgress;
      const maxWindowMs = 12 * 3600 * 1000; // 12 hours span
      if (isMidnight) {
        walkProgress = 1;
      } else if (remaining <= 10000) {
        // Last 10 seconds: final steps right into the moon halo
        walkProgress = 0.89 + (1 - remaining / 10000) * 0.102;
      } else if (remaining <= 600000) {
        // Last 10 minutes
        walkProgress = 0.72 + (1 - remaining / 600000) * 0.17;
      } else {
        const clamped = Math.min(1, remaining / maxWindowMs);
        walkProgress = 0.12 + (1 - clamped) * 0.6;
      }

      // Smooth camera zoom during final 14 seconds (gentle on portrait mobile)
      const isPortrait = h > w;
      const maxZoom = isPortrait ? 0.52 : 0.96;
      const targetZoom = isMidnight
        ? maxZoom
        : remaining < 14000
          ? Math.pow(1 - remaining / 14000, 1.35) * maxZoom
          : 0;
      this.zoom += (targetZoom - this.zoom) * Math.min(1, dt * 2.8);

      // Smooth kiss transition at 00:00:00
      const targetKiss = isMidnight ? 1 : 0;
      this.kissBlend += (targetKiss - this.kissBlend) * Math.min(1, dt * 2.4);

      // Update fireworks when midnight hits
      if (isMidnight) {
        this.fwBurstTimer += dt;
        if (this.fwBurstTimer >= 0.9) {
          this.fwBurstTimer = 0;
          this.fireworks.spawnRandomBurst();
          if (Math.random() < 0.5) this.fireworks.spawnRandomBurst();
        }
        // Kick off initial pair immediately
        if (this.fireworks.particles.length < 15) {
          const fwScale = isPortrait ? 0.78 : 1.05;
          this.fireworks.spawnBurst(w * 0.25, h * (isPortrait ? 0.3 : 0.34), fwScale);
          this.fireworks.spawnBurst(w * 0.76, h * (isPortrait ? 0.28 : 0.31), fwScale);
        }
      }
      this.fireworks.step(dt);

      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // 1. Deep midnight teal-blue sky gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
      skyGrad.addColorStop(0, '#04101a');
      skyGrad.addColorStop(0.38, '#0b2533');
      skyGrad.addColorStop(0.68, '#133746');
      skyGrad.addColorStop(1, '#071a24');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // 2. Twinkling stars
      this.stars.forEach((s) => {
        const tw = 0.55 + 0.45 * Math.sin(timeSec * s.speed + s.phase);
        ctx.fillStyle = `rgba(255, 248, 228, ${s.alpha * tw})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Compute camera transform centered on the moon & bridge center
      const scale = 1 + this.zoom * (isPortrait ? 0.62 : 0.88);
      const focusX = w * 0.5;
      const focusY = h * (isPortrait ? 0.51 : 0.5);
      const targetScreenY = h * (0.5 - this.zoom * (isPortrait ? 0.03 : 0.045));

      ctx.save();
      ctx.translate(focusX, targetScreenY);
      ctx.scale(scale, scale);
      ctx.translate(-focusX, -focusY);

      const bridgeCenterY = h * (isPortrait ? 0.605 : 0.61);
      const archRise = isPortrait ? Math.min(h * 0.052, w * 0.1) : h * 0.068;
      const moonR = isPortrait ? Math.min(w * 0.25, h * 0.135) : Math.min(w, h) * 0.142;
      const moonX = w * 0.5;
      const moonY = h * (isPortrait ? 0.445 : 0.455);

      // 3. Soft moon atmospheric glow
      const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.35, moonX, moonY, moonR * 3.1);
      halo.addColorStop(0, 'rgba(248, 242, 220, 0.42)');
      halo.addColorStop(0.28, 'rgba(182, 212, 220, 0.18)');
      halo.addColorStop(0.62, 'rgba(65, 118, 134, 0.08)');
      halo.addColorStop(1, 'rgba(10, 32, 46, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(moonX, moonY, moonR * 3.1, 0, Math.PI * 2);
      ctx.fill();

      // 4. Misty city skyline silhouettes along the horizon behind the bridge
      this.drawSkyline(ctx, w, h, bridgeCenterY + h * 0.03);

      // 5. Full luminous textured moon
      ctx.save();
      ctx.shadowColor = 'rgba(255, 246, 220, 0.55)';
      ctx.shadowBlur = 46;
      ctx.drawImage(this.moonCanvas, moonX - moonR, moonY - moonR, moonR * 2, moonR * 2);
      ctx.restore();

      // 6. Fireworks behind bridge & beside moon (unzoomed screen space feel)
      if (this.fireworks.particles.length > 0) {
        ctx.save();
        ctx.translate(focusX, focusY);
        ctx.scale(1 / scale, 1 / scale);
        ctx.translate(-focusX, -targetScreenY);
        this.fireworks.draw(ctx, timeSec);
        ctx.restore();
      }

      // 7. Shimmering dark water & moon reflection beneath the bridge
      this.drawWater(ctx, w, h, bridgeCenterY + archRise * 0.3, moonX, timeSec);

      // 8. Vintage bridge lamp posts (behind silhouettes)
      this.drawLampPosts(ctx, w, bridgeCenterY, archRise, timeSec);

      // 9. Bridge railing & warm golden fairy string lights
      this.drawBridgeRailing(ctx, w, bridgeCenterY, archRise, timeSec);

      // 10. Two walking / kissing silhouette figures + flowing red scarf
      this.drawCouple(ctx, w, h, bridgeCenterY, archRise, walkProgress, timeSec);

      // 11. Graceful arched stone bridge body & illuminated arch undersides
      this.drawStoneBridge(ctx, w, h, bridgeCenterY, archRise);

      ctx.restore();

      // 12. Foreground corner golden fairy light garlands (always framing viewport)
      this.drawFairyGarland(ctx, this.fairyLeft, w, h, timeSec, false);
      this.drawFairyGarland(ctx, this.fairyRight, w, h, timeSec, true);

      // Subtle dark vignette at bottom to anchor reveal text cleanly
      const bottomShade = ctx.createLinearGradient(0, h * 0.72, 0, h);
      bottomShade.addColorStop(0, 'rgba(3, 12, 18, 0)');
      bottomShade.addColorStop(1, isMidnight ? 'rgba(3, 11, 16, 0.78)' : 'rgba(3, 11, 16, 0.35)');
      ctx.fillStyle = bottomShade;
      ctx.fillRect(0, h * 0.72, w, h * 0.28);
    }

    drawSkyline(ctx, w, h, baseY) {
      ctx.save();
      this.skyline.forEach((b) => {
        const bx = b.x * w;
        const bw = b.w * w;
        const bh = b.h * h;
        const by = baseY - bh;

        ctx.fillStyle = 'rgba(7, 22, 32, 0.86)';
        ctx.fillRect(bx, by, bw, bh + h * 0.15);

        if (b.spire) {
          ctx.beginPath();
          ctx.moveTo(bx + bw * 0.35, by);
          ctx.lineTo(bx + bw * 0.5, by - h * 0.032);
          ctx.lineTo(bx + bw * 0.65, by);
          ctx.closePath();
          ctx.fill();
        }

        // Tiny glowing windows
        b.windows.forEach((win) => {
          ctx.fillStyle = win.warm
            ? `rgba(255, 222, 152, ${win.a * 0.65})`
            : `rgba(176, 222, 238, ${win.a * 0.52})`;
          ctx.fillRect(bx + win.rx * bw - 1.2, by + win.ry * bh - 1.5, 2.4, 3);
        });
      });

      // Soft horizon mist
      const mist = ctx.createLinearGradient(0, baseY - h * 0.06, 0, baseY + h * 0.06);
      mist.addColorStop(0, 'rgba(30, 68, 82, 0)');
      mist.addColorStop(0.55, 'rgba(36, 78, 92, 0.32)');
      mist.addColorStop(1, 'rgba(10, 28, 38, 0.2)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, baseY - h * 0.06, w, h * 0.12);
      ctx.restore();
    }

    drawWater(ctx, w, h, topY, moonX, timeSec) {
      const waterGrad = ctx.createLinearGradient(0, topY, 0, h);
      waterGrad.addColorStop(0, '#184458');
      waterGrad.addColorStop(0.32, '#113447');
      waterGrad.addColorStop(0.7, '#0a2332');
      waterGrad.addColorStop(1, '#04121b');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, topY, w, h - topY);

      // Wide atmospheric moonlight glow reflecting on water under center arch
      ctx.save();
      const archWaterGlow = ctx.createRadialGradient(moonX, h * 0.78, 12, moonX, h * 0.8, w * 0.24);
      archWaterGlow.addColorStop(0, 'rgba(210, 232, 238, 0.34)');
      archWaterGlow.addColorStop(0.45, 'rgba(110, 168, 188, 0.16)');
      archWaterGlow.addColorStop(1, 'rgba(14, 42, 58, 0)');
      ctx.fillStyle = archWaterGlow;
      ctx.fillRect(0, topY, w, h - topY);

      // Soft shimmering moonlight puddle reflection in center water
      const poolY = h * 0.875;
      const poolGrad = ctx.createRadialGradient(moonX, poolY, 6, moonX, poolY, w * 0.14);
      poolGrad.addColorStop(0, 'rgba(244, 246, 238, 0.5)');
      poolGrad.addColorStop(0.45, 'rgba(148, 192, 206, 0.24)');
      poolGrad.addColorStop(1, 'rgba(10, 30, 42, 0)');
      ctx.fillStyle = poolGrad;
      ctx.beginPath();
      ctx.ellipse(moonX, poolY, w * 0.14, h * 0.048, 0, 0, Math.PI * 2);
      ctx.fill();

      // Gentle horizontal shimmer ripples across the full river span
      ctx.fillStyle = 'rgba(232, 242, 244, 0.18)';
      for (let i = 0; i < 18; i++) {
        const ry = topY + (i / 18) * (h - topY);
        const shimmerW = (24 + (i % 4) * 18) + Math.sin(timeSec * 1.4 + i) * 12;
        const rx = moonX + Math.sin(timeSec * 0.9 + i * 1.7) * 20;
        ctx.fillRect(rx - shimmerW * 0.5, ry, shimmerW, 1.6);
      }
      ctx.restore();
    }

    drawLampPosts(ctx, w, baseDeckY, archRise, timeSec) {
      const positions = w < 600 ? [0.16, 0.34, 0.66, 0.84] : [0.09, 0.25, 0.39, 0.61, 0.75, 0.91];
      const postH = Math.min(82, this.height * 0.115, w < 600 ? 64 : 82);

      positions.forEach((u, idx) => {
        const x = u * w;
        const y = this.deckYAt(u, baseDeckY, archRise);
        const flicker = 0.94 + 0.06 * Math.sin(timeSec * 3.1 + idx * 2.2);

        // Pole
        ctx.strokeStyle = '#071118';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(x, y + 4);
        ctx.lineTo(x, y - postH);
        ctx.stroke();

        // Ornate lantern head
        ctx.fillStyle = '#0b1822';
        ctx.fillRect(x - 5.5, y - postH - 9, 11, 10);

        // Warm glowing bulb + halo
        const bulbY = y - postH - 4;
        const glow = ctx.createRadialGradient(x, bulbY, 1, x, bulbY, 34 * flicker);
        glow.addColorStop(0, 'rgba(255, 244, 206, 0.95)');
        glow.addColorStop(0.28, 'rgba(255, 205, 118, 0.45)');
        glow.addColorStop(1, 'rgba(255, 190, 95, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, bulbY, 34 * flicker, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fff9e6';
        ctx.beginPath();
        ctx.arc(x, bulbY, 3.3, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    drawBridgeRailing(ctx, w, baseDeckY, archRise, timeSec) {
      const railH = Math.min(26, this.height * 0.036);
      const steps = 64;

      // Top handrail
      ctx.strokeStyle = '#091620';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = u * w;
        const y = this.deckYAt(u, baseDeckY, archRise) - railH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Balusters
      ctx.strokeStyle = 'rgba(10, 22, 30, 0.85)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i <= 52; i++) {
        const u = i / 52;
        const x = u * w;
        const y = this.deckYAt(u, baseDeckY, archRise);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y - railH);
        ctx.stroke();
      }

      // Warm draped string lights along the railing
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 210, 145, 0.32)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = u * w;
        const sag = Math.abs(Math.sin(u * Math.PI * 6)) * 8;
        const y = this.deckYAt(u, baseDeckY, archRise) - railH + 2 + sag;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      for (let i = 0; i <= 48; i++) {
        const u = i / 48;
        const x = u * w;
        const sag = Math.abs(Math.sin(u * Math.PI * 6)) * 8;
        const y = this.deckYAt(u, baseDeckY, archRise) - railH + 2 + sag;
        const pulse = 0.72 + 0.28 * Math.sin(timeSec * 2.2 + i * 0.9);
        ctx.fillStyle = `rgba(255, 216, 134, ${0.28 * pulse})`;
        ctx.beginPath();
        ctx.arc(x, y, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 244, 208, ${0.88 * pulse})`;
        ctx.beginPath();
        ctx.arc(x, y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawStoneBridge(ctx, w, h, baseDeckY, archRise) {
      const steps = 64;
      const deckThickness = h * 0.042;
      const bridgeBottom = h * 0.875;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = u * w;
        const y = this.deckYAt(u, baseDeckY, archRise);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();

      // Cut out three graceful illuminated stone arches to reveal skyline & water glow
      const arches = [
        { cx: w * 0.2, rx: w * 0.125, ry: h * 0.135, base: bridgeBottom },
        { cx: w * 0.5, rx: w * 0.145, ry: h * 0.155, base: bridgeBottom },
        { cx: w * 0.8, rx: w * 0.125, ry: h * 0.135, base: bridgeBottom },
      ];
      arches.forEach((a) => {
        ctx.moveTo(a.cx + a.rx, a.base);
        ctx.ellipse(a.cx, a.base, a.rx, a.ry, 0, 0, Math.PI, true);
        ctx.lineTo(a.cx + a.rx, a.base);
      });

      const bridgeGrad = ctx.createLinearGradient(0, baseDeckY - archRise, 0, h);
      bridgeGrad.addColorStop(0, '#091924');
      bridgeGrad.addColorStop(0.18, '#102a38');
      bridgeGrad.addColorStop(0.6, '#071722');
      bridgeGrad.addColorStop(1, '#040d14');
      ctx.fillStyle = bridgeGrad;
      ctx.fill('evenodd');

      // Subtle stone deck cornice trim under their feet
      ctx.strokeStyle = 'rgba(220, 226, 224, 0.34)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = u * w;
        const y = this.deckYAt(u, baseDeckY, archRise) + 2;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Warm subtle stone rim highlight along inner arch curves (stays subtle at close-up zoom)
      const rimAlpha = Math.max(0.08, 0.28 * (1 - this.zoom * 0.65));
      ctx.strokeStyle = `rgba(148, 192, 206, ${rimAlpha})`;
      ctx.lineWidth = 2.4;
      arches.forEach((a) => {
        ctx.beginPath();
        ctx.ellipse(a.cx, a.base, a.rx, a.ry, 0, Math.PI, 0, false);
        ctx.stroke();
      });

      // Keep small unused variable tidy
      void deckThickness;
      ctx.restore();
    }

    drawCouple(ctx, w, h, baseDeckY, archRise, walkProgress, timeSec) {
      const isNarrow = w < 600;
      const figH = isNarrow ? Math.min(106, h * 0.142, w * 0.24) : Math.min(112, h * 0.152);
      // Resolution-independent spacing in pixels so they ALWAYS kiss lip-to-lip on any screen width
      const startLeftPx = w * (isNarrow ? 0.18 : 0.24);
      const startRightPx = w * (isNarrow ? 0.82 : 0.76);
      const endHalfGapPx = (figH * 0.36) * (1 - this.kissBlend) + (figH * 0.105) * this.kissBlend;

      const lx = startLeftPx + (w * 0.5 - endHalfGapPx - startLeftPx) * walkProgress;
      const rx = startRightPx - (startRightPx - (w * 0.5 + endHalfGapPx)) * walkProgress;
      const ly = this.deckYAt(lx / w, baseDeckY, archRise) + 2;
      const ry = this.deckYAt(rx / w, baseDeckY, archRise) + 2;

      const stride = this.kissBlend < 0.5 && walkProgress < 0.995
        ? Math.sin(timeSec * 3.2) * (1 - this.kissBlend * 2) * 0.4
        : 0;

      const scarfOnThem = this.state.scarf !== 'you';

      // Left figure ("You" — Ani, tailored coat)
      this.drawManSilhouette(ctx, lx, ly, figH, stride, this.kissBlend, !scarfOnThem, timeSec);

      // Right figure ("Them" — Simmi, graceful dress/coat)
      this.drawWomanSilhouette(ctx, rx, ry, figH * 0.93, -stride, this.kissBlend, scarfOnThem, timeSec);

      // Floating subtle name labels when apart (fade smoothly before meeting)
      const labelAlpha = Math.max(0, Math.min(1, (1 - walkProgress - 0.12) * 3.2));
      if (labelAlpha > 0.02) {
        ctx.save();
        ctx.font = `italic 500 ${Math.round(Math.max(15, figH * 0.2))}px "Cormorant Garamond", Georgia, serif`;
        ctx.fillStyle = `rgba(250, 244, 232, ${labelAlpha * 0.92})`;
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
        ctx.shadowBlur = 10;
        ctx.fillText((this.state.you || 'Ani').trim(), lx, ly - figH - 18);
        ctx.fillText((this.state.them || 'Simmi').trim(), rx, ry - figH * 0.93 - 18);
        ctx.restore();
      }
    }

    drawRedScarf(ctx, neckX, neckY, dir, scale, timeSec) {
      // Soft S-curve flowing crimson silk scarf tapering gracefully in the breeze
      ctx.save();
      const len = scale * 0.48;
      const w1 = Math.sin(timeSec * 3.4) * scale * 0.036;
      const w2 = Math.sin(timeSec * 4.2 + 1.35) * scale * 0.055;
      const w3 = Math.sin(timeSec * 3.0 + 2.4) * scale * 0.042;

      // Neck wrap collar
      ctx.fillStyle = '#cc3224';
      ctx.beginPath();
      ctx.ellipse(neckX, neckY, scale * 0.068, scale * 0.032, 0, 0, Math.PI * 2);
      ctx.fill();

      // Main billowing tapered ribbon
      ctx.beginPath();
      ctx.moveTo(neckX, neckY - scale * 0.018);
      ctx.bezierCurveTo(
        neckX + dir * len * 0.34, neckY - scale * 0.03 + w1,
        neckX + dir * len * 0.68, neckY + scale * 0.075 + w2,
        neckX + dir * len, neckY + scale * 0.025 + w3
      );
      ctx.lineTo(neckX + dir * len * 0.95, neckY + scale * 0.062 + w3);
      ctx.bezierCurveTo(
        neckX + dir * len * 0.64, neckY + scale * 0.125 + w2,
        neckX + dir * len * 0.3, neckY + scale * 0.028 + w1,
        neckX, neckY + scale * 0.024
      );
      ctx.closePath();

      const grad = ctx.createLinearGradient(neckX, neckY, neckX + dir * len, neckY);
      grad.addColorStop(0, '#b9261b');
      grad.addColorStop(0.55, '#e24634');
      grad.addColorStop(1, '#c73123');
      ctx.fillStyle = grad;
      ctx.shadowColor = 'rgba(220, 58, 42, 0.32)';
      ctx.shadowBlur = 7;
      ctx.fill();
      ctx.restore();
    }

    drawManSilhouette(ctx, x, y, h, stride, kiss, hasScarf, timeSec) {
      ctx.save();
      ctx.translate(x, y);
      const lean = kiss * 0.135;
      ctx.fillStyle = '#07131c';
      ctx.strokeStyle = '#07131c';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Legs
      ctx.lineWidth = h * 0.062;
      ctx.beginPath();
      ctx.moveTo(-h * 0.026, -h * 0.38);
      ctx.lineTo(-h * 0.036 - stride * h * 0.11, -h * 0.01);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(h * 0.03, -h * 0.38);
      ctx.lineTo(h * 0.04 + stride * h * 0.11, -h * 0.01);
      ctx.stroke();

      // Tailored coat torso (rounded shoulders, slight waist taper, seamlessly joined neck & head)
      ctx.save();
      ctx.translate(0, -h * 0.34);
      ctx.rotate(lean);

      ctx.beginPath();
      ctx.moveTo(-h * 0.062, -h * 0.455); // back shoulder curve
      ctx.quadraticCurveTo(0, -h * 0.485, h * 0.075, -h * 0.445); // front shoulder
      ctx.quadraticCurveTo(h * 0.095, -h * 0.3, h * 0.088, -h * 0.18); // chest / waist
      ctx.lineTo(h * 0.11, -h * 0.02); // front coat hem
      ctx.lineTo(-h * 0.112, h * 0.015); // flared back hem
      ctx.quadraticCurveTo(-h * 0.095, -h * 0.18, -h * 0.09, -h * 0.32); // back contour
      ctx.quadraticCurveTo(-h * 0.095, -h * 0.43, -h * 0.062, -h * 0.455);
      ctx.closePath();
      ctx.fill();

      // Embracing arm during kiss
      if (kiss > 0.08) {
        ctx.lineWidth = h * 0.05;
        ctx.beginPath();
        ctx.moveTo(h * 0.055, -h * 0.39);
        ctx.lineTo(h * (0.12 + kiss * 0.15), -h * (0.29 + kiss * 0.03));
        ctx.stroke();
      }

      // Solid overlapping neck & sculpted head profile (zero gap!)
      ctx.fillRect(-h * 0.03, -h * 0.525, h * 0.064, h * 0.11);
      ctx.beginPath();
      ctx.ellipse(h * 0.016, -h * 0.562, h * 0.068, h * 0.08, lean * 0.55, 0, Math.PI * 2);
      ctx.fill();

      if (hasScarf) {
        this.drawRedScarf(ctx, -h * 0.02, -h * 0.46, -1, h, timeSec);
      }
      ctx.restore();
      ctx.restore();
    }

    drawWomanSilhouette(ctx, x, y, h, stride, kiss, hasScarf, timeSec) {
      ctx.save();
      ctx.translate(x, y);
      const lean = -kiss * 0.135;
      ctx.fillStyle = '#07131c';
      ctx.strokeStyle = '#07131c';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Legs (romantic slight back-heel lift during kiss like Video 2)
      ctx.lineWidth = h * 0.05;
      ctx.beginPath();
      ctx.moveTo(-h * 0.022, -h * 0.34);
      ctx.lineTo(-h * 0.03 - stride * h * 0.1, -h * 0.01);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(h * 0.022, -h * 0.34);
      if (kiss > 0.25) {
        const lift = kiss;
        ctx.lineTo(h * (0.04 + lift * 0.06), -h * (0.14 + lift * 0.04));
        ctx.lineTo(h * (0.06 + lift * 0.13), -h * (0.01 + lift * 0.1));
      } else {
        ctx.lineTo(h * 0.03 + stride * h * 0.1, -h * 0.01);
      }
      ctx.stroke();

      // Fitted A-line coat / dress
      ctx.save();
      ctx.translate(0, -h * 0.32);
      ctx.rotate(lean);

      ctx.beginPath();
      ctx.moveTo(-h * 0.068, -h * 0.44);
      ctx.quadraticCurveTo(0, -h * 0.47, h * 0.072, -h * 0.435);
      ctx.lineTo(h * 0.066, -h * 0.255);
      ctx.quadraticCurveTo(h * 0.14, -h * 0.08, h * 0.148, h * 0.03);
      ctx.lineTo(-h * 0.14, h * 0.03);
      ctx.quadraticCurveTo(-h * 0.115, -h * 0.12, -h * 0.062, -h * 0.255);
      ctx.closePath();
      ctx.fill();

      // Embracing arm reaching up to his shoulder during kiss
      if (kiss > 0.08) {
        ctx.lineWidth = h * 0.042;
        ctx.beginPath();
        ctx.moveTo(-h * 0.04, -h * 0.38);
        ctx.lineTo(-h * (0.13 + kiss * 0.13), -h * (0.45 + kiss * 0.09));
        ctx.stroke();
      }

      // Overlapping neck, head & flowing hair silhouette (zero gap!)
      ctx.fillRect(-h * 0.024, -h * 0.52, h * 0.05, h * 0.11);
      ctx.beginPath();
      ctx.ellipse(-h * 0.016, -h * 0.562, h * 0.06, h * 0.075, lean * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(h * 0.01, -h * 0.62);
      ctx.quadraticCurveTo(h * 0.1, -h * 0.58, h * 0.115, -h * 0.44);
      ctx.quadraticCurveTo(h * 0.038, -h * 0.47, h * 0.008, -h * 0.52);
      ctx.closePath();
      ctx.fill();

      if (hasScarf) {
        this.drawRedScarf(ctx, h * 0.016, -h * 0.458, 1, h, timeSec);
      }

      ctx.restore();
      ctx.restore();
    }

    drawFairyGarland(ctx, points, w, h, timeSec) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      points.forEach((p) => {
        const px = p.x * w;
        const py = p.y * h;
        const tw = 0.74 + 0.26 * Math.sin(timeSec * p.speed + p.phase);
        const halo = ctx.createRadialGradient(px, py, 0.5, px, py, p.halo * tw);
        halo.addColorStop(0, 'rgba(255, 240, 198, 0.65)');
        halo.addColorStop(0.28, 'rgba(255, 200, 108, 0.3)');
        halo.addColorStop(1, 'rgba(255, 180, 80, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(px, py, p.halo * tw, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(255, 248, 224, ${0.9 * tw})`;
        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }
  }

  global.MidnightBridge = MidnightBridge;
})(window);

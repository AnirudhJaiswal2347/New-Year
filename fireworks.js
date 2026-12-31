/* ============================================================
   Shared Fireworks Particle Engine (Canvas)
   Used by both Midnight Letter (2027) and Midnight Bridge (Kiss)
   ============================================================ */

(function (global) {
  class FireworksEngine {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.particles = [];
      this.running = false;
      this.rafId = null;
      this.lastTime = 0;
      this.burstTimer = 0;
      this.burstInterval = options.burstInterval || 0.78;
      this.palettes = options.palettes || [
        ['#fff6dc', '#ffd878', '#f5b84c'],
        ['#ffdfe9', '#ff9ab8', '#f46e98'],
        ['#e6fbff', '#9be7ff', '#5fc8f5'],
        ['#fff9ee', '#ffe29c', '#ffc970'],
      ];
      this.getBurstRegion = options.getBurstRegion || null;
      this.maxParticles = options.maxParticles || 520;
    }

    resize(width, height, dpr = 1) {
      this.width = width;
      this.height = height;
      this.dpr = dpr;
      if (this.canvas.width !== Math.round(width * dpr) || this.canvas.height !== Math.round(height * dpr)) {
        this.canvas.width = Math.round(width * dpr);
        this.canvas.height = Math.round(height * dpr);
      }
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    spawnBurst(cx, cy, radiusScale = 1) {
      const palette = this.palettes[Math.floor(Math.random() * this.palettes.length)];
      const count = Math.floor(38 + Math.random() * 28);
      const baseSpeed = (78 + Math.random() * 72) * radiusScale;
      const isRing = Math.random() < 0.28;

      for (let i = 0; i < count; i++) {
        if (this.particles.length >= this.maxParticles) break;
        const angle = isRing
          ? (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.08
          : Math.random() * Math.PI * 2;
        const speed = isRing
          ? baseSpeed * (0.85 + Math.random() * 0.22)
          : baseSpeed * (0.28 + Math.pow(Math.random(), 0.7) * 0.85);
        const life = 1.05 + Math.random() * 0.85;
        const color = palette[Math.floor(Math.random() * palette.length)];

        this.particles.push({
          x: cx,
          y: cy,
          px: cx,
          py: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life,
          maxLife: life,
          size: 1.4 + Math.random() * 1.9,
          color,
          twinkle: Math.random() * Math.PI * 2,
          gravity: 34 + Math.random() * 18,
          drag: 0.965,
        });
      }

      // Soft inner core flash particles
      for (let i = 0; i < 8; i++) {
        if (this.particles.length >= this.maxParticles) break;
        const angle = Math.random() * Math.PI * 2;
        const speed = (15 + Math.random() * 35) * radiusScale;
        this.particles.push({
          x: cx,
          y: cy,
          px: cx,
          py: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
          size: 2.2,
          color: '#fffef5',
          twinkle: 0,
          gravity: 10,
          drag: 0.94,
        });
      }
    }

    spawnRandomBurst() {
      const w = this.width || this.canvas.clientWidth || window.innerWidth;
      const h = this.height || this.canvas.clientHeight || window.innerHeight;
      if (this.getBurstRegion) {
        const pt = this.getBurstRegion(w, h);
        this.spawnBurst(pt.x, pt.y, pt.scale || 1);
      } else {
        const x = w * (0.14 + Math.random() * 0.72);
        const y = h * (0.16 + Math.random() * 0.42);
        this.spawnBurst(x, y, 0.95 + Math.random() * 0.35);
      }
    }

    step(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.px = p.x;
        p.py = p.y;
        const dragFactor = Math.pow(p.drag, dt * 60);
        p.vx *= dragFactor;
        p.vy *= dragFactor;
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
        }
      }
    }

    draw(ctx, timeSec = 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const ratio = Math.max(0, p.life / p.maxLife);
        const flicker = 0.78 + 0.22 * Math.sin(timeSec * 22 + p.twinkle);
        const alpha = Math.pow(ratio, 1.35) * flicker;

        // Luminous spark tail
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = alpha * 0.65;
        ctx.lineWidth = Math.max(0.8, p.size * 0.85 * ratio);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.px, p.py);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();

        // Spark head glow
        ctx.fillStyle = p.color;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.6, p.size * ratio), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    clear() {
      this.particles.length = 0;
      if (this.width && this.height) {
        this.ctx.clearRect(0, 0, this.width, this.height);
      }
    }

    startStandalone() {
      if (this.running) return;
      this.running = true;
      this.lastTime = performance.now();
      this.burstTimer = 0;
      this.spawnRandomBurst();
      this.spawnRandomBurst();

      const tick = (now) => {
        if (!this.running) return;
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
        this.lastTime = now;
        this.burstTimer += dt;
        if (this.burstTimer >= this.burstInterval) {
          this.burstTimer = 0;
          this.spawnRandomBurst();
          if (Math.random() < 0.35) this.spawnRandomBurst();
        }
        this.step(dt);
        this.ctx.clearRect(0, 0, this.width, this.height);
        this.draw(this.ctx, now / 1000);
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    stopStandalone() {
      this.running = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.clear();
    }
  }

  global.FireworksEngine = FireworksEngine;
})(window);

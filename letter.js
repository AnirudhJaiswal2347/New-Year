/* ============================================================
   Page 1: Midnight Letter Controller (Video 1)
   ============================================================ */

(function (global) {
  const TEASE_MESSAGES = [
    'nice try',
    'too slow',
    'not yet',
    'almost there',
    'patience...',
    'wait for midnight',
    'no peeking',
    'shh, soon',
    'hold on',
    'almost midnight',
  ];

  const STORAGE_KEY = 'midnight2027_letter_tries_v1';

  class MidnightLetter {
    constructor(app) {
      this.app = app;
      this.state = {
        to: 'Simmi',
        from: 'Ani',
        body: "you're my first text of 2027. i planned it that way.",
        date: '2027-01-01',
        tz: 'Asia/Kolkata',
      };
      this.mode = 'sealed'; // 'compose' | 'sealed' | 'cracking' | 'celebrate' | 'open'
      this.tryCount = this.loadTries();
      this.teaseIndex = 0;
      this.lastFinalDigit = null;
      this.teaseTimeout = null;
      this.justSealedTimeout = null;
      this.sequenceTimeouts = [];
      this.isJustSealed = false;
      this.hasTriggeredMidnight = false;

      // DOM elements
      this.sealedView = document.getElementById('letterSealedView');
      this.celebrateView = document.getElementById('letterCelebrateView');
      this.openView = document.getElementById('letterOpenView');

      this.envelopeBtn = document.getElementById('envelopeButton');
      this.sealedInfo = document.querySelector('.sealed-info');
      this.sealedRecipient = document.getElementById('sealedRecipient');
      this.countdownEl = document.getElementById('letterCountdown');
      this.sealTeaseEl = document.getElementById('sealTeaseMsg');
      this.bigDigitEl = document.getElementById('letterBigDigit');
      this.hourHand = document.getElementById('sealHourHand');
      this.minuteHand = document.getElementById('sealMinuteHand');

      this.celebrateYearEl = document.getElementById('letterCelebrateYear');
      this.openGreeting = document.getElementById('openGreeting');
      this.openBody = document.getElementById('openBody');
      this.openSignature = document.getElementById('openSignature');
      this.openPs = document.getElementById('openPs');

      // Shared fireworks engine
      this.fwCanvas = document.getElementById('letterFireworks');
      this.fireworks = new global.FireworksEngine(this.fwCanvas, {
        burstInterval: 0.72,
        palettes: [
          ['#fff9e6', '#ffd982', '#f0b649'],
          ['#e8fbff', '#a8ebff', '#62ccf5'],
          ['#ffe5ee', '#ffb3cb', '#f77ca2'],
          ['#fffaf0', '#ffe3a1', '#ffd07d'],
        ],
      });

      this.bindEvents();
      this.handleResize();
      window.addEventListener('resize', () => this.handleResize());
    }

    loadTries() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const val = parseInt(raw, 10);
        return Number.isFinite(val) && val >= 0 ? val : 0;
      } catch {
        return 0;
      }
    }

    saveTries() {
      try {
        localStorage.setItem(STORAGE_KEY, String(this.tryCount));
      } catch {
        // ignore storage errors
      }
    }

    clearSequenceTimeouts() {
      this.sequenceTimeouts.forEach((id) => clearTimeout(id));
      this.sequenceTimeouts = [];
    }

    handleResize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.fireworks.resize(window.innerWidth, window.innerHeight, dpr);
    }

    applyState(partial) {
      Object.assign(this.state, partial);
      this.syncCopy();
    }

    syncCopy() {
      const recipient = (this.state.to || 'Simmi').trim();
      const sender = (this.state.from || '').trim();
      const body = (this.state.body || '').trim();
      const year = this.getTargetYear();

      this.sealedRecipient.textContent = recipient;
      this.celebrateYearEl.textContent = year;
      this.openGreeting.textContent = `${recipient},`;
      this.openBody.textContent = body;
      this.openSignature.textContent = sender;
      this.openSignature.style.display = sender ? 'block' : 'none';

      if (this.tryCount === 0) {
        this.openPs.textContent = 'p.s. you actually waited until midnight';
      } else if (this.tryCount === 1) {
        this.openPs.textContent = 'p.s. you tried to open this 1 time before midnight';
      } else {
        this.openPs.textContent = `p.s. you tried to open this ${this.tryCount} times before midnight`;
      }
    }

    getTargetYear() {
      const m = /^(\d{4})-/.exec(this.state.date || '');
      return m ? m[1] : '2027';
    }

    getTopbarTitle() {
      const recipient = (this.state.to || 'Simmi').trim();
      return `a letter for ${recipient}`;
    }

    setMode(newMode) {
      this.mode = newMode;
      this.sealedView.classList.toggle('is-visible', newMode === 'sealed' || newMode === 'cracking');
      this.celebrateView.classList.toggle('is-visible', newMode === 'celebrate');
      this.openView.classList.toggle('is-visible', newMode === 'open');
      this.envelopeBtn.classList.toggle('is-cracking', newMode === 'cracking');

      if (newMode === 'celebrate' || newMode === 'open' || newMode === 'cracking') {
        if (this.app.activePage === 'letter') {
          this.fireworks.startStandalone();
        }
      } else {
        this.fireworks.stopStandalone();
      }

      if (newMode !== 'sealed') {
        this.clearBigDigit();
      }

      this.sealedView.setAttribute('aria-hidden', newMode === 'sealed' || newMode === 'cracking' ? 'false' : 'true');
      this.celebrateView.setAttribute('aria-hidden', newMode === 'celebrate' ? 'false' : 'true');
      this.openView.setAttribute('aria-hidden', newMode === 'open' ? 'false' : 'true');

      this.app.updateTopbar();
    }

    clearBigDigit() {
      this.lastFinalDigit = null;
      this.sealedInfo.classList.remove('is-final-three');
      this.bigDigitEl.classList.remove('is-pulse');
      this.bigDigitEl.textContent = '';
      this.bigDigitEl.setAttribute('aria-hidden', 'true');
    }

    resetForPreview() {
      this.clearSequenceTimeouts();
      this.hasTriggeredMidnight = false;
      this.isJustSealed = false;
      this.sealedInfo.classList.remove('is-just-sealed');
      this.clearBigDigit();
      this.envelopeBtn.classList.remove('is-cracking');
      this.sealTeaseEl.classList.remove('is-showing');
      this.syncCopy();
      this.setMode('sealed');
    }

    bindEvents() {
      this.envelopeBtn.addEventListener('click', () => {
        if (this.mode !== 'sealed') return;
        const remaining = this.app.getRemainingMs(this.state.date, this.state.tz);
        if (remaining <= 0) {
          this.triggerMidnightSequence();
          return;
        }

        // Playful shake + increment tryCount + rotating handwritten tease
        this.tryCount += 1;
        this.saveTries();
        this.syncCopy();

        this.envelopeBtn.classList.remove('is-shaking');
        void this.envelopeBtn.offsetWidth;
        this.envelopeBtn.classList.add('is-shaking');

        const msg = TEASE_MESSAGES[this.teaseIndex % TEASE_MESSAGES.length];
        this.teaseIndex += 1;
        this.sealTeaseEl.textContent = msg;
        this.sealTeaseEl.classList.add('is-showing');
        clearTimeout(this.teaseTimeout);
        this.teaseTimeout = setTimeout(() => {
          this.sealTeaseEl.classList.remove('is-showing');
        }, 2100);
      });
    }

    updateSealClock(nowMs) {
      // Display real/preview clock time on the miniature wax seal clock face
      const d = this.app.getZonedParts(nowMs, this.state.tz);
      const minuteAngle = (d.minute + d.second / 60) * 6;
      const hourAngle = ((d.hour % 12) + d.minute / 60) * 30;
      this.minuteHand.setAttribute('transform', `rotate(${minuteAngle.toFixed(1)})`);
      this.hourHand.setAttribute('transform', `rotate(${hourAngle.toFixed(1)})`);
    }

    triggerMidnightSequence() {
      if (this.hasTriggeredMidnight) return;
      this.hasTriggeredMidnight = true;
      this.clearSequenceTimeouts();
      this.syncCopy();

      // Step 1: Crack the wax seal with starburst sparks
      this.setMode('cracking');
      const rect = this.envelopeBtn.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.52;
      this.fireworks.spawnBurst(cx, cy, 0.72);
      this.fireworks.spawnBurst(cx - 110, cy - 85, 0.6);
      this.fireworks.spawnBurst(cx + 165, cy - 45, 0.65);

      // Step 2: Big golden "2027" + full-screen fireworks
      this.sequenceTimeouts.push(
        setTimeout(() => {
          this.setMode('celebrate');
          this.fireworks.spawnRandomBurst();
          this.fireworks.spawnRandomBurst();
        }, 950)
      );

      // Step 3: Reveal the torn-edge opened parchment letter
      this.sequenceTimeouts.push(
        setTimeout(() => {
          this.setMode('open');
        }, 3800)
      );
    }

    onPageActivated() {
      this.handleResize();
      if (this.mode === 'celebrate' || this.mode === 'open' || this.mode === 'cracking') {
        this.fireworks.startStandalone();
      }
      this.tick(this.app.getNowMs(this.state.date, this.state.tz));
    }

    onPageDeactivated() {
      this.fireworks.stopStandalone();
    }

    tick(nowMs) {
      this.updateSealClock(nowMs);
      const remaining = this.app.getRemainingMs(this.state.date, this.state.tz, nowMs);

      if (remaining > 0) {
        this.countdownEl.textContent = this.app.formatHMS(remaining);

        // If user returns to live clock while open/celebrate, revert to sealed
        if (this.hasTriggeredMidnight && remaining > 1500) {
          this.clearSequenceTimeouts();
          this.hasTriggeredMidnight = false;
          this.lastFinalDigit = null;
          this.setMode('sealed');
        }

        // Last 3 seconds: dramatic giant golden 3 -> 2 -> 1
        if (this.mode === 'sealed' && !this.isJustSealed && remaining <= 3000) {
          const digit = Math.max(1, Math.ceil(remaining / 1000));
          this.sealedInfo.classList.add('is-final-three');
          this.bigDigitEl.setAttribute('aria-hidden', 'false');
          if (this.lastFinalDigit !== digit) {
            this.lastFinalDigit = digit;
            this.bigDigitEl.textContent = String(digit);
            this.bigDigitEl.classList.remove('is-pulse');
            void this.bigDigitEl.offsetWidth;
            this.bigDigitEl.classList.add('is-pulse');
          }
        } else {
          this.clearBigDigit();
        }
      } else {
        this.countdownEl.textContent = '00:00:00';
        this.clearBigDigit();
        if (this.mode === 'sealed') {
          this.triggerMidnightSequence();
        }
      }
    }
  }

  global.MidnightLetter = MidnightLetter;
})(window);

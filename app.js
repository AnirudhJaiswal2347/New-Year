/* ============================================================
   Midnight 2027 — Main Application Controller
   Connects both experiences, timezone countdown math,
   shareable URL serialization, and live/preview clock mode.
   ============================================================ */

(function () {
  const TIMEZONE_OPTIONS = [
    { value: 'Asia/Kolkata', label: 'India' },
    { value: 'local', label: 'Local time' },
    { value: 'Europe/London', label: 'UK (London)' },
    { value: 'America/New_York', label: 'US East (New York)' },
    { value: 'America/Los_Angeles', label: 'US West (Los Angeles)' },
    { value: 'Europe/Paris', label: 'Europe (Paris)' },
    { value: 'Asia/Dubai', label: 'Dubai' },
    { value: 'Asia/Singapore', label: 'Singapore' },
    { value: 'Asia/Tokyo', label: 'Japan (Tokyo)' },
    { value: 'Australia/Sydney', label: 'Australia (Sydney)' },
  ];

  class MidnightApp {
    constructor() {
      this.activePage = 'letter';
      this.previewOffsetMs = null; // when non-null, simulates running clock starting 10s before midnight
      this.previewAnchorRealMs = 0;
      this.previewTargetMs = 0;
      this.toastTimer = null;

      this.topbarTitle = document.getElementById('topbarTitle');
      this.topbarClock = document.getElementById('topbarClock');
      this.pageLetter = document.getElementById('page-letter');
      this.pageBridge = document.getElementById('page-bridge');
      this.switchBtns = Array.from(document.querySelectorAll('.switcher-btn'));

      this.btnCopyLink = document.getElementById('btnCopyLink');
      this.btnPreview10s = document.getElementById('btnPreview10s');
      this.previewBtnLabel = document.getElementById('previewBtnLabel');
      this.btnLive = document.getElementById('btnLive');
      this.toastEl = document.getElementById('toast');

      this.letter = new window.MidnightLetter(this);
      this.bridge = new window.MidnightBridge(this);

      this.loadStateFromUrl();
      this.bindControls();
      this.switchPage(this.activePage, { silentUrl: true });
      this.startClockLoop();
    }

    // Resolve actual IANA timezone string
    resolveTz(tz) {
      if (!tz || tz === 'local') {
        try {
          return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
        } catch {
          return 'Asia/Kolkata';
        }
      }
      return tz;
    }

    // Extract wall-clock date/time parts for a UTC timestamp in any timezone
    getZonedParts(utcMs, tz) {
      const zone = this.resolveTz(tz);
      try {
        const fmt = new Intl.DateTimeFormat('en-GB', {
          timeZone: zone,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        });
        const map = {};
        fmt.formatToParts(new Date(utcMs)).forEach((p) => {
          map[p.type] = p.value;
        });
        const hour = map.hour === '24' ? 0 : parseInt(map.hour, 10);
        return {
          year: parseInt(map.year, 10),
          month: parseInt(map.month, 10),
          day: parseInt(map.day, 10),
          hour,
          minute: parseInt(map.minute, 10),
          second: parseInt(map.second, 10),
        };
      } catch {
        const d = new Date(utcMs);
        return {
          year: d.getFullYear(),
          month: d.getMonth() + 1,
          day: d.getDate(),
          hour: d.getHours(),
          minute: d.getMinutes(),
          second: d.getSeconds(),
        };
      }
    }

    // Compute exact UTC ms corresponding to 00:00:00 of dateStr (YYYY-MM-DD) in tz
    getTargetMidnightMs(dateStr, tz) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr || '');
      const year = m ? parseInt(m[1], 10) : 2027;
      const month = m ? parseInt(m[2], 10) : 1;
      const day = m ? parseInt(m[3], 10) : 1;

      const intendedUtc = Date.UTC(year, month - 1, day, 0, 0, 0);
      // Refine twice for DST correctness
      let guess = intendedUtc;
      for (let i = 0; i < 2; i++) {
        const parts = this.getZonedParts(guess, tz);
        const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
        guess += intendedUtc - asUtc;
      }
      return guess;
    }

    // Returns current effective timestamp (real clock or 10s preview clock)
    getNowMs(dateStr, tz) {
      if (this.previewOffsetMs !== null) {
        const elapsed = Date.now() - this.previewAnchorRealMs;
        const target = this.getTargetMidnightMs(dateStr, tz);
        // Keep preview clock anchored to whichever page is currently active
        return target - this.previewOffsetMs + elapsed;
      }
      return Date.now();
    }

    getRemainingMs(dateStr, tz, nowMs) {
      const current = typeof nowMs === 'number' ? nowMs : this.getNowMs(dateStr, tz);
      return this.getTargetMidnightMs(dateStr, tz) - current;
    }

    formatHMS(ms) {
      const totalSec = Math.max(0, Math.ceil(ms / 1000));
      const hours = Math.floor(totalSec / 3600);
      const mins = Math.floor((totalSec % 3600) / 60);
      const secs = totalSec % 60;
      return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }

    formatTopbarClock(utcMs, tz) {
      const zone = this.resolveTz(tz);
      try {
        const weekday = new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'short' }).format(new Date(utcMs));
        const day = new Intl.DateTimeFormat('en-GB', { timeZone: zone, day: 'numeric' }).format(new Date(utcMs));
        const month = new Intl.DateTimeFormat('en-GB', { timeZone: zone, month: 'short' }).format(new Date(utcMs));
        const time = new Intl.DateTimeFormat('en-US', {
          timeZone: zone,
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        }).format(new Date(utcMs));
        return `${weekday} ${day} ${month} ${time}`;
      } catch {
        return new Date(utcMs).toLocaleString();
      }
    }

    getActiveState() {
      return this.activePage === 'letter' ? this.letter.state : this.bridge.state;
    }

    updateTopbar() {
      const state = this.getActiveState();
      this.topbarTitle.textContent =
        this.activePage === 'letter' ? this.letter.getTopbarTitle() : this.bridge.getTopbarTitle();
      const nowMs = this.getNowMs(state.date, state.tz);
      this.topbarClock.textContent = this.formatTopbarClock(nowMs, state.tz);
    }

    loadStateFromUrl() {
      const params = new URLSearchParams(window.location.search);
      const pageParam = params.get('page');
      const hashPage = window.location.hash.replace('#', '');

      if (pageParam === 'bridge' || hashPage === 'bridge') {
        this.activePage = 'bridge';
      } else {
        this.activePage = 'letter';
      }

      this.letter.applyState({
        to: 'Simmi',
        from: 'Ani',
        body: "you're my first text of 2027. i planned it that way.",
        date: '2027-01-01',
        tz: 'Asia/Kolkata',
      });

      this.bridge.applyState({
        them: 'Simmi',
        you: 'Ani',
        scarf: 'them',
        date: '2027-01-01',
        tz: 'Asia/Kolkata',
        msg: 'next year, no bridge. just you.',
      });
    }

    buildShareUrl() {
      const url = new URL(window.location.href);
      const p = new URLSearchParams();
      p.set('page', this.activePage);
      url.search = p.toString();
      url.hash = this.activePage;
      return url.toString();
    }

    syncUrlFromState() {
      try {
        window.history.replaceState(null, '', this.buildShareUrl());
      } catch {
        // ignore if opened on restricted origin
      }
    }

    switchPage(page, opts = {}) {
      this.activePage = page === 'bridge' ? 'bridge' : 'letter';
      document.body.setAttribute('data-page', this.activePage);

      this.pageLetter.classList.toggle('is-active', this.activePage === 'letter');
      this.pageBridge.classList.toggle('is-active', this.activePage === 'bridge');
      this.pageLetter.setAttribute('aria-hidden', this.activePage === 'letter' ? 'false' : 'true');
      this.pageBridge.setAttribute('aria-hidden', this.activePage === 'bridge' ? 'false' : 'true');

      this.switchBtns.forEach((btn) => {
        const active = btn.dataset.switch === this.activePage;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });

      if (this.activePage === 'letter') {
        this.bridge.onPageDeactivated();
        this.letter.onPageActivated();
      } else {
        this.letter.onPageDeactivated();
        this.bridge.onPageActivated();
      }

      this.updateTopbar();
      if (!opts.silentUrl) {
        this.syncUrlFromState();
      }
    }

    startPreview10s() {
      this.previewOffsetMs = 9950; // starts cleanly at 00:00:10 -> hits midnight in 10s
      this.previewAnchorRealMs = Date.now();
      this.btnLive.classList.remove('is-hidden');
      this.previewBtnLabel.textContent = 'Replay 10s';

      if (this.activePage === 'letter') {
        this.letter.resetForPreview();
      } else {
        this.bridge.resetForPreview();
      }
      this.showToast('Previewing final 10 seconds to midnight');
      this.updateTopbar();
    }

    returnToLive() {
      this.previewOffsetMs = null;
      this.btnLive.classList.add('is-hidden');
      this.previewBtnLabel.textContent = 'Preview 10s';

      const letterRemaining = this.getRemainingMs(this.letter.state.date, this.letter.state.tz);
      if (letterRemaining > 0) {
        this.letter.resetForPreview();
      }
      const bridgeRemaining = this.getRemainingMs(this.bridge.state.date, this.bridge.state.tz);
      if (bridgeRemaining > 0) {
        this.bridge.resetForPreview();
      }
      this.showToast('Back to live countdown');
      this.updateTopbar();
    }

    copyShareLink(message = 'Shareable link copied!') {
      const shareUrl = this.buildShareUrl();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard
          .writeText(shareUrl)
          .then(() => this.showToast(message))
          .catch(() => this.fallbackCopy(shareUrl, message));
      } else {
        this.fallbackCopy(shareUrl, message);
      }
    }

    fallbackCopy(text, message) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        this.showToast(message);
      } catch {
        this.showToast('Copy the URL from the address bar');
      }
      document.body.removeChild(ta);
    }

    showToast(msg) {
      this.toastEl.textContent = msg;
      this.toastEl.classList.add('is-visible');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        this.toastEl.classList.remove('is-visible');
      }, 2400);
    }

    bindControls() {
      this.switchBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const target = btn.dataset.switch;
          if (target !== this.activePage) {
            this.switchPage(target);
          }
        });
      });

      this.btnCopyLink.addEventListener('click', () => this.copyShareLink());
      this.btnPreview10s.addEventListener('click', () => this.startPreview10s());
      this.btnLive.addEventListener('click', () => this.returnToLive());
    }

    startClockLoop() {
      const tick = () => {
        const activeState = this.getActiveState();
        const nowMs = this.getNowMs(activeState.date, activeState.tz);
        this.topbarClock.textContent = this.formatTopbarClock(nowMs, activeState.tz);

        if (this.activePage === 'letter') {
          this.letter.tick(nowMs);
        } else {
          this.bridge.tick(nowMs);
        }
      };
      tick();
      setInterval(tick, 120);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    window.midnightApp = new MidnightApp();
  });
})();

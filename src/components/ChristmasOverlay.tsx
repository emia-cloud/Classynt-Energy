import { useEffect, useRef } from 'react';

interface Snowflake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  speedX: number;
  driftPhase: number;
  driftSpeed: number;
  opacity: number;
}

interface PuffParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  life: number;
  maxLife: number;
}

interface ThrownSnowball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  rotation: number;
  vRot: number;
}

interface HeldSnowball {
  x: number;
  y: number;
  radius: number;
  pointerId: number;
  samples: Array<{ x: number; y: number; t: number }>;
  lastScoopX: number;
  lastScoopY: number;
}

const COLUMN_WIDTH = 6;
const MAX_BANK_HEIGHT = 34;
const BASE_BANK_SEED = 9;
const GRAB_BAND_PX = 68;
const INTERACTIVE_SELECTOR =
  'a, button, input, select, textarea, label, [role="button"], [role="link"], [contenteditable="true"]';

export function ChristmasOverlay() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let paused = document.hidden;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Heightmap representing snow depth along bottom viewport edge
    let columns = 0;
    let bank: Float32Array = new Float32Array(0);
    let bankScratch: Float32Array = new Float32Array(0);

    const buildBank = (newWidth: number, preserveOld: boolean) => {
      const nextCols = Math.max(12, Math.ceil(newWidth / COLUMN_WIDTH) + 1);
      const next = new Float32Array(nextCols);
      for (let i = 0; i < nextCols; i++) {
        if (preserveOld && columns > 0) {
          const mapped = Math.min(columns - 1, Math.floor((i / nextCols) * columns));
          next[i] = bank[mapped];
        } else {
          const xNorm = i / nextCols;
          const wave =
            Math.sin(xNorm * Math.PI * 5.2) * 3.2 +
            Math.sin(xNorm * Math.PI * 11.4 + 1.3) * 1.6 +
            Math.cos(xNorm * Math.PI * 2.1 + 0.6) * 2.4;
          next[i] = Math.max(4, Math.min(MAX_BANK_HEIGHT - 12, BASE_BANK_SEED + wave));
        }
      }
      columns = nextCols;
      bank = next;
      bankScratch = new Float32Array(nextCols);
    };

    const resize = () => {
      const hadBank = columns > 0;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildBank(width, hadBank);
    };

    resize();

    const flakeCount = width < 640 ? 28 : 58;
    const flakes: Snowflake[] = Array.from({ length: flakeCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: 1.2 + Math.random() * 2.6,
      speedY: 0.5 + Math.random() * 1.05,
      speedX: (Math.random() - 0.5) * 0.28,
      driftPhase: Math.random() * Math.PI * 2,
      driftSpeed: 0.008 + Math.random() * 0.013,
      opacity: 0.34 + Math.random() * 0.48,
    }));

    const puffs: PuffParticle[] = [];
    const snowballs: ThrownSnowball[] = [];
    let held: HeldSnowball | null = null;

    // Gentle wind impulse driven by pointer movement
    let wind = 0;
    let windTarget = 0;
    let lastPtrX = 0;
    let lastPtrY = 0;
    let hasLastPtr = false;

    const getBankHeightAt = (x: number) => {
      if (columns === 0) return 0;
      const idx = Math.max(0, Math.min(columns - 1, Math.round(x / COLUMN_WIDTH)));
      return bank[idx];
    };

    const depositSnow = (x: number, amount: number, spreadCols = 5) => {
      const center = Math.round(x / COLUMN_WIDTH);
      for (let offset = -spreadCols; offset <= spreadCols; offset++) {
        const idx = center + offset;
        if (idx < 0 || idx >= columns) continue;
        const falloff = Math.cos((offset / (spreadCols + 1)) * (Math.PI * 0.5));
        bank[idx] = Math.min(MAX_BANK_HEIGHT, bank[idx] + amount * falloff * falloff);
      }
    };

    const scoopSnow = (x: number, amount: number, spreadCols = 5): number => {
      let scooped = 0;
      const center = Math.round(x / COLUMN_WIDTH);
      for (let offset = -spreadCols; offset <= spreadCols; offset++) {
        const idx = center + offset;
        if (idx < 0 || idx >= columns) continue;
        const falloff = Math.cos((offset / (spreadCols + 1)) * (Math.PI * 0.5));
        const take = Math.min(bank[idx] - 2.2, amount * falloff);
        if (take > 0) {
          bank[idx] -= take;
          scooped += take;
        }
      }
      return scooped;
    };

    const spawnPuff = (x: number, y: number, count: number, power = 2.6, upward = 2.2) => {
      for (let i = 0; i < count; i++) {
        if (puffs.length > 180) break;
        const angle = Math.random() * Math.PI * 2;
        const speed = (0.4 + Math.random() * 0.9) * power;
        puffs.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - upward * Math.random(),
          radius: 1.4 + Math.random() * 2.8,
          alpha: 0.65 + Math.random() * 0.3,
          life: 0,
          maxLife: 24 + Math.random() * 26,
        });
      }
    };

    const isInteractiveTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof Element)) return false;
      return Boolean(target.closest(INTERACTIVE_SELECTOR));
    };

    let savedBodyStyles: {
      userSelect: string;
      webkitUserSelect: string;
      touchAction: string;
      cursor: string;
    } | null = null;

    const lockPageInteraction = () => {
      if (savedBodyStyles) return;
      const bodyStyle = document.body.style as CSSStyleDeclaration & { webkitUserSelect?: string };
      savedBodyStyles = {
        userSelect: bodyStyle.userSelect,
        webkitUserSelect: bodyStyle.webkitUserSelect ?? '',
        touchAction: bodyStyle.touchAction,
        cursor: bodyStyle.cursor,
      };
      bodyStyle.userSelect = 'none';
      bodyStyle.webkitUserSelect = 'none';
      bodyStyle.touchAction = 'none';
      bodyStyle.cursor = 'grabbing';
      window.getSelection()?.removeAllRanges();
    };

    const unlockPageInteraction = () => {
      if (!savedBodyStyles) return;
      const bodyStyle = document.body.style as CSSStyleDeclaration & { webkitUserSelect?: string };
      bodyStyle.userSelect = savedBodyStyles.userSelect;
      bodyStyle.webkitUserSelect = savedBodyStyles.webkitUserSelect;
      bodyStyle.touchAction = savedBodyStyles.touchAction;
      bodyStyle.cursor = savedBodyStyles.cursor;
      savedBodyStyles = null;
    };

    const isInSnowZone = (x: number, y: number) => {
      const bankTop = height - getBankHeightAt(x);
      return y >= Math.min(height - GRAB_BAND_PX, bankTop - 26);
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (isInteractiveTarget(e.target)) return;

      const x = e.clientX;
      const y = e.clientY;
      const bankTop = height - getBankHeightAt(x);

      // Start scooping a snowball when pressing near or inside the snowdrift
      if (isInSnowZone(x, y)) {
        e.preventDefault();
        lockPageInteraction();
        const scooped = scoopSnow(x, 4.5, 6);
        held = {
          x,
          y: Math.min(y, bankTop - 2),
          radius: Math.min(20, 6.5 + scooped * 0.25),
          pointerId: e.pointerId,
          samples: [{ x, y, t: performance.now() }],
          lastScoopX: x,
          lastScoopY: y,
        };
        spawnPuff(x, Math.min(y, bankTop), 7, 2.2, 2.0);
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      if (isInteractiveTarget(e.target)) return;
      const t = e.touches[0];
      if (isInSnowZone(t.clientX, t.clientY)) {
        e.preventDefault();
        lockPageInteraction();
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (held || savedBodyStyles) {
        e.preventDefault();
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 0) {
        if (held) {
          releaseHeld();
        } else {
          unlockPageInteraction();
        }
      }
    };

    const handleSelectStart = (e: Event) => {
      if (held || savedBodyStyles) {
        e.preventDefault();
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (held || savedBodyStyles) {
        e.preventDefault();
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const x = e.clientX;
      const y = e.clientY;

      if (hasLastPtr) {
        const dx = x - lastPtrX;
        const dy = y - lastPtrY;
        const speed = Math.hypot(dx, dy);

        // Subtle wind push from cursor/swipe across the screen
        windTarget = Math.max(-2.6, Math.min(2.6, dx * 0.085));

        const bankTop = height - getBankHeightAt(x);
        if (held && e.pointerId === held.pointerId) {
          held.x = x;
          held.y = y;
          const now = performance.now();
          held.samples.push({ x, y, t: now });
          while (held.samples.length > 6 || (held.samples.length > 1 && now - held.samples[0].t > 120)) {
            held.samples.shift();
          }

          const dist = Math.hypot(x - held.lastScoopX, y - held.lastScoopY);
          // Grow snowball smoothly while dragging through or near the snowbank
          if (y >= height - GRAB_BAND_PX - 12 && dist > 3) {
            const scooped = scoopSnow(x, Math.min(3.5, dist * 0.16), 5);
            held.radius = Math.min(22, held.radius + 0.18 + scooped * 0.08);
            // Push tiny ridges sideways
            depositSnow(x + (dx >= 0 ? 18 : -18), 0.35, 3);
            if (Math.random() < 0.7) {
              spawnPuff(x, Math.min(height - 4, bankTop + 2), 2, 1.8, 1.6);
            }
            held.lastScoopX = x;
            held.lastScoopY = y;
          }
        } else if (y >= bankTop - 10 && speed > 1.2) {
          // Brushing hand/cursor through the snowbank parts it and kicks up powder
          const taken = scoopSnow(x, Math.min(2.6, speed * 0.08), 4);
          if (taken > 0.1) {
            depositSnow(x + (dx >= 0 ? 16 : -16), taken * 0.35, 3);
            spawnPuff(x, bankTop, Math.min(4, Math.ceil(speed * 0.15)), 1.9, 1.8);
          }
        }
      }

      lastPtrX = x;
      lastPtrY = y;
      hasLastPtr = true;
    };

    const releaseHeld = (pointerId?: number) => {
      if (!held) return;
      if (pointerId !== undefined && held.pointerId !== pointerId) return;

      const samples = held.samples;
      let vx = 0;
      let vy = -6.5;
      if (samples.length >= 2) {
        const first = samples[0];
        const last = samples[samples.length - 1];
        const dt = Math.max(16, last.t - first.t) / 16.67;
        vx = ((last.x - first.x) / dt) * 1.1;
        vy = ((last.y - first.y) / dt) * 1.1;
      }

      // Clamp throw velocity so snowballs arc gracefully across the viewport
      vx = Math.max(-18, Math.min(18, vx));
      vy = Math.max(-18, Math.min(10, vy));
      if (Math.hypot(vx, vy) < 2.2) {
        vy = -7.5;
        vx = (Math.random() - 0.5) * 4.5;
      }

      if (snowballs.length < 14) {
        snowballs.push({
          x: held.x,
          y: held.y,
          vx,
          vy,
          radius: held.radius,
          rotation: 0,
          vRot: vx * 0.03,
        });
      }
      spawnPuff(held.x, held.y, 6, 2.0, 1.5);
      held = null;
      unlockPageInteraction();
    };

    const handlePointerUp = (e: PointerEvent) => releaseHeld(e.pointerId);
    const handlePointerCancel = (e: PointerEvent) => releaseHeld(e.pointerId);
    const handleWindowBlur = () => releaseHeld();

    const isDarkMode = () => document.documentElement.classList.contains('dark');

    const drawSnowball = (x: number, y: number, r: number, dark: boolean, rot: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);

      // Soft ground shadow glow
      ctx.beginPath();
      ctx.arc(0, 1.5, r + 1.2, 0, Math.PI * 2);
      ctx.fillStyle = dark ? 'rgba(0, 0, 0, 0.28)' : 'rgba(100, 128, 158, 0.22)';
      ctx.fill();

      // Lit snowy sphere gradient
      const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.35, r * 0.12, 0, 0, r);
      if (dark) {
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
        grad.addColorStop(0.65, 'rgba(232, 241, 250, 0.96)');
        grad.addColorStop(1, 'rgba(176, 200, 224, 0.92)');
      } else {
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
        grad.addColorStop(0.68, 'rgba(236, 244, 252, 0.95)');
        grad.addColorStop(1, 'rgba(175, 198, 222, 0.9)');
      }

      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Delicate outline for crisp readability on white cards
      if (!dark) {
        ctx.strokeStyle = 'rgba(130, 158, 186, 0.4)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Subtle packed-snow dimple highlight
      ctx.beginPath();
      ctx.arc(r * 0.24, r * 0.18, r * 0.16, 0, Math.PI * 2);
      ctx.fillStyle = dark ? 'rgba(170, 195, 220, 0.35)' : 'rgba(148, 175, 205, 0.28)';
      ctx.fill();

      ctx.restore();
    };

    const drawSnowbank = (dark: boolean) => {
      if (columns < 3) return;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, height + 2);
      ctx.lineTo(0, height - bank[0]);

      for (let i = 1; i < columns - 1; i++) {
        const xCurr = i * COLUMN_WIDTH;
        const yCurr = height - bank[i];
        const xNext = (i + 1) * COLUMN_WIDTH;
        const yNext = height - bank[i + 1];
        const xc = (xCurr + xNext) * 0.5;
        const yc = (yCurr + yNext) * 0.5;
        ctx.quadraticCurveTo(xCurr, yCurr, xc, yc);
      }

      ctx.lineTo(width, height - bank[columns - 1]);
      ctx.lineTo(width, height + 2);
      ctx.closePath();

      const bankGrad = ctx.createLinearGradient(0, height - MAX_BANK_HEIGHT, 0, height);
      if (dark) {
        bankGrad.addColorStop(0, 'rgba(245, 250, 255, 0.94)');
        bankGrad.addColorStop(0.55, 'rgba(220, 234, 248, 0.92)');
        bankGrad.addColorStop(1, 'rgba(190, 210, 232, 0.94)');
      } else {
        bankGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
        bankGrad.addColorStop(0.55, 'rgba(232, 241, 250, 0.92)');
        bankGrad.addColorStop(1, 'rgba(202, 218, 236, 0.92)');
      }

      ctx.fillStyle = bankGrad;
      ctx.fill();

      // Subtle cool rim line so snowbank crest reads clearly on white light-mode pages
      ctx.beginPath();
      ctx.moveTo(0, height - bank[0]);
      for (let i = 1; i < columns - 1; i++) {
        const xCurr = i * COLUMN_WIDTH;
        const yCurr = height - bank[i];
        const xNext = (i + 1) * COLUMN_WIDTH;
        const yNext = height - bank[i + 1];
        ctx.quadraticCurveTo(xCurr, yCurr, (xCurr + xNext) * 0.5, (yCurr + yNext) * 0.5);
      }
      ctx.lineTo(width, height - bank[columns - 1]);
      ctx.strokeStyle = dark ? 'rgba(255, 255, 255, 0.55)' : 'rgba(138, 166, 194, 0.45)';
      ctx.lineWidth = 1.25;
      ctx.stroke();

      ctx.restore();
    };

    const step = () => {
      if (paused) return;
      ctx.clearRect(0, 0, width, height);
      const dark = isDarkMode();

      // Smooth wind decay back to calm
      wind += (windTarget - wind) * 0.08;
      windTarget *= 0.92;

      // Softly relax/settle snowbank heightmap so scooped troughs heal naturally
      for (let i = 0; i < columns; i++) {
        const left = i > 0 ? bank[i - 1] : bank[i];
        const right = i < columns - 1 ? bank[i + 1] : bank[i];
        const avg = (left + bank[i] * 2 + right) * 0.25;
        let next = bank[i] + (avg - bank[i]) * 0.055;
        // Very slow gentle drift restoration if heavily cleared
        if (next < 5) next += 0.015;
        bankScratch[i] = Math.min(MAX_BANK_HEIGHT, next);
      }
      const tmp = bank;
      bank = bankScratch;
      bankScratch = tmp;

      // Update & render falling snowflakes
      for (const f of flakes) {
        f.driftPhase += f.driftSpeed;
        f.x += f.speedX + wind * (0.4 + f.radius * 0.22) + Math.sin(f.driftPhase) * 0.38;
        f.y += f.speedY;

        if (f.x > width + 8) f.x = -8;
        if (f.x < -8) f.x = width + 8;

        const bankTop = height - getBankHeightAt(f.x);
        if (f.y >= bankTop) {
          depositSnow(f.x, 0.08 + f.radius * 0.025, 3);
          f.y = -8 - Math.random() * 24;
          f.x = Math.random() * width;
        }

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.fillStyle = dark
          ? `rgba(241, 246, 255, ${f.opacity})`
          : `rgba(148, 173, 198, ${f.opacity * 0.85})`;
        ctx.fill();
      }

      // Draw settled snowbank along viewport bottom
      drawSnowbank(dark);

      // Update & render thrown snowballs
      for (let i = snowballs.length - 1; i >= 0; i--) {
        const b = snowballs[i];
        b.vy += 0.42; // gravity
        b.vx *= 0.996;
        b.x += b.vx;
        b.y += b.vy;
        b.rotation += b.vRot;

        // Faint trail puffs while flying
        if (Math.random() < 0.35) {
          spawnPuff(b.x, b.y, 1, 0.6, 0.4);
        }

        // Gentle side-wall bounce
        if (b.x - b.radius < 0) {
          b.x = b.radius;
          b.vx = Math.abs(b.vx) * 0.55;
        } else if (b.x + b.radius > width) {
          b.x = width - b.radius;
          b.vx = -Math.abs(b.vx) * 0.55;
        }

        const impactY = height - getBankHeightAt(b.x);
        if (b.y + b.radius * 0.65 >= impactY) {
          // Splash into sparkling puffs and deposit mound back into the snowbank
          const count = Math.min(20, Math.max(10, Math.round(b.radius * 0.9)));
          spawnPuff(b.x, impactY, count, 3.2 + b.radius * 0.1, 3.4);
          depositSnow(b.x, Math.min(9, b.radius * 0.42), Math.max(5, Math.round(b.radius * 0.6)));
          snowballs.splice(i, 1);
          continue;
        }

        drawSnowball(b.x, b.y, b.radius, dark, b.rotation);
      }

      // Render held snowball currently being rolled by cursor/finger
      if (held) {
        drawSnowball(held.x, held.y, held.radius, dark, held.x * 0.04);
      }

      // Update & render splash/powder puffs
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.life += 1;
        if (p.life >= p.maxLife) {
          puffs.splice(i, 1);
          continue;
        }
        p.vy += 0.11;
        p.vx *= 0.97;
        p.x += p.vx;
        p.y += p.vy;
        const fade = 1 - p.life / p.maxLife;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * (0.65 + fade * 0.35), 0, Math.PI * 2);
        ctx.fillStyle = dark
          ? `rgba(244, 249, 255, ${p.alpha * fade})`
          : `rgba(162, 188, 214, ${p.alpha * fade * 0.85})`;
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(step);
    };

    const handleVisibility = () => {
      paused = document.hidden;
      if (!paused) {
        rafId = window.requestAnimationFrame(step);
      } else {
        window.cancelAnimationFrame(rafId);
      }
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: false });
    window.addEventListener('touchstart', handleTouchStart, { passive: false });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    window.addEventListener('pointercancel', handlePointerCancel, { passive: true });
    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('selectstart', handleSelectStart);
    document.addEventListener('visibilitychange', handleVisibility);
    rafId = window.requestAnimationFrame(step);

    return () => {
      unlockPageInteraction();
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('selectstart', handleSelectStart);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[15] no-print"
    />
  );
}

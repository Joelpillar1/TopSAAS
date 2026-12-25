import React, { useEffect, useRef } from 'react';

interface Flake {
  x: number;
  y: number;
  prevY: number;
  radius: number;
  speedY: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  opacity: number;
  isCrystal: boolean;
  rot: number;
  rotSpeed: number;
  canLand: boolean;
}

interface ImpactPuff {
  x: number;
  y: number;
  radius: number;
  age: number;
  maxAge: number;
}

interface SplashParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  age: number;
  maxAge: number;
}

interface CardSnowState {
  bins: Float32Array;
  width: number;
  height: number;
  radius: number;
  /** Superellipse exponent n = 2^K. 2 = round (circle), 4 = squircle (corner-shape: squircle). */
  exponent: number;
  noiseOffsets: Float32Array;
  dirty: boolean;
  isHovered: boolean;
  lastSwipeX: number | null;
  lastSwipeAt: number;
  capCanvas: HTMLCanvasElement;
  capCtx: CanvasRenderingContext2D | null;
}

const BIN_WIDTH = 4;
const MAX_SNOW_HEIGHT = 10.5;
const CAP_PAD_TOP = 15;
const CAP_INNER_HEIGHT = 24;
const CAP_TOTAL_HEIGHT = CAP_PAD_TOP + CAP_INNER_HEIGHT;

/** Read the CSS superellipse exponent from a computed `corner-shape` value. */
function cornerExponentFromStyle(shape: string): number {
  const value = (shape || '').trim().toLowerCase();
  if (!value) return 2;
  if (value === 'squircle') return 4;
  if (value === 'round') return 2;
  if (value === 'bevel') return 1;
  if (value === 'square') return Infinity;
  const match = /superellipse\(\s*(-?[\d.]+)\s*\)/.exec(value);
  if (match) {
    const k = parseFloat(match[1]);
    if (Number.isFinite(k)) return Math.pow(2, k);
  }
  return 2;
}

/** Vertical offset from the top edge of a corner box for a superellipse corner. */
function cornerCurveOffset(dx: number, r: number, exponent: number): number {
  const u = Math.min(1, Math.max(0, dx / r));
  if (!Number.isFinite(exponent)) {
    // Square corner: the edge stays at the top until the very corner.
    return u >= 1 ? r : 0;
  }
  const inside = Math.max(0, 1 - Math.pow(u, exponent));
  const power = 1 / exponent;
  return r - r * Math.pow(inside, power);
}

function cardTopEdgeY(
  localX: number,
  cardTop: number,
  width: number,
  r: number,
  exponent: number = 2
): number {
  if (r <= 0) return cardTop;
  if (localX < r) {
    return cardTop + cornerCurveOffset(r - localX, r, exponent);
  }
  if (localX > width - r) {
    return cardTop + cornerCurveOffset(localX - (width - r), r, exponent);
  }
  return cardTop;
}

function cornerSlopeFactor(
  localX: number,
  width: number,
  r: number,
  exponent: number = 2
): number {
  if (r <= 0) return 1;
  const factor = (dx: number) => {
    const u = Math.min(1, Math.max(0, dx / r));
    if (!Number.isFinite(exponent)) return u >= 1 ? 0 : 1;
    return Math.pow(Math.max(0, 1 - Math.pow(u, exponent)), 1 / exponent);
  };
  if (localX < r) return factor(r - localX);
  if (localX > width - r) return factor(localX - (width - r));
  return 1;
}

function ensureCardCapCanvas(el: HTMLElement): HTMLCanvasElement {
  const existing = el.querySelector<HTMLCanvasElement>(':scope > canvas[data-winter-card-canvas="true"]');
  if (existing) return existing;

  const cap = document.createElement('canvas');
  cap.setAttribute('data-winter-card-canvas', 'true');
  cap.setAttribute('aria-hidden', 'true');
  cap.style.position = 'absolute';
  cap.style.pointerEvents = 'none';
  cap.style.left = '-1px';
  cap.style.top = `${-CAP_PAD_TOP - 1}px`;
  cap.style.zIndex = '20';
  el.appendChild(cap);
  return cap;
}

function syncCardCapSize(state: CardSnowState, dpr: number) {
  const { capCanvas, capCtx, width } = state;
  const pxW = Math.max(1, Math.round(width * dpr));
  const pxH = Math.max(1, Math.round(CAP_TOTAL_HEIGHT * dpr));

  if (capCanvas.width !== pxW || capCanvas.height !== pxH) {
    capCanvas.width = pxW;
    capCanvas.height = pxH;
    capCanvas.style.width = `${width}px`;
    capCanvas.style.height = `${CAP_TOTAL_HEIGHT}px`;
    state.dirty = true;
  }
  if (capCtx) {
    capCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
}

function buildCardSnowState(
  el: HTMLElement,
  width: number,
  height: number,
  radius: number,
  exponent: number,
  dpr: number
): CardSnowState {
  const count = Math.max(8, Math.ceil(width / BIN_WIDTH) + 1);
  const noiseOffsets = new Float32Array(count);
  const p1 = Math.random() * Math.PI * 2;
  const p2 = Math.random() * Math.PI * 2;
  const p3 = Math.random() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    const t = i / count;
    noiseOffsets[i] =
      0.56 +
      0.22 * Math.sin(t * Math.PI * 6 + p1) +
      0.14 * Math.cos(t * Math.PI * 13 + p2) +
      0.08 * Math.sin(t * Math.PI * 23 + p3);
  }

  const bins = new Float32Array(count);
  for (let i = 1; i < count - 1; i++) {
    const xPos = (i / (count - 1)) * width;
    const cap = MAX_SNOW_HEIGHT * cornerSlopeFactor(xPos, width, radius, exponent) * noiseOffsets[i];
    bins[i] = cap * 0.62;
  }

  const capCanvas = ensureCardCapCanvas(el);
  const capCtx = capCanvas.getContext('2d');
  const state: CardSnowState = {
    bins,
    width,
    height,
    radius,
    exponent,
    noiseOffsets,
    dirty: true,
    isHovered: false,
    lastSwipeX: null,
    lastSwipeAt: 0,
    capCanvas,
    capCtx,
  };
  syncCardCapSize(state, dpr);
  return state;
}

function clearSnowAt(state: CardSnowState, localX: number, radiusPx: number = 22): number {
  const { bins, width } = state;
  const n = bins.length;
  const binSpan = Math.max(1, Math.round((radiusPx / Math.max(1, width)) * (n - 1)));
  const centerIdx = Math.round((localX / Math.max(1, width)) * (n - 1));
  let removed = 0;

  for (let i = Math.max(0, centerIdx - binSpan); i <= Math.min(n - 1, centerIdx + binSpan); i++) {
    if (bins[i] > 0.005) {
      const dist = Math.abs(i - centerIdx) / binSpan;
      const factor = dist * dist;
      const nextVal = bins[i] * factor * 0.25;
      const clamped = nextVal < 0.02 ? 0 : nextVal;
      removed += bins[i] - clamped;
      bins[i] = clamped;
      state.dirty = true;
    }
  }
  return removed;
}

function addSnowAt(state: CardSnowState, localX: number, amount: number) {
  const { bins, width, radius, exponent, noiseOffsets } = state;
  const n = bins.length;
  const centerIdx = Math.round((localX / width) * (n - 1));
  const weights = [0.22, 0.58, 1.0, 0.58, 0.22];

  for (let offset = -2; offset <= 2; offset++) {
    const idx = centerIdx + offset;
    if (idx <= 0 || idx >= n - 1) continue;
    const xPos = (idx / (n - 1)) * width;
    const maxH = MAX_SNOW_HEIGHT * cornerSlopeFactor(xPos, width, radius, exponent) * noiseOffsets[idx];
    const nextVal = Math.min(maxH, bins[idx] + amount * weights[offset + 2]);
    if (Math.abs(nextVal - bins[idx]) > 0.005) {
      bins[idx] = nextVal;
      state.dirty = true;
    }
  }
}

function relaxSnow(state: CardSnowState) {
  const { bins, width, radius, exponent, noiseOffsets } = state;
  const n = bins.length;
  const maxSlope = 0.52;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < n - 1; i++) {
      const h = bins[i];
      if (h <= 0.02) continue;

      const dLeft = h - bins[i - 1];
      if (dLeft > maxSlope) {
        const flow = (dLeft - maxSlope) * 0.28;
        bins[i] -= flow;
        if (i - 1 > 0) bins[i - 1] += flow;
        if (flow > 0.005) state.dirty = true;
      }

      const dRight = bins[i] - bins[i + 1];
      if (dRight > maxSlope) {
        const flow = (dRight - maxSlope) * 0.28;
        bins[i] -= flow;
        if (i + 1 < n - 1) bins[i + 1] += flow;
        if (flow > 0.005) state.dirty = true;
      }

      const xPos = (i / (n - 1)) * width;
      const cap = MAX_SNOW_HEIGHT * cornerSlopeFactor(xPos, width, radius, exponent) * noiseOffsets[i];
      if (bins[i] > cap) {
        bins[i] = cap;
        state.dirty = true;
      }
    }
  }
  bins[0] = 0;
  bins[n - 1] = 0;
}

function refillSnow(state: CardSnowState, dt: number, now: number) {
  const { bins, width, radius, exponent, noiseOffsets } = state;
  const n = bins.length;
  const skipSwipeZone = state.lastSwipeX !== null && now - state.lastSwipeAt < 650;

  for (let i = 1; i < n - 1; i++) {
    const xPos = (i / (n - 1)) * width;
    if (skipSwipeZone && Math.abs(xPos - state.lastSwipeX!) < 26) continue;

    const cap = MAX_SNOW_HEIGHT * cornerSlopeFactor(xPos, width, radius, exponent) * noiseOffsets[i];
    if (bins[i] >= cap * 0.96) continue;

    const deficit = (cap - bins[i]) / Math.max(0.1, cap);
    const wave = 0.75 + 0.5 * (0.5 + 0.5 * Math.sin(now * 0.0025 + i * 0.85));
    const nextVal = Math.min(cap, bins[i] + dt * (0.75 + 1.25 * deficit) * wave);
    if (nextVal - bins[i] > 0.001) {
      bins[i] = nextVal;
      state.dirty = true;
    }
  }
}

function createFlake(
  width: number,
  height: number,
  startRandomY: boolean,
  cardRects: Array<{ left: number; width: number }>
): Flake {
  const isCrystal = Math.random() < 0.16;
  const radius = isCrystal ? 2.1 + Math.random() * 1.4 : 1.4 + Math.random() * 1.6;
  const canLand = Math.random() < 0.72;

  let x = Math.random() * width;
  if (canLand && cardRects.length > 0 && Math.random() < 0.35) {
    const target = cardRects[Math.floor(Math.random() * cardRects.length)];
    if (target.width > 0) {
      x = target.left + Math.random() * target.width;
    }
  }

  const y = startRandomY ? Math.random() * height : -8 - Math.random() * 24;
  return {
    x,
    y,
    prevY: y,
    radius,
    speedY: 26 + Math.random() * 30,
    swayAmp: 5 + Math.random() * 10,
    swayFreq: 0.45 + Math.random() * 0.7,
    phase: Math.random() * Math.PI * 2,
    opacity: 0.34 + Math.random() * 0.28,
    isCrystal,
    rot: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 0.9,
    canLand,
  };
}

function drawCrystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  opacity: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = `rgba(59, 130, 246, ${opacity * 0.48})`;
  ctx.lineWidth = Math.max(1, r * 0.25);
  ctx.lineCap = 'round';

  for (let i = 0; i < 3; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();
  }

  ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws the card's accumulated snow cap directly on its own sticky per-card canvas
 * (`y = CAP_PAD_TOP` corresponds to the card's outer top border), so it scrolls
 * natively with the card on mobile/desktop with zero scroll lag or detachment.
 */
function drawCardAccumulatedSnow(state: CardSnowState) {
  const { bins, width, height, radius, exponent, capCtx: ctx } = state;
  if (!ctx) return;

  ctx.clearRect(0, 0, width, CAP_TOTAL_HEIGHT);

  const n = bins.length;
  if (n < 4) return;

  let maxH = 0;
  for (let i = 0; i < n; i++) {
    if (bins[i] > maxH) maxH = bins[i];
  }
  if (maxH < 0.25) return;

  const baseTopY = CAP_PAD_TOP;
  const topPts: Array<{ x: number; y: number }> = [];
  const botPts: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < n; i++) {
    const localX = (i / (n - 1)) * width;
    const edgeY = cardTopEdgeY(localX, baseTopY, width, radius, exponent);
    const h = bins[i];
    const slope = cornerSlopeFactor(localX, width, radius, exponent);
    const tuck = Math.min(1.6, h * 0.28) * slope;

    topPts.push({ x: localX, y: edgeY - h });
    botPts.push({ x: localX, y: edgeY + tuck });
  }

  // Subtle frost wash inside the top edge of the card proportional to snow depth
  const frostAlpha = Math.min(0.14, (maxH / MAX_SNOW_HEIGHT) * 0.14);
  const frostH = Math.min(20, Math.max(0, height - 2));
  if (frostH > 0) {
    ctx.save();
    ctx.beginPath();
    const frostTop = baseTopY + 1;
    const frostLeft = 1;
    const frostRight = Math.max(frostLeft, width - 1);
    const frostRadius = Math.max(0, radius - 1);
    ctx.moveTo(frostLeft, frostTop + frostH);
    ctx.lineTo(frostLeft, frostTop + frostRadius);
    for (let x = frostLeft; x <= frostRight; x += 2) {
      const edgeY = cardTopEdgeY(x, frostTop, width, radius, exponent);
      ctx.lineTo(x, Math.max(frostTop, edgeY));
    }
    ctx.lineTo(frostRight, frostTop + frostRadius);
    ctx.lineTo(frostRight, frostTop + frostH);
    ctx.closePath();
    const innerFrost = ctx.createLinearGradient(0, baseTopY, 0, baseTopY + 20);
    innerFrost.addColorStop(0, `rgba(186, 230, 253, ${frostAlpha})`);
    innerFrost.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = innerFrost;
    ctx.fill();
    ctx.restore();
  }

  // Closed snow drift shape following the card's top border and rounded corners
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(topPts[0].x, topPts[0].y);

  for (let i = 1; i < n - 1; i++) {
    const xc = (topPts[i].x + topPts[i + 1].x) * 0.5;
    const yc = (topPts[i].y + topPts[i + 1].y) * 0.5;
    ctx.quadraticCurveTo(topPts[i].x, topPts[i].y, xc, yc);
  }
  ctx.lineTo(topPts[n - 1].x, topPts[n - 1].y);

  for (let i = n - 1; i > 0; i--) {
    const xc = (botPts[i].x + botPts[i - 1].x) * 0.5;
    const yc = (botPts[i].y + botPts[i - 1].y) * 0.5;
    ctx.quadraticCurveTo(botPts[i].x, botPts[i].y, xc, yc);
  }
  ctx.lineTo(botPts[0].x, botPts[0].y);
  ctx.closePath();

  const snowGrad = ctx.createLinearGradient(0, baseTopY - maxH, 0, baseTopY + 2);
  snowGrad.addColorStop(0, '#FFFFFF');
  snowGrad.addColorStop(0.5, '#F0F7FF');
  snowGrad.addColorStop(1, '#CFE2FA');

  ctx.shadowColor = 'rgba(37, 99, 235, 0.18)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 1.5;
  ctx.fillStyle = snowGrad;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(147, 197, 253, 0.78)';
  ctx.lineWidth = 1.1;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Subtle icy grain speckles inside the fluffy snow cap
  ctx.save();
  ctx.clip();
  for (let i = 2; i < n - 2; i += 3) {
    const h = bins[i];
    if (h < 3.2) continue;
    const sx = (i / (n - 1)) * width;
    const sy = cardTopEdgeY(sx, baseTopY, width, radius, exponent) - h * 0.45;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(147, 197, 253, 0.42)' : 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath();
    ctx.arc(sx, sy, 1.15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Bright top snow crest highlight
  ctx.beginPath();
  ctx.moveTo(topPts[1].x, topPts[1].y + 0.8);
  for (let i = 2; i < n - 2; i++) {
    const xc = (topPts[i].x + topPts[i + 1].x) * 0.5;
    const yc = (topPts[i].y + topPts[i + 1].y) * 0.5 + 0.8;
    ctx.quadraticCurveTo(topPts[i].x, topPts[i].y + 0.8, xc, yc);
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();
}

const isSnowDisabled = () => {
  if (typeof window === 'undefined') return true;
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  return (
    path.startsWith('/badge/') ||
    path === '/accept' ||
    path.startsWith('/accept/') ||
    hash === '#accept' ||
    hash === '#/accept' ||
    Boolean(document.getElementById('admin-accept-page')) ||
    document.documentElement.classList.contains('search-modal-open')
  );
};

/**
 * Full-page December snowfall canvas that interacts with Top 3 leaderboard cards:
 * falling snowflakes collide with `[data-winter-top-card]` elements, while each card's
 * accumulated snow contour renders on a sticky per-card canvas inside the card itself.
 */
export const SnowfallOverlay: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motionQuery.matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = canvas.clientWidth || window.innerWidth;
    let height = canvas.clientHeight || window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let flakes: Flake[] = [];
    const puffs: ImpactPuff[] = [];
    const splashes: SplashParticle[] = [];
    const cardStates = new WeakMap<HTMLElement, CardSnowState>();
    let cachedCards: HTMLElement[] = [];
    let animId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let mutationTimer: number | null = null;
    let snowPaused = false;

    const refreshCardList = () => {
      cachedCards = Array.from(document.querySelectorAll<HTMLElement>('[data-winter-top-card]'));
      document
        .querySelectorAll<HTMLCanvasElement>('canvas[data-winter-card-canvas="true"]')
        .forEach((cap) => {
          if (!cap.parentElement?.hasAttribute('data-winter-top-card')) {
            cap.remove();
          }
        });
    };

    const removeAllCapCanvases = () => {
      document
        .querySelectorAll<HTMLCanvasElement>('canvas[data-winter-card-canvas="true"]')
        .forEach((node) => node.remove());
    };

    const getVisibleCardRects = (): Array<{ left: number; width: number }> => {
      const canvasRect = canvas.getBoundingClientRect();
      const result: Array<{ left: number; width: number }> = [];
      for (const el of cachedCards) {
        if (!el.isConnected) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;
        if (rect.bottom < canvasRect.top - 20 || rect.top > canvasRect.bottom + 20) continue;
        result.push({ left: rect.left - canvasRect.left, width: rect.width });
      }
      return result;
    };

    const initSize = () => {
      const canvasRect = canvas.getBoundingClientRect();
      width = canvasRect.width || window.innerWidth;
      height = canvasRect.height || window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      refreshCardList();
      const visibleRects = getVisibleCardRects();
      const targetCount = width < 640 ? 22 : width < 1280 ? 36 : 48;

      if (flakes.length === 0) {
        flakes = Array.from({ length: targetCount }, () =>
          createFlake(width, height, true, visibleRects)
        );
      } else if (flakes.length < targetCount) {
        while (flakes.length < targetCount) {
          flakes.push(createFlake(width, height, true, visibleRects));
        }
      } else if (flakes.length > targetCount) {
        flakes = flakes.slice(0, targetCount);
      }
    };

    initSize();

    const observer = new MutationObserver(() => {
      if (isSnowDisabled()) return;
      if (mutationTimer !== null) window.clearTimeout(mutationTimer);
      mutationTimer = window.setTimeout(refreshCardList, 120);
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-winter-top-card'],
    });

    const tick = (now: number) => {
      const disabled = document.hidden || isSnowDisabled();
      if (disabled) {
        if (isSnowDisabled() && !snowPaused) {
          snowPaused = true;
          ctx.clearRect(0, 0, width, height);
          removeAllCapCanvases();
        }
        lastTime = now;
        animId = window.requestAnimationFrame(tick);
        return;
      }
      snowPaused = false;

      const canvasRect = canvas.getBoundingClientRect();
      if (
        Math.abs(canvasRect.width - width) > 2 ||
        Math.abs(canvasRect.height - height) > 2
      ) {
        width = canvasRect.width || window.innerWidth;
        height = canvasRect.height || window.innerHeight;
        canvas.width = Math.max(1, Math.floor(width * dpr));
        canvas.height = Math.max(1, Math.floor(height * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      ctx.clearRect(0, 0, width, height);

      const headerEl = document.getElementById('main-header');
      const headerBottom = headerEl ? headerEl.getBoundingClientRect().bottom - canvasRect.top : 0;

      // Update snow state & sticky per-card canvas for every tracked top-3 card
      const visibleCards: Array<{
        left: number;
        top: number;
        width: number;
        right: number;
        state: CardSnowState;
      }> = [];

      for (const el of cachedCards) {
        if (!el.isConnected) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;

        const relLeft = rect.left - canvasRect.left;
        const relTop = rect.top - canvasRect.top;
        const relRight = rect.right - canvasRect.left;
        const relBottom = rect.bottom - canvasRect.top;

        let state = cardStates.get(el);
        const computedStyle = window.getComputedStyle(el);
        const parsedRadius = parseFloat(computedStyle.borderTopLeftRadius);
        const baseRadius = Number.isFinite(parsedRadius) ? parsedRadius : 16;
        const radius = Math.min(baseRadius, rect.width * 0.5, rect.height * 0.5);
        const exponent = cornerExponentFromStyle(
          computedStyle.getPropertyValue('corner-shape') ||
            computedStyle.getPropertyValue('corner-top-left-shape')
        );

        if (!state || Math.abs(state.width - rect.width) > 2) {
          state = buildCardSnowState(el, rect.width, rect.height, radius, exponent, dpr);
          cardStates.set(el, state);
        } else {
          state.height = rect.height;
          if (Math.abs(state.radius - radius) > 0.5) {
            state.radius = radius;
            state.dirty = true;
          }
          if (Math.abs(state.exponent - exponent) > 0.01) {
            state.exponent = exponent;
            state.dirty = true;
          }
          syncCardCapSize(state, dpr);
        }

        // Gentle background accumulation if card is off-screen
        if (relBottom < 0 || relTop > height) {
          if (!state.isHovered && Math.random() < dt * 1.4) {
            addSnowAt(state, Math.random() * rect.width, 0.9);
          }
          refillSnow(state, dt * 0.5, now);
          relaxSnow(state);
          if (state.dirty) {
            drawCardAccumulatedSnow(state);
            state.dirty = false;
          }
          continue;
        }

        refillSnow(state, dt, now);
        relaxSnow(state);
        if (state.dirty) {
          drawCardAccumulatedSnow(state);
          state.dirty = false;
        }
        visibleCards.push({
          left: relLeft,
          top: relTop,
          width: rect.width,
          right: relRight,
          state,
        });
      }

      const visibleRects = visibleCards.map((c) => ({ left: c.left, width: c.width }));

      // Update & draw falling snowflakes
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.prevY = f.y;
        f.y += f.speedY * dt;
        f.rot += f.rotSpeed * dt;
        const swayX = f.x + Math.sin(elapsed * f.swayFreq + f.phase) * f.swayAmp;

        // Check collision with visible top-3 cards
        let landed = false;
        if (f.canLand && f.y > headerBottom) {
          for (let c = 0; c < visibleCards.length; c++) {
            const card = visibleCards[c];
            if (swayX < card.left + 2 || swayX > card.right - 2) continue;

            const localX = swayX - card.left;
            if (
              card.state.lastSwipeX !== null &&
              now - card.state.lastSwipeAt < 650 &&
              Math.abs(localX - card.state.lastSwipeX) < 26
            ) {
              continue;
            }
            const binIdx = Math.min(
              card.state.bins.length - 1,
              Math.max(0, Math.round((localX / card.width) * (card.state.bins.length - 1)))
            );
            const surfaceY =
              cardTopEdgeY(localX, card.top, card.width, card.state.radius, card.state.exponent) -
              card.state.bins[binIdx];

            if (f.prevY <= surfaceY + 4 && f.y >= surfaceY - 1) {
              addSnowAt(card.state, localX, 2.1 + f.radius * 0.4);
              if (card.state.dirty) {
                drawCardAccumulatedSnow(card.state);
                card.state.dirty = false;
              }
              puffs.push({
                x: swayX,
                y: surfaceY,
                radius: f.radius * 1.4,
                age: 0,
                maxAge: 0.28,
              });
              flakes[i] = createFlake(width, height, false, visibleRects);
              landed = true;
              break;
            }
          }
        }
        if (landed) continue;

        if (f.y > height + 14) {
          flakes[i] = createFlake(width, height, false, visibleRects);
          continue;
        }

        if (f.isCrystal) {
          drawCrystal(ctx, swayX, f.y, f.radius, f.rot, f.opacity);
        } else {
          const grad = ctx.createRadialGradient(swayX, f.y, 0, swayX, f.y, f.radius);
          grad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, f.opacity + 0.1)})`);
          grad.addColorStop(0.55, `rgba(147, 197, 253, ${f.opacity * 0.92})`);
          grad.addColorStop(1, 'rgba(59, 130, 246, 0)');

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(swayX, f.y, f.radius, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = `rgba(59, 130, 246, ${f.opacity * 0.16})`;
          ctx.lineWidth = 0.55;
          ctx.stroke();
        }
      }

      // Draw tiny impact puffs where snowflakes land on cards
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.age += dt;
        if (p.age >= p.maxAge) {
          puffs.splice(i, 1);
          continue;
        }
        const t = p.age / p.maxAge;
        const r = p.radius * (1 + t * 0.7);
        const alpha = (1 - t) * 0.36;
        ctx.fillStyle = `rgba(186, 230, 253, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw soft glowing snow splash droplets kicked up when swiping snow off a card
      for (let i = splashes.length - 1; i >= 0; i--) {
        const sp = splashes[i];
        sp.age += dt;
        if (sp.age >= sp.maxAge) {
          splashes.splice(i, 1);
          continue;
        }
        sp.vy += 240 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        const t = sp.age / sp.maxAge;
        const alpha = (1 - t) * 0.9;
        const r = sp.radius * (1 - t * 0.25);
        const grad = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, r);
        grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
        grad.addColorStop(0.55, `rgba(219, 234, 254, ${alpha * 0.75})`);
        grad.addColorStop(1, 'rgba(191, 219, 254, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      animId = window.requestAnimationFrame(tick);
    };

    animId = window.requestAnimationFrame(tick);

    const swipeCardSnow = (card: HTMLElement, clientX: number, clientY: number) => {
      const state = cardStates.get(card);
      if (!state) return;

      const rect = card.getBoundingClientRect();
      const localX = clientX - rect.left;
      const localY = clientY - rect.top;

      // Only swipe snow when the cursor is over the top snow-cap zone
      if (localY < -14 || localY > 28) {
        state.lastSwipeX = null;
        return;
      }

      const prevX = state.lastSwipeX ?? localX;
      const dx = localX - prevX;
      const steps = Math.max(1, Math.ceil(Math.abs(dx) / 10));
      let totalRemoved = 0;

      for (let s = 1; s <= steps; s++) {
        const sx = prevX + (dx * s) / steps;
        totalRemoved += clearSnowAt(state, sx, 22);
      }
      state.lastSwipeX = localX;
      state.lastSwipeAt = performance.now();

      if (totalRemoved > 0.08) {
        const canvasRect = canvas.getBoundingClientRect();
        const originX = clientX - canvasRect.left;
        const originY =
          cardTopEdgeY(localX, rect.top - canvasRect.top, rect.width, state.radius, state.exponent) - 2;
        const burstCount = Math.min(10, Math.max(4, Math.round(totalRemoved * 0.55)));
        const dirBias = Math.max(-130, Math.min(130, dx * 6));

        for (let k = 0; k < burstCount; k++) {
          splashes.push({
            x: originX + (Math.random() - 0.5) * 16,
            y: originY + (Math.random() - 0.5) * 6,
            vx: dirBias + (Math.random() - 0.5) * 110,
            vy: -(45 + Math.random() * 85),
            radius: 2.4 + Math.random() * 3.0,
            age: 0,
            maxAge: 0.45 + Math.random() * 0.25,
          });
        }
      }
    };

    const handleMouseOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const card = target?.closest?.('[data-winter-top-card]') as HTMLElement | null;
      if (!card) return;
      const related = e.relatedTarget as HTMLElement | null;
      if (related && card.contains(related)) return;

      const state = cardStates.get(card);
      if (!state) return;
      state.isHovered = true;
      state.lastSwipeX = null;
      swipeCardSnow(card, e.clientX, e.clientY);
    };

    const handleMouseMove = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const card = target?.closest?.('[data-winter-top-card]') as HTMLElement | null;
      if (!card) return;
      const state = cardStates.get(card);
      if (!state) return;
      state.isHovered = true;
      swipeCardSnow(card, e.clientX, e.clientY);
    };

    const handleMouseOut = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const card = target?.closest?.('[data-winter-top-card]') as HTMLElement | null;
      if (!card) return;
      const related = e.relatedTarget as HTMLElement | null;
      if (related && card.contains(related)) return;
      const state = cardStates.get(card);
      if (state) {
        state.isHovered = false;
        state.lastSwipeX = null;
      }
    };

    document.addEventListener('mouseover', handleMouseOver);
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseout', handleMouseOut);

    const handleResize = () => initSize();
    const handleMotionChange = () => {
      if (motionQuery.matches) {
        window.cancelAnimationFrame(animId);
        ctx.clearRect(0, 0, width, height);
        removeAllCapCanvases();
      }
    };

    window.addEventListener('resize', handleResize);
    window.visualViewport?.addEventListener('resize', handleResize);
    motionQuery.addEventListener('change', handleMotionChange);

    return () => {
      window.cancelAnimationFrame(animId);
      observer.disconnect();
      if (mutationTimer !== null) window.clearTimeout(mutationTimer);
      document.removeEventListener('mouseover', handleMouseOver);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseout', handleMouseOut);
      window.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('resize', handleResize);
      motionQuery.removeEventListener('change', handleMotionChange);
      removeAllCapCanvases();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[25] h-full w-full"
    />
  );
};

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

interface CardSnowState {
  bins: Float32Array;
  width: number;
  radius: number;
  noiseOffsets: Float32Array;
}

const BIN_WIDTH = 4;
const MAX_SNOW_HEIGHT = 8.5;

function cardTopEdgeY(localX: number, cardTop: number, width: number, r: number): number {
  if (r <= 0) return cardTop;
  if (localX < r) {
    const dx = r - localX;
    return cardTop + r - Math.sqrt(Math.max(0, r * r - dx * dx));
  }
  if (localX > width - r) {
    const dx = localX - (width - r);
    return cardTop + r - Math.sqrt(Math.max(0, r * r - dx * dx));
  }
  return cardTop;
}

function cornerSlopeFactor(localX: number, width: number, r: number): number {
  if (r <= 0) return 1;
  if (localX < r) {
    // Cosine of angle from top tangent: 0 at vertical edge, 1 at flat top
    const sinA = Math.min(1, Math.max(0, (r - localX) / r));
    return Math.sqrt(Math.max(0, 1 - sinA * sinA));
  }
  if (localX > width - r) {
    const sinA = Math.min(1, Math.max(0, (localX - (width - r)) / r));
    return Math.sqrt(Math.max(0, 1 - sinA * sinA));
  }
  return 1;
}

function buildCardSnowState(width: number, radius: number): CardSnowState {
  const count = Math.max(8, Math.ceil(width / BIN_WIDTH) + 1);
  const noiseOffsets = new Float32Array(count);
  const p1 = Math.random() * Math.PI * 2;
  const p2 = Math.random() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    const t = i / count;
    // Gentle organic drift variation across the card width
    noiseOffsets[i] =
      0.72 +
      0.18 * Math.sin(t * Math.PI * 5 + p1) +
      0.1 * Math.cos(t * Math.PI * 11 + p2);
  }
  return {
    bins: new Float32Array(count),
    width,
    radius,
    noiseOffsets,
  };
}

function addSnowAt(state: CardSnowState, localX: number, amount: number) {
  const { bins, width, radius, noiseOffsets } = state;
  const n = bins.length;
  const centerIdx = Math.round((localX / width) * (n - 1));
  const weights = [0.22, 0.58, 1.0, 0.58, 0.22];

  for (let offset = -2; offset <= 2; offset++) {
    const idx = centerIdx + offset;
    if (idx <= 0 || idx >= n - 1) continue;
    const xPos = (idx / (n - 1)) * width;
    const maxH = MAX_SNOW_HEIGHT * cornerSlopeFactor(xPos, width, radius) * noiseOffsets[idx];
    bins[idx] = Math.min(maxH, bins[idx] + amount * weights[offset + 2]);
  }
}

function relaxSnow(state: CardSnowState) {
  const { bins, width, radius, noiseOffsets } = state;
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
      }

      const dRight = bins[i] - bins[i + 1];
      if (dRight > maxSlope) {
        const flow = (dRight - maxSlope) * 0.28;
        bins[i] -= flow;
        if (i + 1 < n - 1) bins[i + 1] += flow;
      }

      const xPos = (i / (n - 1)) * width;
      const cap = MAX_SNOW_HEIGHT * cornerSlopeFactor(xPos, width, radius) * noiseOffsets[i];
      if (bins[i] > cap) bins[i] = cap;
    }
  }
  bins[0] = 0;
  bins[n - 1] = 0;
}

function createFlake(
  width: number,
  height: number,
  startRandomY: boolean,
  cardRects: DOMRect[]
): Flake {
  const isCrystal = Math.random() < 0.22;
  const radius = isCrystal ? 2.8 + Math.random() * 2.2 : 2.0 + Math.random() * 2.4;
  const canLand = Math.random() < 0.68;

  // Bias ~45% of newly spawned landing flakes over visible top-3 card columns
  let x = Math.random() * width;
  if (canLand && cardRects.length > 0 && Math.random() < 0.45) {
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
    speedY: 36 + Math.random() * 44,
    swayAmp: 6 + Math.random() * 14,
    swayFreq: 0.55 + Math.random() * 0.85,
    phase: Math.random() * Math.PI * 2,
    opacity: 0.58 + Math.random() * 0.34,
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
  ctx.strokeStyle = `rgba(59, 130, 246, ${opacity * 0.72})`;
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

function drawCardAccumulatedSnow(
  ctx: CanvasRenderingContext2D,
  rect: DOMRect,
  state: CardSnowState
) {
  const { bins, width, radius } = state;
  const n = bins.length;
  if (n < 4) return;

  let maxH = 0;
  for (let i = 0; i < n; i++) {
    if (bins[i] > maxH) maxH = bins[i];
  }
  if (maxH < 0.25) return;

  const topPts: Array<{ x: number; y: number }> = [];
  const botPts: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < n; i++) {
    const localX = (i / (n - 1)) * width;
    const screenX = rect.left + localX;
    const edgeY = cardTopEdgeY(localX, rect.top, width, radius);
    const h = bins[i];
    const slope = cornerSlopeFactor(localX, width, radius);
    // Subtle tuck onto the 1px border so the drift hugs the card seamlessly
    const tuck = Math.min(1.6, h * 0.28) * slope;

    topPts.push({ x: screenX, y: edgeY - h });
    botPts.push({ x: screenX, y: edgeY + tuck });
  }

  // Subtle frost wash inside the top edge of the card proportional to snow depth
  const frostAlpha = Math.min(0.26, (maxH / MAX_SNOW_HEIGHT) * 0.26);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(rect.left + 1, rect.top + 1, width - 2, Math.min(26, rect.height - 2), [
    Math.max(0, radius - 1),
    Math.max(0, radius - 1),
    0,
    0,
  ]);
  const innerFrost = ctx.createLinearGradient(0, rect.top, 0, rect.top + 26);
  innerFrost.addColorStop(0, `rgba(186, 230, 253, ${frostAlpha})`);
  innerFrost.addColorStop(1, 'rgba(186, 230, 253, 0)');
  ctx.fillStyle = innerFrost;
  ctx.fill();
  ctx.restore();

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

  const snowGrad = ctx.createLinearGradient(0, rect.top - maxH, 0, rect.top + 2);
  snowGrad.addColorStop(0, '#FFFFFF');
  snowGrad.addColorStop(0.55, '#F0F9FF');
  snowGrad.addColorStop(1, '#DBEAFE');

  ctx.shadowColor = 'rgba(37, 99, 235, 0.16)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 1.5;
  ctx.fillStyle = snowGrad;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(96, 165, 250, 0.72)';
  ctx.lineWidth = 1.1;
  ctx.lineJoin = 'round';
  ctx.stroke();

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
    Boolean(document.getElementById('admin-accept-page'))
  );
};

/**
 * Full-page December snowfall canvas that interacts with Top 3 leaderboard cards:
 * snowflakes physically land on the top contour of `[data-winter-top-card]` elements
 * and dynamically accumulate along their exact rounded-corner card shape.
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

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let flakes: Flake[] = [];
    const puffs: ImpactPuff[] = [];
    const cardStates = new WeakMap<HTMLElement, CardSnowState>();
    let cachedCards: HTMLElement[] = [];
    let animId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let mutationTimer: number | null = null;

    const refreshCardList = () => {
      cachedCards = Array.from(document.querySelectorAll<HTMLElement>('[data-winter-top-card]'));
    };

    const getVisibleCardRects = (): Array<{ el: HTMLElement; rect: DOMRect; radius: number }> => {
      const result: Array<{ el: HTMLElement; rect: DOMRect; radius: number }> = [];
      for (const el of cachedCards) {
        if (!el.isConnected) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;
        if (rect.bottom < -20 || rect.top > height + 20) continue;
        const style = window.getComputedStyle(el);
        const r = Math.min(
          parseFloat(style.borderTopLeftRadius) || 16,
          rect.width * 0.5,
          rect.height * 0.5
        );
        result.push({ el, rect, radius: r });
      }
      return result;
    };

    const initSize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      refreshCardList();
      const visibleRects = getVisibleCardRects().map((c) => c.rect);
      const targetCount = width < 640 ? 52 : width < 1280 ? 80 : 108;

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
    observer.observe(document.body, { childList: true, subtree: true });

    const tick = (now: number) => {
      if (document.hidden || isSnowDisabled()) {
        if (isSnowDisabled()) {
          ctx.clearRect(0, 0, width, height);
        }
        lastTime = now;
        animId = window.requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      ctx.clearRect(0, 0, width, height);

      const headerEl = document.getElementById('main-header');
      const headerBottom = headerEl ? headerEl.getBoundingClientRect().bottom : 0;

      // Sync snow state for all tracked top-3 cards (including off-screen trickle)
      const visibleCards: Array<{ el: HTMLElement; rect: DOMRect; state: CardSnowState }> = [];
      for (const el of cachedCards) {
        if (!el.isConnected) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;

        let state = cardStates.get(el);
        const radius = Math.min(
          parseFloat(window.getComputedStyle(el).borderTopLeftRadius) || 16,
          rect.width * 0.5,
          rect.height * 0.5
        );

        if (!state || Math.abs(state.width - rect.width) > 2) {
          state = buildCardSnowState(rect.width, radius);
          cardStates.set(el, state);
        } else {
          state.radius = radius;
        }

        // Gentle background accumulation if card is off-screen below/above viewport
        if (rect.bottom < 0 || rect.top > height) {
          if (Math.random() < dt * 3.5) {
            addSnowAt(state, Math.random() * rect.width, 1.3);
          }
          relaxSnow(state);
          continue;
        }

        relaxSnow(state);
        visibleCards.push({ el, rect, state });
      }

      // Draw accumulated snow clipped below sticky header so it never shows through header translucency
      if (visibleCards.length > 0) {
        ctx.save();
        if (headerBottom > 0) {
          ctx.beginPath();
          ctx.rect(0, headerBottom, width, Math.max(0, height - headerBottom));
          ctx.clip();
        }
        for (const vc of visibleCards) {
          drawCardAccumulatedSnow(ctx, vc.rect, vc.state);
        }
        ctx.restore();
      }

      const visibleRects = visibleCards.map((c) => c.rect);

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
            const { rect, state } = visibleCards[c];
            if (swayX < rect.left + 2 || swayX > rect.right - 2) continue;

            const localX = swayX - rect.left;
            const binIdx = Math.min(
              state.bins.length - 1,
              Math.max(0, Math.round((localX / rect.width) * (state.bins.length - 1)))
            );
            const surfaceY =
              cardTopEdgeY(localX, rect.top, rect.width, state.radius) - state.bins[binIdx];

            if (f.prevY <= surfaceY + 4 && f.y >= surfaceY - 1) {
              addSnowAt(state, localX, 1.45 + f.radius * 0.28);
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

          ctx.strokeStyle = `rgba(59, 130, 246, ${f.opacity * 0.28})`;
          ctx.lineWidth = 0.65;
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
        const r = p.radius * (1 + t * 0.9);
        const alpha = (1 - t) * 0.65;
        ctx.fillStyle = `rgba(186, 230, 253, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      animId = window.requestAnimationFrame(tick);
    };

    animId = window.requestAnimationFrame(tick);

    const handleResize = () => initSize();
    const handleMotionChange = () => {
      if (motionQuery.matches) {
        window.cancelAnimationFrame(animId);
        ctx.clearRect(0, 0, width, height);
      }
    };

    window.addEventListener('resize', handleResize);
    motionQuery.addEventListener('change', handleMotionChange);

    return () => {
      window.cancelAnimationFrame(animId);
      observer.disconnect();
      if (mutationTimer !== null) window.clearTimeout(mutationTimer);
      window.removeEventListener('resize', handleResize);
      motionQuery.removeEventListener('change', handleMotionChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[25]"
    />
  );
};

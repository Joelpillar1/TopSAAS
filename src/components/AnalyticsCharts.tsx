import React, { useId, useState } from 'react';

export interface DualAxisPoint {
  shortLabel: string;
  tooltipLabel: string;
  bar: number;
  line: number;
}

export interface MiniPoint {
  label: string;
  value: number;
}

const fmt = (value: number) => value.toLocaleString('en-US');

const Tooltip: React.FC<{ leftPct: number; children: React.ReactNode }> = ({
  leftPct,
  children,
}) => (
  <div
    className="pointer-events-none absolute -top-7 z-20 -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink-950 px-2 py-1 text-[10px] font-semibold text-white shadow-lg"
    style={{ left: `${Math.max(14, Math.min(86, leftPct))}%` }}
  >
    {children}
  </div>
);

/** Interactive sparkline: hover or drag to read each point. */
export const AreaSparkline: React.FC<{ data: MiniPoint[]; unit: string }> = ({ data, unit }) => {
  const gradId = useId();
  const [active, setActive] = useState<number | null>(null);
  const width = 140;
  const height = 40;
  const values = data.length > 0 ? data : [{ label: '', value: 0 }];
  const max = Math.max(1, ...values.map((p) => p.value));
  const points = values.map((pt, idx) => ({
    x: (idx / Math.max(1, values.length - 1)) * width,
    y: height - 4 - (pt.value / max) * (height - 10),
  }));

  let lineD = `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    lineD += ` C ${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  const areaD = `${lineD} L ${last.x.toFixed(1)},${height} L 0,${height} Z`;

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setActive(Math.min(values.length - 1, Math.max(0, Math.round(pct * (values.length - 1)))));
  };
  const handleLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    setActive(null);
  };

  const activePoint = active !== null ? points[active] : null;

  return (
    <div
      className="relative cursor-crosshair touch-pan-y"
      onPointerMove={handleMove}
      onPointerDown={handleMove}
      onPointerLeave={handleLeave}
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="h-10 w-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`spark-${gradId}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaD} fill={`url(#spark-${gradId})`} />
        <path
          d={lineD}
          fill="none"
          stroke="#2563eb"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {activePoint && active !== null && (
        <>
          <span
            className="pointer-events-none absolute bottom-0 top-0 w-px bg-blue-300"
            style={{ left: `${(activePoint.x / width) * 100}%` }}
          />
          <span
            className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#2563eb] shadow-2xs"
            style={{
              left: `${(activePoint.x / width) * 100}%`,
              top: `${(activePoint.y / height) * 100}%`,
            }}
          />
          <Tooltip leftPct={(activePoint.x / width) * 100}>
            <span className="text-neutral-300">{values[active].label}</span>
            {' · '}
            <span className="font-mono-num font-bold">
              {fmt(values[active].value)} {unit}
            </span>
          </Tooltip>
        </>
      )}
    </div>
  );
};

/** Interactive mini bar chart: hover or drag to read each bar. */
export const MiniBars: React.FC<{ data: MiniPoint[]; unit: string }> = ({ data, unit }) => {
  const [active, setActive] = useState<number | null>(null);
  const values = data.length > 0 ? data : [{ label: '', value: 0 }];
  const max = Math.max(1, ...values.map((p) => p.value));

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setActive(Math.min(values.length - 1, Math.max(0, Math.floor(pct * values.length))));
  };
  const handleLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    setActive(null);
  };

  return (
    <div
      className="relative cursor-crosshair touch-pan-y"
      onPointerMove={handleMove}
      onPointerDown={handleMove}
      onPointerLeave={handleLeave}
    >
      <div className="flex h-10 items-end gap-[3px]">
        {values.map((pt, idx) => (
          <span
            key={idx}
            className={`flex-1 rounded-[3px] transition-colors ${
              pt.value === 0
                ? 'bg-neutral-100'
                : idx === active
                  ? 'bg-blue-gradient'
                  : idx === values.length - 1
                    ? 'bg-ink-900'
                    : 'bg-neutral-300'
            }`}
            style={{ height: pt.value === 0 ? '3px' : `${Math.max(10, (pt.value / max) * 100)}%` }}
          />
        ))}
      </div>
      {active !== null && values[active] && (
        <Tooltip leftPct={((active + 0.5) / values.length) * 100}>
          <span className="text-neutral-300">{values[active].label}</span>
          {' · '}
          <span className="font-mono-num font-bold">
            {fmt(values[active].value)} {unit}
          </span>
        </Tooltip>
      )}
    </div>
  );
};

/** Comment dots: one dot per comment (first 50 shown, extra count beside the grid). */
export const CommentDots: React.FC<{ count: number }> = ({ count }) => {
  const [hover, setHover] = useState(false);
  const slots = 50;
  const shown = Math.max(0, Math.min(slots, count));
  return (
    <div
      className="relative flex h-10 w-max items-center gap-2"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <div className="grid grid-cols-10 content-center gap-[5px]">
        {Array.from({ length: slots }, (_, idx) => (
          <span
            key={idx}
            className={`h-[5px] w-[5px] rounded-full ${idx < shown ? 'bg-ink-800' : 'bg-neutral-200'}`}
          />
        ))}
      </div>
      {count > slots && (
        <span className="font-mono-num text-[10px] font-bold text-neutral-500">+{count - slots}</span>
      )}
      {hover && (
        <Tooltip leftPct={50}>
          <span className="font-mono-num font-bold">
            {fmt(count)} {count === 1 ? 'comment' : 'comments'}
          </span>
        </Tooltip>
      )}
    </div>
  );
};

/** Rank bar: shows how many listed products this launch is ahead of. */
export const RankBar: React.FC<{ rank: number; total: number }> = ({ rank, total }) => {
  const [hover, setHover] = useState(false);
  const segments = 24;
  const safeTotal = Math.max(1, total);
  const share = Math.max(0, Math.min(1, 1 - (rank - 1) / safeTotal));
  const filled = total > 0 ? Math.max(1, Math.round(share * segments)) : 0;
  const topPercent = total > 0 ? (rank / total) * 100 : 100;
  const topLabel = topPercent < 0.1 ? '<0.1%' : `${topPercent < 10 ? topPercent.toFixed(1) : Math.round(topPercent)}%`;
  return (
    <div
      className="relative flex h-10 cursor-default items-center gap-1"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      {Array.from({ length: segments }, (_, idx) => (
        <span
          key={idx}
          className={`h-6 flex-1 rounded-[2px] ${idx < filled ? 'bg-ink-800' : 'bg-neutral-200'}`}
        />
      ))}
      {hover && (
        <Tooltip leftPct={50}>
          <span className="font-mono-num font-bold">
            #{fmt(rank)} of {fmt(total)}
          </span>
          {' · '}
          <span className="text-neutral-300">top {topLabel}</span>
        </Tooltip>
      )}
    </div>
  );
};

/** KPI card: icon, label, value with a gray suffix, and an interactive mini visual. */
export const KpiTile: React.FC<{
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  suffix?: string;
  children?: React.ReactNode;
}> = ({ icon: Icon, label, value, suffix, children }) => (
  <div className="flex flex-col rounded-2xl border border-neutral-200 bg-surface p-4 shadow-2xs transition-colors hover:border-neutral-300">
    <div className="flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-700">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-neutral-500">{label}</p>
        <p className="mt-1 flex flex-wrap items-baseline gap-1">
          <span className="font-mono-num text-2xl font-black leading-none tracking-tight text-neutral-950">
            {value}
          </span>
          {suffix && <span className="text-xs font-medium text-neutral-400">{suffix}</span>}
        </p>
      </div>
    </div>
    {children && <div className="mt-3">{children}</div>}
  </div>
);

/** Combined bar and line chart with dual axes, pointer tracking and floating tooltip. */
export const DualAxisChart: React.FC<{
  points: DualAxisPoint[];
  barName: string;
  lineName: string;
  emptyMessage?: string;
}> = ({ points, barName, lineName, emptyMessage }) => {
  const [hovered, setHovered] = useState<number | null>(null);
  const n = points.length;
  const barMax = Math.max(1, ...points.map((p) => p.bar));
  const lineMax = Math.max(1, ...points.map((p) => p.line));
  const barTicks = [barMax, Math.round(barMax * 0.66), Math.round(barMax * 0.33), 0];
  const lineTicks = [lineMax, Math.round(lineMax * 0.66), Math.round(lineMax * 0.33), 0];
  const tickStep = Math.max(1, Math.ceil(n / 6));
  const isEmpty = points.every((p) => p.bar === 0 && p.line === 0);

  const handlePointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (n === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = Math.max(0, Math.min(0.9999, (e.clientX - rect.left) / rect.width));
    setHovered(Math.min(n - 1, Math.floor(pct * n)));
  };
  const handleLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    setHovered(null);
  };

  const clampY = (y: number) => Math.min(98, Math.max(2, y));
  const linePoints = points.map((p, i) => ({
    x: ((i + 0.5) / Math.max(1, n)) * 100,
    y: clampY(100 - (p.line / lineMax) * 100),
  }));

  let lineD = '';
  if (linePoints.length > 0) {
    lineD = `M ${linePoints[0].x.toFixed(2)} ${linePoints[0].y.toFixed(2)}`;
    for (let i = 0; i < linePoints.length - 1; i++) {
      const p0 = linePoints[i - 1] || linePoints[i];
      const p1 = linePoints[i];
      const p2 = linePoints[i + 1];
      const p3 = linePoints[i + 2] || p2;
      const c1x = p1.x + (p2.x - p0.x) / 6;
      const c1y = p1.y + (p2.y - p0.y) / 6;
      const c2x = p2.x - (p3.x - p1.x) / 6;
      const c2y = p2.y - (p3.y - p1.y) / 6;
      lineD += ` C ${c1x.toFixed(2)} ${clampY(c1y).toFixed(2)}, ${c2x.toFixed(2)} ${clampY(c2y).toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
    }
  }

  const dotIndexes = Array.from(new Set([hovered, n - 1])).filter(
    (idx): idx is number => idx !== null && idx >= 0 && idx < n
  );
  const tooltipPoint = hovered !== null ? points[hovered] : null;

  return (
    <div className="flex gap-3">
      {/* Left axis: bars */}
      <div className="flex h-52 w-9 shrink-0 select-none flex-col justify-between text-right text-[10px] font-mono-num text-neutral-400">
        {barTicks.map((t, i) => (
          <span key={i} className="leading-none">
            {fmt(t)}
          </span>
        ))}
      </div>

      <div className="relative min-w-0 flex-1">
        <div
          className="relative h-52 cursor-crosshair touch-pan-y"
          onPointerMove={handlePointer}
          onPointerDown={handlePointer}
          onPointerLeave={handleLeave}
        >
          {/* Bars */}
          <div className="absolute inset-0 flex items-end gap-[3px]">
            {points.map((p, idx) => {
              const isLast = idx === n - 1;
              const isHover = hovered === idx;
              return (
                <div key={idx} className="flex h-full flex-1 items-end">
                  <div
                    className={`w-full rounded-t-[4px] transition-colors ${
                      p.bar === 0
                        ? 'h-[2px] bg-neutral-100'
                        : isHover
                          ? 'bg-blue-gradient'
                          : isLast
                            ? 'bg-ink-900'
                            : 'bg-neutral-200'
                    }`}
                    style={p.bar > 0 ? { height: `${Math.max(3, (p.bar / barMax) * 100)}%` } : undefined}
                  />
                </div>
              );
            })}
          </div>

          {/* Line */}
          {!isEmpty && lineD && (
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d={lineD}
                fill="none"
                stroke="#2563eb"
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}

          {/* Line dots: latest and hovered point */}
          {!isEmpty && (
            <div className="pointer-events-none absolute inset-0">
              {dotIndexes.map((idx) => (
                <span
                  key={idx}
                  className={`absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${
                    idx === hovered ? 'border-[#1d4ed8] bg-[#2563eb]' : 'border-[#2563eb] bg-surface shadow-2xs'
                  }`}
                  style={{
                    left: `${((idx + 0.5) / n) * 100}%`,
                    top: `${clampY(100 - (points[idx].line / lineMax) * 100)}%`,
                  }}
                />
              ))}
            </div>
          )}

          {isEmpty && emptyMessage && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="px-3 text-center text-xs text-neutral-400">{emptyMessage}</span>
            </div>
          )}

          {/* Tooltip */}
          {tooltipPoint && (
            <div
              className={`pointer-events-none absolute top-2 z-20 w-max max-w-[200px] rounded-xl border border-neutral-200 bg-surface/95 px-3 py-2 shadow-lg backdrop-blur ${
                hovered! > n / 2 ? 'right-2' : 'left-2'
              }`}
            >
              <p className="text-[11px] font-bold text-neutral-900">{tooltipPoint.tooltipLabel}</p>
              <div className="mt-1.5 space-y-1">
                <div className="flex items-center justify-between gap-4 text-[11px]">
                  <span className="flex items-center gap-1.5 text-neutral-500">
                    <span className="h-2 w-2 rounded-[2px] bg-neutral-300" />
                    {barName}
                  </span>
                  <span className="font-mono-num font-bold text-neutral-950">{fmt(tooltipPoint.bar)}</span>
                </div>
                <div className="flex items-center justify-between gap-4 text-[11px]">
                  <span className="flex items-center gap-1.5 text-neutral-500">
                    <span className="h-2 w-2 rounded-full bg-[#2563eb]" />
                    {lineName}
                  </span>
                  <span className="font-mono-num font-bold text-neutral-950">{fmt(tooltipPoint.line)}</span>
                </div>
              </div>
            </div>
          )}

          <div className="pointer-events-none absolute inset-x-0 bottom-0 border-t border-neutral-200/80" />
        </div>

        {/* X labels */}
        <div className="mt-1.5 flex gap-[3px]">
          {points.map((p, idx) => (
            <span
              key={idx}
              className="flex-1 whitespace-nowrap text-center text-[10px] font-mono-num text-neutral-400"
            >
              {idx % tickStep === 0 || idx === n - 1 ? p.shortLabel : ''}
            </span>
          ))}
        </div>
      </div>

      {/* Right axis: line */}
      <div className="flex h-52 w-8 shrink-0 select-none flex-col justify-between text-left text-[10px] font-mono-num text-neutral-400">
        {lineTicks.map((t, i) => (
          <span key={i} className="leading-none">
            {fmt(t)}
          </span>
        ))}
      </div>
    </div>
  );
};

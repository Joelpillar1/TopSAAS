import { type CSSProperties, type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue } from "framer-motion";
import "./StackedBars.css";

/* ══ Stacked bars ═════════════════════════════════════════
   One stacked column per bucket (day or week) and a ring that runs
   along the row. The column under the pointer gets a ring round its
   whole stack, the rest step back, and one tooltip glides beside it
   on a spring with the date, the total and what made it up.

   Every segment is its own box: height and offset come from the data,
   and both ease a beat after the segment on the left. */

export interface StackedBarSeries {
  key: string;
  label: string;
  color: string;
}

export interface StackedBarPoint {
  /** Short label for the axis, e.g. "Dec 1" */
  label: string;
  /** Full label in the tooltip, e.g. "Tue, Dec 1" */
  caption: string;
  values: Record<string, number>;
}

const SEG_GAP = 2;
const LIFT = 2; // air between the baseline and the stack
const TIP_W = 148;
const SPRING = { type: "spring" as const, stiffness: 380, damping: 34 };

const fmt = (v: number) => Math.round(v).toLocaleString("en-US");

export function StackedBars({
  series,
  points,
  gap = 6,
  height = 120,
  unit = "events",
}: {
  series: StackedBarSeries[];
  points: StackedBarPoint[];
  gap?: number;
  height?: number;
  unit?: string;
}) {
  const [seen, setSeen] = useState(false);
  const [at, setAt] = useState<number | null>(null);
  const [cw, setCw] = useState(0);
  const root = useRef<HTMLDivElement | null>(null);
  const plot = useRef<HTMLDivElement | null>(null);

  /* grow in once, the first time the chart is on screen */
  useEffect(() => {
    const el = root.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === "undefined") {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.3 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);

  /* the plot is as wide as the card, so measure it */
  useEffect(() => {
    const el = plot.current;
    if (!el) return;
    const measure = () => setCw(el.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* a new range or a hidden series moves the columns: drop the pointer */
  useEffect(() => {
    setAt(null);
  }, [points.length, series.length]);

  const n = Math.max(1, points.length);
  const g = n > 1 ? Math.max(1, Math.min(gap, (cw - 3 * n) / (n - 1))) : 0;
  const bw = Math.max(0, (cw - g * (n - 1)) / n);
  const radius = Math.min(2.5, bw / 2);

  const totals = points.map((point) =>
    series.reduce((sum, entry) => sum + (point.values[entry.key] ?? 0), 0)
  );
  const maxT = Math.max(1, ...totals);
  const scale = (height - LIFT - 2 - SEG_GAP * Math.max(0, series.length - 1)) / maxT;

  const layout = points.map((point) => {
    let y = 0;
    const segs = series.map((entry) => {
      const v = point.values[entry.key] ?? 0;
      const h = v > 0 ? Math.max(2, v * scale) : 0;
      const seg = { bottom: y, h };
      if (h > 0) y += h + SEG_GAP;
      return seg;
    });
    return { segs, top: Math.max(0, y - (y > 0 ? SEG_GAP : 0)) };
  });

  const total = totals.reduce((sum, v) => sum + v, 0);

  /* the headline pops in on a change: each character is keyed by a
     generation, so a new total is new elements and each plays one
     short entrance, left to right */
  const [gen, setGen] = useState(0);
  const last = useRef(total);
  useEffect(() => {
    if (last.current === total) return;
    last.current = total;
    setGen((value) => value + 1);
  }, [total]);

  /* ring and tooltip: placed at once when they appear, glide after */
  const ringX = useMotionValue(0);
  const ringY = useMotionValue(0);
  const ringH = useMotionValue(0);
  const tipX = useMotionValue(0);
  const was = useRef<number | null>(null);
  const stackKey = totals.join(",");
  useEffect(() => {
    if (at === null || at >= n) {
      was.current = null;
      return;
    }
    const up = seen ? layout[at].top : 0;
    const left = at * (bw + g);
    const x = left - 3;
    const y = height - 1 - LIFT - up - 2;
    const h = up + LIFT + 8;
    /* beside the column: right while it fits there, else left */
    const right = left + bw + 8;
    const tx =
      right + TIP_W <= cw || left - 8 - TIP_W < 0
        ? Math.max(0, Math.min(cw - TIP_W, right))
        : Math.max(0, left - 8 - TIP_W);
    const go = (mv: typeof ringX, v: number) => {
      if (was.current === null) mv.set(v);
      else animate(mv, v, SPRING);
    };
    go(ringX, x);
    go(ringY, y);
    go(ringH, h);
    go(tipX, tx);
    was.current = at;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, n, bw, g, seen, height, stackKey, cw]);

  const pick = (e: ReactPointerEvent) => {
    const box = plot.current?.getBoundingClientRect();
    if (!box || box.width === 0) return;
    const i = Math.floor(((e.clientX - box.left) / box.width) * n);
    setAt(Math.max(0, Math.min(n - 1, i)));
  };

  const cur = at !== null && at < n ? points[at] : null;

  return (
    <div
      ref={root}
      className="sb"
      data-scrub={cur ? "" : undefined}
      style={
        {
          "--sb-r": `${radius}px`,
          "--sb-rr": `${radius + 3}px`,
        } as CSSProperties
      }
    >
      <div className="sb-figure">
        <span className="sb-num" aria-label={fmt(total)}>
          {fmt(total)
            .split("")
            .map((ch, i) => (
              <span
                key={`${gen}-${i}`}
                className="sb-digit"
                data-pop={gen > 0 || undefined}
                style={{ "--i": i } as CSSProperties}
                aria-hidden
              >
                {ch}
              </span>
            ))}
        </span>
        <span className="sb-unit">{unit}</span>
      </div>

      <div
        ref={plot}
        className="sb-plot"
        style={{ height: height + 1 }}
        onPointerDown={(e) => {
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            /* scripted pointer */
          }
          pick(e);
        }}
        onPointerMove={pick}
        onPointerUp={(e) => {
          try {
            e.currentTarget.releasePointerCapture(e.pointerId);
          } catch {
            /* scripted pointer */
          }
          if (e.pointerType !== "mouse") setAt(null);
        }}
        onPointerCancel={() => setAt(null)}
        onPointerLeave={() => setAt(null)}
      >
        <span className="sb-base" style={{ top: height }} />
        {points.map((point, i) => (
          <div
            key={`${point.label}-${i}`}
            className="sb-col"
            data-on={at === i || undefined}
            style={{ left: i * (bw + g), width: bw, "--i": i } as CSSProperties}
          >
            {layout[i].segs.map((seg, k) => (
              <span
                key={series[k].key}
                className="sb-bar"
                style={
                  {
                    "--c": series[k].color,
                    bottom: 1 + LIFT + (seen ? seg.bottom : 0),
                    height: seen ? seg.h : 0,
                  } as CSSProperties
                }
              />
            ))}
          </div>
        ))}

        <motion.span
          className="sb-ring"
          aria-hidden
          style={{ x: ringX, y: ringY, height: ringH, width: bw + 6 }}
        />

        <motion.div className="sb-tip" style={{ x: tipX, width: TIP_W }} aria-hidden={!cur}>
          {cur && at !== null && (
            <>
              <div className="sb-tip-head">
                <span>{cur.caption}</span>
                <b>{fmt(totals[at])}</b>
              </div>
              {series.map((entry) => {
                const v = cur.values[entry.key] ?? 0;
                if (v <= 0) return null;
                return (
                  <div className="sb-tip-row" key={entry.key}>
                    <i style={{ "--c": entry.color } as CSSProperties} />
                    <span>{entry.label}</span>
                    <b>{fmt(v)}</b>
                  </div>
                );
              })}
            </>
          )}
        </motion.div>
      </div>

      <div className="sb-axis">
        <span>{points[0]?.label}</span>
        <span>{points[n - 1]?.label}</span>
      </div>
    </div>
  );
}

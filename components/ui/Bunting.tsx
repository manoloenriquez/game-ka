"use client";
import { motion } from "motion/react";

const COLORS = ["#FF6B2C", "#6A1FD0", "#C8F031", "#FF8FB8", "#FFC53D", "#7CC8FF"];

/**
 * Banderitas: one flag per person, colored in once they reply. This is the group's progress bar.
 */
export function Bunting({ total, filled, label, className }: { total: number; filled: number; label?: string; className?: string }) {
  const n = Math.max(total, 5);
  const W = 400;
  const sag = 26;
  const size = Math.min(34, (W - 24) / n - 5);
  const at = (i: number) => {
    const t = (i + 0.5) / n;
    return { x: 6 + (W - 12) * t, y: 8 + sag * 4 * t * (1 - t) };
  };
  return (
    <svg viewBox={`0 0 ${W} 84`} className={className} role="img" aria-label={label ?? `${filled} of ${total} replied`}>
      <path d={`M6 8Q${W / 2} ${8 + sag * 2} ${W - 6} 8`} fill="none" stroke="#2B0F3A" strokeWidth="3" strokeLinecap="round" />
      {Array.from({ length: n }, (_, i) => {
        const { x, y } = at(i);
        const d = `M${-size / 2} 0h${size}v${size * 0.85}l${-size / 2} ${size * 0.38}l${-size / 2} ${-size * 0.38}Z`;
        const on = i < filled;
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <g className={on ? "flag" : undefined} style={{ animationDelay: `${-i * 0.45}s` }}>
              {i < total && <path d={d} fill="#FFFBF2" stroke="#2B0F3A" strokeOpacity=".35" strokeWidth="2" strokeDasharray="4 4" />}
              {on && (
                <motion.path
                  d={d} fill={COLORS[i % COLORS.length]}
                  initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} style={{ originY: 0 }}
                  transition={{ type: "spring", duration: 0.6, bounce: 0.35, delay: Math.min(i * 0.05, 0.5) }}
                />
              )}
            </g>
          </g>
        );
      })}
    </svg>
  );
}

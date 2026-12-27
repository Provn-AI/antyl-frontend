"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
} from "recharts";
import { TrendingUp, TrendingDown } from "lucide-react";

interface HistoryItem {
  score: number;
  date: string;
}

interface Props {
  data: HistoryItem[];
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ value: number }>;
  label?: string;
}

// The line is Antyl coral. Numbers stay in ink; colour only sits on small
// markers beside them, so meaning never depends on colour alone.
const LINE = "#FF6B4D";

// Looks for the chart. Colours and font come from the Antyl UI kit, with fallbacks.
const SCORE_HISTORY_CSS = `
  .shc, .shc * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); }
  .shc { color: var(--ink, #1A1A1A); }

  .shc-stats { display: flex; align-items: stretch; gap: 0; margin-bottom: 22px; }
  .shc-stat { display: flex; flex-direction: column; gap: 3px; padding: 0 22px; animation: shcUp .45s cubic-bezier(.22, 1, .36, 1) backwards; }
  .shc-stat:first-child { padding-left: 0; }
  .shc-stat + .shc-stat { box-shadow: inset 1px 0 0 var(--gray2, #E8E4DF); }
  .shc-stat:nth-child(2) { animation-delay: .06s; }
  .shc-stat:nth-child(3) { animation-delay: .12s; }
  .shc-lbl { font-size: 13px; font-weight: 600; color: var(--gray4, #6B6560); }
  .shc-val { display: flex; align-items: center; gap: 8px; font-size: 26px; font-weight: 700; line-height: 1.1; letter-spacing: -.03em; font-variant-numeric: tabular-nums; }
  .shc-trend { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 8px; flex: none; }
  .shc-trend svg { width: 15px; height: 15px; }
  .shc-trend.up { background: #E7F8F0; color: #047857; }
  .shc-trend.down { background: #FCEDEA; color: #C2412D; }

  .shc-plot { height: 208px; animation: shcFade .5s ease .1s backwards; }
  .shc .recharts-cartesian-axis-tick text { font-size: 12px; font-weight: 600; fill: var(--gray3, #B0A89E); }
  .shc-last { font-size: 13px; font-weight: 700; fill: var(--ink, #1A1A1A); font-variant-numeric: tabular-nums; }

  .shc-tip { min-width: 112px; padding: 10px 14px 11px; border-radius: 14px; background: #fff; text-align: left;
    box-shadow: 0 0 0 1px rgba(17,17,26,.05), 0 12px 28px -12px rgba(17,17,26,.35); }
  .shc-tip-date { font-size: 12.5px; font-weight: 600; color: var(--gray4, #6B6560); }
  .shc-tip-val { display: flex; align-items: center; gap: 7px; margin-top: 3px; font-size: 22px; font-weight: 700; line-height: 1.1; letter-spacing: -.03em; color: var(--ink, #1A1A1A);
    font-variant-numeric: tabular-nums; }
  .shc-tip-val small { font-size: 13px; font-weight: 600; letter-spacing: 0; color: var(--gray4, #6B6560); }
  .shc-tip-dot { width: 9px; height: 9px; border-radius: 50%; flex: none; box-shadow: 0 0 0 2px #fff, 0 0 0 3px rgba(17,17,26,.08); }

  .shc-key { display: flex; align-items: center; justify-content: center; gap: 8px; margin-top: 12px; font-size: 13px; font-weight: 600; color: var(--gray4, #6B6560); }
  .shc-key i { width: 22px; height: 0; border-top: 2px dashed var(--gray4, #6B6560); opacity: .55; }
  .shc-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

  @keyframes shcUp { from { opacity: 0; transform: translateY(8px); } }
  @keyframes shcFade { from { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .shc, .shc * { animation: none !important; } }
  @media (max-width: 380px) {
    .shc-stat { padding: 0 14px; }
    .shc-val { font-size: 22px; gap: 6px; }
  }
`;

function CustomTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;

  const score = payload[0].value;
  const color =
    score >= 80 ? "#047857" :
    score >= 60 ? "#FF6B4D" :
    score >= 40 ? "#B45309" : "#C2412D";

  return (
    <div className="shc-tip">
      <p className="shc-tip-date">
        {label}
      </p>
      <p className="shc-tip-val">
        <span className="shc-tip-dot" style={{ background: color }} aria-hidden="true" />
        {score}
        <small>/ 100</small>
      </p>
    </div>
  );
}

export default function ScoreHistoryChart({ data }: Props) {
  const formatted = data.map((item) => ({
    score: item.score,
    date: new Date(item.date).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    }),
  }));

  const scores = formatted.map((d) => d.score);
  const latest = scores[scores.length - 1] ?? 0;
  const earliest = scores[0] ?? 0;
  const delta = latest - earliest;
  const peak = Math.max(...scores);

  const deltaUp = delta >= 0;
  const deltaLabel = delta >= 0 ? "+" + delta : String(delta);

  // Label only the newest point on the line, so the chart stays clean.
  const lastIndex = formatted.length - 1;
  // Takes `unknown` so it fits the label type of every recharts version.
  const LastPointLabel = (props: unknown) => {
    const { x, y, index, value } = (props ?? {}) as { x?: number | string; y?: number | string; index?: number; value?: number | string };
    if (index !== lastIndex || x == null || y == null) return <g />;
    return (
      <text x={Number(x)} y={Number(y) - 14} textAnchor="middle" className="shc-last">
        {value}
      </text>
    );
  };

  return (
    <div className="shc">
      <style>{SCORE_HISTORY_CSS}</style>
      {/* Mini stat row */}
      <div className="shc-stats">
        <div className="shc-stat">
          <p className="shc-lbl">
            Latest
          </p>
          <p className="shc-val">{latest}</p>
        </div>

        <div className="shc-stat">
          <p className="shc-lbl">
            Peak
          </p>
          <p className="shc-val">{peak}</p>
        </div>

        <div className="shc-stat">
          <p className="shc-lbl">
            Change
          </p>
          <p className="shc-val">
            <span className={`shc-trend ${deltaUp ? "up" : "down"}`} aria-hidden="true">
              {deltaUp ? <TrendingUp strokeWidth={2.5} /> : <TrendingDown strokeWidth={2.5} />}
            </span>
            {deltaLabel}
          </p>
        </div>
      </div>

      {/* Chart */}
      <div className="shc-plot" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={formatted}
            margin={{ top: 22, right: 14, left: -28, bottom: 0 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="#F1ECE6"
              vertical={false}
            />

            <XAxis
              dataKey="date"
              tick={{ fontSize: 12, fill: "#B0A89E", fontWeight: 600 }}
              axisLine={false}
              tickLine={false}
              dy={8}
            />

            <YAxis
              domain={[0, 100]}
              tick={{ fontSize: 12, fill: "#B0A89E", fontWeight: 600 }}
              axisLine={false}
              tickLine={false}
              ticks={[0, 25, 50, 75, 100]}
            />

            <ReferenceLine
              y={70}
              stroke="#6B6560"
              strokeDasharray="5 5"
              strokeOpacity={0.45}
              strokeWidth={1.5}
            />

            <Tooltip
              content={<CustomTooltip />}
              cursor={{
                stroke: "#1A1A1A",
                strokeWidth: 1,
                strokeDasharray: "4 4",
                strokeOpacity: 0.25,
              }}
            />

            <Line
              type="monotone"
              dataKey="score"
              stroke={LINE}
              strokeWidth={2}
              dot={{ r: 4, fill: LINE, strokeWidth: 2, stroke: "#fff" }}
              activeDot={{ r: 6, fill: LINE, strokeWidth: 2, stroke: "#fff" }}
              label={LastPointLabel}
              animationDuration={900}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <p className="shc-key">
        <i aria-hidden="true" />
        Dashed line at 70 - Target Threshold
      </p>

      {/* The same numbers as a table, for screen readers */}
      <table className="shc-sr">
        <caption>Antyl Score history</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Score</th>
          </tr>
        </thead>
        <tbody>
          {formatted.map((d, i) => (
            <tr key={`${d.date}-${i}`}>
              <td>{d.date}</td>
              <td>{d.score}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
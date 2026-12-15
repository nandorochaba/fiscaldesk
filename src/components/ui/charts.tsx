"use client";

import Link from "next/link";
import type {
  CompetenciaEvolutionPoint,
  StatusDistributionItem,
} from "@/lib/domain/metrics";
import type { ObligationStatus } from "@/types/database";

const STATUS_COLORS: Record<ObligationStatus, string> = {
  entregue: "#0B4F6C",
  pendente: "#16A34A",
  em_andamento: "#2563EB",
  atrasada: "#DC2626",
};

export function EvolutionAreaChart({ data }: { data: CompetenciaEvolutionPoint[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-52 items-center justify-center text-sm text-ink-muted">
        Sem dados de competência para exibir evolução.
      </div>
    );
  }

  const width = 560;
  const height = 210;
  const padLeft = 36;
  const padRight = 24;
  const padTop = 26;
  const padBottom = 32;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(10, ...data.map((d) => d.total));
  const yCeiling = Math.ceil(maxVal / 10) * 10;

  const points = data.map((d, idx) => {
    const x =
      data.length === 1 ? padLeft + plotW / 2 : padLeft + (idx / (data.length - 1)) * plotW;
    const y = padTop + plotH - (d.total / yCeiling) * plotH;
    return { ...d, x, y };
  });

  const linePath = points
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(" ");

  const firstPt = points[0]!;
  const lastPt = points[points.length - 1]!;
  const areaPath = `${linePath} L ${lastPt.x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${firstPt.x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const gridSteps = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-52 w-full overflow-visible"
        role="img"
        aria-label="Gráfico de evolução das obrigações por competência"
      >
        <defs>
          <linearGradient id="fiscaldeskAreaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0E5A75" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#0E5A75" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {gridSteps.map((step) => {
          const y = padTop + plotH - step * plotH;
          const labelVal = Math.round(step * yCeiling);
          return (
            <g key={step}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#E2E8F0"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 text-[11px] tabular-nums"
              >
                {labelVal}
              </text>
            </g>
          );
        })}

        {points.length > 1 ? <path d={areaPath} fill="url(#fiscaldeskAreaFill)" /> : null}
        {points.length > 1 ? (
          <path d={linePath} fill="none" stroke="#0B4F6C" strokeWidth="2.5" strokeLinecap="round" />
        ) : null}

        {points.map((pt) => (
          <g key={pt.competencia}>
            <circle cx={pt.x} cy={pt.y} r="5" fill="#0B4F6C" stroke="#FFFFFF" strokeWidth="2" />
            <text
              x={pt.x}
              y={pt.y - 11}
              textAnchor="middle"
              className="fill-slate-800 text-[11px] font-semibold tabular-nums"
            >
              {pt.total}
            </text>
            <text
              x={pt.x}
              y={height - 8}
              textAnchor="middle"
              className="fill-slate-500 text-[11px] tabular-nums"
            >
              {pt.competencia}
            </text>
          </g>
        ))}
      </svg>

      <div className="mt-2 flex flex-wrap gap-2">
        {data.map((pt) => (
          <Link
            key={pt.competencia}
            href={`/agenda?competencia=${encodeURIComponent(pt.competencia)}`}
            className="rounded-md border border-surface-border bg-surface-canvas px-2.5 py-1 text-xs text-ink-secondary hover:border-brand-300 hover:text-brand-700 tabular-nums"
          >
            {pt.competencia}: <strong className="text-ink-primary">{pt.total}</strong> ({pt.entregues}{" "}
            entregues)
          </Link>
        ))}
      </div>
    </div>
  );
}

export function StatusDonutChart({
  data,
  total,
}: {
  data: StatusDistributionItem[];
  total: number;
}) {
  const radius = 58;
  const strokeWidth = 18;
  const circumference = 2 * Math.PI * radius;

  let cumulativeFraction = 0;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="relative h-40 w-40 shrink-0">
        <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90" role="img" aria-label="Distribuição de obrigações por status">
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke="#F1F5F9"
            strokeWidth={strokeWidth}
          />
          {total > 0
            ? data.map((item) => {
                if (item.count === 0) return null;
                const fraction = item.count / total;
                const dashLength = fraction * circumference;
                const dashOffset = -cumulativeFraction * circumference;
                cumulativeFraction += fraction;

                return (
                  <circle
                    key={item.status}
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    stroke={STATUS_COLORS[item.status]}
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${dashLength} ${circumference - dashLength}`}
                    strokeDashoffset={dashOffset}
                  />
                );
              })
            : null}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold text-ink-primary tabular-nums">{total}</span>
          <span className="text-xs text-ink-muted">Total</span>
        </div>
      </div>

      <div className="w-full space-y-2">
        {data.map((item) => (
          <Link
            key={item.status}
            href={`/agenda?status=${item.status}`}
            className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-surface-canvas"
          >
            <span className="flex items-center gap-2 text-ink-secondary">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: STATUS_COLORS[item.status] }}
              />
              <span>{item.label}</span>
            </span>
            <span className="font-medium text-ink-primary tabular-nums">
              {item.count}{" "}
              <span className="text-xs font-normal text-ink-muted">({item.percentage}%)</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

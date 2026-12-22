import { cn } from "@/lib/utils";

export interface ChartDatum {
  label: string;
  value: number;
  color: string;
}

/** Grafik batang horizontal berbasis HTML/CSS (tanpa library chart). */
export function StatusBarChart({ data }: { data: ChartDatum[] }) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const max = Math.max(1, ...data.map((item) => item.value));

  return (
    <div className="space-y-3.5">
      {data.map((item) => {
        const percentOfTotal = total > 0 ? Math.round((item.value / total) * 100) : 0;
        return (
          <div key={item.label}>
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2 font-medium text-neutral-700">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </span>
              <span className="shrink-0 text-xs text-neutral-500 tabular-nums">
                <span className="font-bold text-ink">{item.value}</span> · {percentOfTotal}%
              </span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-neutral-100">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${item.value === 0 ? 0 : Math.max(4, (item.value / max) * 100)}%`,
                  backgroundColor: item.color,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Donut chart SVG dengan legenda. */
export function DonutChart({
  data,
  centerLabel,
  centerValue,
}: {
  data: ChartDatum[];
  centerLabel: string;
  centerValue: number | string;
}) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
      <div className="relative size-40 shrink-0">
        <svg viewBox="0 0 120 120" className="size-full -rotate-90" role="img" aria-label={`${centerLabel}: ${centerValue}`}>
          <circle cx="60" cy="60" r={radius} fill="none" stroke="#F0EFEE" strokeWidth="12" />
          {total > 0
            ? data
                .filter((item) => item.value > 0)
                .map((item) => {
                  const rawLength = (item.value / total) * circumference;
                  const length = Math.max(0, rawLength - 1.5);
                  const dashOffset = -cumulative;
                  cumulative += rawLength;
                  return (
                    <circle
                      key={item.label}
                      cx="60"
                      cy="60"
                      r={radius}
                      fill="none"
                      stroke={item.color}
                      strokeWidth="12"
                      strokeDasharray={`${length} ${circumference - length}`}
                      strokeDashoffset={dashOffset}
                    />
                  );
                })
            : null}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-extrabold tracking-tight text-ink tabular-nums">{centerValue}</span>
          <span className="mt-0.5 text-[11px] font-medium text-neutral-500">{centerLabel}</span>
        </div>
      </div>

      <ul className="w-full min-w-0 flex-1 space-y-2.5">
        {data.map((item) => (
          <li key={item.label} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2 text-neutral-600">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: item.color }}
                aria-hidden="true"
              />
              <span className="truncate">{item.label}</span>
            </span>
            <span className="shrink-0 font-bold text-ink tabular-nums">{item.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Grafik tren bulanan berbasis SVG (area + garis). */
export function MonthlyTrendChart({
  data,
}: {
  data: { month: string; label: string; count: number }[];
}) {
  const width = 560;
  const height = 230;
  const padding = { top: 22, right: 18, bottom: 34, left: 38 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;

  const rawMax = Math.max(...data.map((item) => item.count), 0);
  const maxValue = Math.max(4, Math.ceil(rawMax / 4) * 4);
  const stepX = data.length > 1 ? plotWidth / (data.length - 1) : 0;
  const points = data.map((item, index) => ({
    x: padding.left + index * stepX,
    y: padding.top + plotHeight - (item.count / maxValue) * plotHeight,
    ...item,
  }));

  if (rawMax === 0) {
    return (
      <div className="flex h-[200px] items-center justify-center rounded-xl border border-dashed border-line bg-neutral-50/60 text-sm text-muted">
        Belum ada data pengiriman pada enam bulan terakhir.
      </div>
    );
  }

  const linePath = points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");
  const bottomY = padding.top + plotHeight;
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${bottomY} L ${points[0].x} ${bottomY} Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label="Grafik jumlah pengiriman per bulan selama enam bulan terakhir"
      >
        <defs>
          <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFCC00" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#FFCC00" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {ticks.map((tick) => {
          const y = padding.top + plotHeight - tick * plotHeight;
          const value = Math.round(tick * maxValue);
          return (
            <g key={tick}>
              <line
                x1={padding.left}
                x2={width - padding.right}
                y1={y}
                y2={y}
                stroke="#E7E5E4"
                strokeDasharray={tick === 0 ? undefined : "4 5"}
              />
              <text x={padding.left - 10} y={y + 3.5} textAnchor="end" fontSize="10" fill="#9CA3AF">
                {value}
              </text>
            </g>
          );
        })}

        <path d={areaPath} fill="url(#trend-fill)" />
        <path d={linePath} fill="none" stroke="#D40511" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

        {points.map((point) => (
          <g key={point.label}>
            <circle cx={point.x} cy={point.y} r="5" fill="#FFFFFF" stroke="#D40511" strokeWidth="2.5" />
            <text x={point.x} y={point.y - 12} textAnchor="middle" fontSize="11" fontWeight="700" fill="#171717">
              {point.count}
            </text>
            <text x={point.x} y={height - 10} textAnchor="middle" fontSize="10.5" fill="#6B7280">
              {point.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function ChartLegendDots({ items, className }: { items: { label: string; color: string }[]; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-1.5", className)}>
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-1.5 text-xs text-neutral-500">
          <span className="size-2 rounded-full" style={{ backgroundColor: item.color }} aria-hidden="true" />
          {item.label}
        </span>
      ))}
    </div>
  );
}

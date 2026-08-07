import { TrendingUp, TrendingDown } from "lucide-react";
import type { ReactNode } from "react";

// ---- KPI Card ----

interface KPICardProps {
  label: string;
  value: string | number;
  icon: ReactNode;
  color?: string;
  trend?: number;
  subtitle?: string;
}

export function KPICard({ label, value, icon, color = "text-primary-600 bg-primary-50", trend, subtitle }: KPICardProps) {
  return (
    <div className="bg-white rounded-xl border border-secondary-200 p-5">
      <div className="flex items-start justify-between">
        <div className={`w-10 h-10 rounded-lg ${color} flex items-center justify-center`}>
          {icon}
        </div>
        {trend !== undefined && (
          <div className={`flex items-center gap-1 text-xs font-semibold ${trend >= 0 ? "text-success-600" : "text-error-600"}`}>
            {trend >= 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
            {Math.abs(trend).toFixed(1)}%
          </div>
        )}
      </div>
      <p className="text-2xl font-bold text-secondary-900 mt-3">{value}</p>
      <p className="text-xs text-secondary-400 font-medium mt-0.5">{label}</p>
      {subtitle && <p className="text-xs text-secondary-300 mt-1">{subtitle}</p>}
    </div>
  );
}

// ---- Line Chart (SVG-based) ----

interface LineChartProps {
  data: { label: string; value: number }[];
  height?: number;
  color?: string;
  valueFormat?: (v: number) => string;
}

export function LineChart({ data, height = 200, color = "#6366f1", valueFormat }: LineChartProps) {
  if (data.length === 0) return <div className="flex items-center justify-center text-secondary-400 text-sm" style={{ height }}>No data</div>;
  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const minVal = Math.min(...data.map((d) => d.value), 0);
  const range = maxVal - minVal || 1;
  const width = 100;
  const stepX = data.length > 1 ? width / (data.length - 1) : 0;
  const points = data.map((d, i) => {
    const x = i * stepX;
    const y = height - 20 - ((d.value - minVal) / range) * (height - 40);
    return { x, y, ...d };
  });
  const pathD = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
  const areaD = `${pathD} L ${width} ${height - 20} L 0 ${height - 20} Z`;

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" preserveAspectRatio="none" style={{ height }}>
        <defs>
          <linearGradient id={`grad-${color.replace("#", "")}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.2" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaD} fill={`url(#grad-${color.replace("#", "")})`} />
        <path d={pathD} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        {points.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r="1.5" fill={color} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      <div className="flex justify-between mt-2 text-xs text-secondary-400 overflow-hidden">
        {data.map((d, i) => (
          <span key={i} className="truncate" style={{ flex: 1, textAlign: "center" }}>{d.label}</span>
        ))}
      </div>
      {valueFormat && (
        <div className="flex justify-between mt-1 text-xs text-secondary-300">
          <span>{valueFormat(minVal)}</span>
          <span>{valueFormat(maxVal)}</span>
        </div>
      )}
    </div>
  );
}

// ---- Bar Chart (CSS-based) ----

interface BarChartProps {
  data: { label: string; value: number; color?: string }[];
  height?: number;
  valueFormat?: (v: number) => string;
}

export function BarChart({ data, height = 200, valueFormat }: BarChartProps) {
  if (data.length === 0) return <div className="flex items-center justify-center text-secondary-400 text-sm" style={{ height }}>No data</div>;
  const maxVal = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="w-full" style={{ height }}>
      <div className="flex items-end justify-between gap-2 h-full pb-6">
        {data.map((d, i) => (
          <div key={i} className="flex-1 flex flex-col items-center justify-end h-full">
            <span className="text-xs text-secondary-500 font-semibold mb-1">{valueFormat ? valueFormat(d.value) : d.value}</span>
            <div
              className={`w-full rounded-t-md transition-all hover:opacity-80 ${d.color ?? "bg-primary-500"}`}
              style={{ height: `${(d.value / maxVal) * 100}%`, minHeight: "4px" }}
            />
            <span className="text-xs text-secondary-400 mt-1 truncate w-full text-center">{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---- Donut Chart (SVG-based) ----

interface DonutChartProps {
  data: { label: string; value: number; color?: string }[];
  size?: number;
}

const DONUT_COLORS = ["#6366f1", "#f59e0b", "#10b981", "#ef4444", "#8b5cf6", "#06b6d4", "#ec4899", "#84cc16"];

export function DonutChart({ data, size = 180 }: DonutChartProps) {
  if (data.length === 0) return <div className="flex items-center justify-center text-secondary-400 text-sm" style={{ width: size, height: size }}>No data</div>;
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  const radius = size / 2 - 10;
  const innerRadius = radius * 0.6;
  const center = size / 2;
  let currentAngle = -Math.PI / 2;

  const segments = data.map((d, i) => {
    const angle = (d.value / total) * Math.PI * 2;
    const startAngle = currentAngle;
    const endAngle = currentAngle + angle;
    currentAngle = endAngle;
    const x1 = center + radius * Math.cos(startAngle);
    const y1 = center + radius * Math.sin(startAngle);
    const x2 = center + radius * Math.cos(endAngle);
    const y2 = center + radius * Math.sin(endAngle);
    const x3 = center + innerRadius * Math.cos(endAngle);
    const y3 = center + innerRadius * Math.sin(endAngle);
    const x4 = center + innerRadius * Math.cos(startAngle);
    const y4 = center + innerRadius * Math.sin(startAngle);
    const largeArc = angle > Math.PI ? 1 : 0;
    const path = `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} L ${x3} ${y3} A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${x4} ${y4} Z`;
    return { path, color: d.color ?? DONUT_COLORS[i % DONUT_COLORS.length], label: d.label, value: d.value, pct: ((d.value / total) * 100).toFixed(1) };
  });

  return (
    <div className="flex items-center gap-4">
      <svg width={size} height={size}>
        {segments.map((s, i) => (
          <path key={i} d={s.path} fill={s.color} className="hover:opacity-80 transition-opacity" />
        ))}
        <text x={center} y={center - 5} textAnchor="middle" className="text-lg font-bold fill-secondary-900">{total.toLocaleString()}</text>
        <text x={center} y={center + 12} textAnchor="middle" className="text-xs fill-secondary-400">Total</text>
      </svg>
      <div className="space-y-1.5">
        {segments.map((s, i) => (
          <div key={i} className="flex items-center gap-2 text-xs">
            <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: s.color }} />
            <span className="text-secondary-700 font-medium">{s.label}</span>
            <span className="text-secondary-400">{s.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---- Progress Bar ----

interface ProgressBarProps {
  label: string;
  value: number;
  max: number;
  color?: string;
  valueFormat?: (v: number) => string;
}

export function ProgressBar({ label, value, max, color = "bg-primary-500", valueFormat }: ProgressBarProps) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <div>
      <div className="flex justify-between text-sm mb-1">
        <span className="font-medium text-secondary-700">{label}</span>
        <span className="text-secondary-400">
          {valueFormat ? valueFormat(value) : value} / {valueFormat ? valueFormat(max) : max} ({pct.toFixed(0)}%)
        </span>
      </div>
      <div className="h-2.5 rounded-full bg-secondary-100 overflow-hidden">
        <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

// ---- Funnel Chart ----

interface FunnelChartProps {
  data: { label: string; value: number; color?: string }[];
}

const FUNNEL_COLORS = ["bg-primary-500", "bg-accent-500", "bg-warning-500", "bg-success-500", "bg-error-500"];

export function FunnelChart({ data }: FunnelChartProps) {
  if (data.length === 0) return <div className="text-secondary-400 text-sm">No data</div>;
  const maxVal = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="space-y-3">
      {data.map((d, i) => {
        const pct = maxVal > 0 ? (d.value / maxVal) * 100 : 0;
        const stepRate = i > 0 && data[i - 1].value > 0 ? (d.value / data[i - 1].value) * 100 : 100;
        return (
          <div key={i}>
            <div className="flex justify-between text-sm mb-1">
              <span className="font-medium text-secondary-700">{d.label}</span>
              <span className="text-secondary-400">{d.value.toLocaleString()} ({pct.toFixed(1)}%)</span>
            </div>
            <div className="h-3 rounded-full bg-secondary-100 overflow-hidden">
              <div className={`h-full ${d.color ?? FUNNEL_COLORS[i % FUNNEL_COLORS.length]} rounded-full transition-all`} style={{ width: `${pct}%` }} />
            </div>
            {i > 0 && <p className="text-xs text-secondary-300 mt-0.5">Step rate: {stepRate.toFixed(1)}%</p>}
          </div>
        );
      })}
    </div>
  );
}

// ---- Heatmap ----

interface HeatmapProps {
  data: { row: string; col: string; value: number }[];
  rows: string[];
  cols: string[];
}

export function Heatmap({ data, rows, cols }: HeatmapProps) {
  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const getCell = (row: string, col: string) => data.find((d) => d.row === row && d.col === col)?.value ?? 0;
  const getIntensity = (val: number) => {
    const intensity = val / maxVal;
    if (intensity === 0) return "bg-secondary-50";
    if (intensity < 0.25) return "bg-primary-100";
    if (intensity < 0.5) return "bg-primary-300";
    if (intensity < 0.75) return "bg-primary-500";
    return "bg-primary-700 text-white";
  };

  return (
    <div className="overflow-x-auto">
      <table className="text-xs">
        <thead>
          <tr>
            <th className="px-2 py-1"></th>
            {cols.map((c) => <th key={c} className="px-2 py-1 font-medium text-secondary-500">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r}>
              <td className="px-2 py-1 font-medium text-secondary-500 whitespace-nowrap">{r}</td>
              {cols.map((c) => {
                const val = getCell(r, c);
                return (
                  <td key={c} className={`px-3 py-2 text-center ${getIntensity(val)}`} title={`${r} - ${c}: ${val}`}>
                    {val > 0 ? val : ""}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

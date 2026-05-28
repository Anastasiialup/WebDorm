"use client";

import React, { useState } from "react";

// ==========================================
// 1. PIE / DONUT CHART
// ==========================================
interface PieChartItem {
  label: string;
  value: number;
  color: string;
}

interface PieChartProps {
  data: PieChartItem[];
  title?: string;
}

export function PieChart({ data, title }: PieChartProps) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  let accumulatedPercentage = 0;

  if (total === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-6 bg-gray-900/50 rounded-xl border border-gray-800 h-64">
        {title && <h3 className="text-gray-400 font-medium mb-4">{title}</h3>}
        <p className="text-gray-500 text-sm">Немає даних для відображення</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col p-6 bg-gray-900/50 rounded-xl border border-gray-800 min-h-64 justify-between">
      {title && <h3 className="text-gray-200 font-medium mb-4 text-center">{title}</h3>}
      <div className="flex flex-col sm:flex-row items-center justify-around gap-6">
        <div className="relative w-40 h-40">
          <svg viewBox="0 0 140 140" className="w-full h-full">
            {data.map((item, idx) => {
              const percentage = (item.value / total) * 100;
              const strokeDasharray = `${(percentage / 100) * circumference} ${circumference}`;
              const strokeDashoffset = `${-(accumulatedPercentage / 100) * circumference}`;
              accumulatedPercentage += percentage;

              const isHovered = hoveredIndex === idx;

              return (
                <circle
                  key={idx}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="transparent"
                  stroke={item.color}
                  strokeWidth={isHovered ? 16 : 12}
                  strokeDasharray={strokeDasharray}
                  strokeDashoffset={strokeDashoffset}
                  transform="rotate(-90 70 70)"
                  className="transition-all duration-300 cursor-pointer origin-center"
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                />
              );
            })}
            {/* Center label */}
            <circle cx="70" cy="70" r="38" className="fill-gray-950" />
            <text
              x="70"
              y="68"
              textAnchor="middle"
              className="fill-gray-100 font-bold text-[14px]"
            >
              {hoveredIndex !== null ? data[hoveredIndex].value : total}
            </text>
            <text
              x="70"
              y="82"
              textAnchor="middle"
              className="fill-gray-400 text-[9px] uppercase tracking-wider"
            >
              {hoveredIndex !== null ? data[hoveredIndex].label : "Всього"}
            </text>
          </svg>
        </div>

        {/* Legend */}
        <div className="flex flex-col gap-2">
          {data.map((item, idx) => (
            <div
              key={idx}
              className={`flex items-center gap-3 p-1.5 rounded-lg cursor-pointer transition-all ${
                hoveredIndex === idx ? "bg-gray-800/80" : "hover:bg-gray-800/40"
              }`}
              onMouseEnter={() => setHoveredIndex(idx)}
              onMouseLeave={() => setHoveredIndex(null)}
            >
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <div className="flex flex-col">
                <span className="text-gray-300 text-xs font-medium">{item.label}</span>
                <span className="text-gray-500 text-[10px]">
                  {item.value} ({((item.value / total) * 100).toFixed(0)}%)
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 2. BAR CHART
// ==========================================
interface BarChartItem {
  label: string;
  value: number;
}

interface BarChartProps {
  data: BarChartItem[];
  title?: string;
  color?: string;
}

export function BarChart({ data, title, color = "#a855f7" }: BarChartProps) {
  const values = data.map((d) => d.value);
  const maxValue = Math.max(...values, 1);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const chartHeight = 120;
  const paddingX = 40;
  const paddingY = 20;
  const width = 400;
  const height = 180;

  const barWidth = 36;
  const graphWidth = width - paddingX * 2;
  const spacing = data.length > 1 ? (graphWidth - barWidth * data.length) / (data.length - 1) : 0;

  return (
    <div className="flex flex-col p-6 bg-gray-900/50 rounded-xl border border-gray-800 min-h-64 justify-between">
      {title && <h3 className="text-gray-200 font-medium mb-4 text-center">{title}</h3>}
      <div className="relative w-full">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full">
          {/* Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
            const y = paddingY + chartHeight * (1 - ratio);
            const gridVal = (maxValue * ratio).toFixed(0);
            return (
              <g key={idx}>
                <line
                  x1={paddingX}
                  y1={y}
                  x2={width - paddingX}
                  y2={y}
                  className="stroke-gray-800/80 stroke-1 stroke-dasharray-[2,2]"
                />
                <text
                  x={paddingX - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-gray-500 text-[10px] font-mono"
                >
                  {gridVal}
                </text>
              </g>
            );
          })}

          {/* Columns */}
          {data.map((item, idx) => {
            const x = paddingX + idx * (barWidth + spacing);
            const valueRatio = item.value / maxValue;
            const barHeight = chartHeight * valueRatio;
            const y = paddingY + chartHeight - barHeight;

            const isHovered = hoveredIndex === idx;

            return (
              <g key={idx}>
                {/* Visual Bar */}
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={Math.max(barHeight, 2)}
                  rx="4"
                  className="transition-all duration-300 cursor-pointer"
                  style={{
                    fill: isHovered ? `${color}dd` : color,
                    transformOrigin: `${x + barWidth / 2}px ${paddingY + chartHeight}px`,
                  }}
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                />
                {/* Labels under the chart */}
                <text
                  x={x + barWidth / 2}
                  y={paddingY + chartHeight + 18}
                  textAnchor="middle"
                  className="fill-gray-400 text-[9px] font-medium"
                >
                  {item.label.length > 8 ? `${item.label.substring(0, 7)}...` : item.label}
                </text>
                {/* Value tooltip above active bar */}
                {isHovered && (
                  <g>
                    <rect
                      x={x + barWidth / 2 - 20}
                      y={y - 25}
                      width="40"
                      height="18"
                      rx="3"
                      className="fill-gray-950 stroke border-gray-800"
                    />
                    <text
                      x={x + barWidth / 2}
                      y={y - 12}
                      textAnchor="middle"
                      className="fill-gray-100 text-[9px] font-bold"
                    >
                      {item.value}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

// ==========================================
// 3. AREA / LINE CHART
// ==========================================
interface AreaChartItem {
  month: string;
  amount: number;
}

interface AreaChartProps {
  data: AreaChartItem[];
  title?: string;
  color?: string;
}

export function AreaChart({ data, title, color = "#10b981" }: AreaChartProps) {
  const amounts = data.map((d) => d.amount);
  const maxAmount = Math.max(...amounts, 1);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const width = 450;
  const height = 180;
  const paddingX = 45;
  const paddingY = 20;
  const graphWidth = width - paddingX * 2;
  const graphHeight = height - paddingY * 2;

  const points = data.map((item, idx) => {
    const x = paddingX + (idx / (data.length - 1)) * graphWidth;
    const y = paddingY + graphHeight - (item.amount / maxAmount) * graphHeight;
    return { x, y, ...item };
  });

  // Construct SVG Path
  const linePath = points.reduce(
    (path, point, idx) => (idx === 0 ? `M ${point.x} ${point.y}` : `${path} L ${point.x} ${point.y}`),
    ""
  );

  const areaPath = points.length > 0
    ? `${linePath} L ${points[points.length - 1].x} ${height - paddingY} L ${points[0].x} ${height - paddingY} Z`
    : "";

  return (
    <div className="flex flex-col p-6 bg-gray-900/50 rounded-xl border border-gray-800 min-h-64 justify-between col-span-1 md:col-span-2">
      {title && <h3 className="text-gray-200 font-medium mb-4 text-center">{title}</h3>}
      <div className="relative w-full">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.4" />
              <stop offset="100%" stopColor={color} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Y Axis Grid & Labels */}
          {[0, 0.5, 1].map((ratio, idx) => {
            const y = paddingY + graphHeight * (1 - ratio);
            return (
              <g key={idx}>
                <line
                  x1={paddingX}
                  y1={y}
                  x2={width - paddingX}
                  y2={y}
                  className="stroke-gray-800/80 stroke-1"
                />
                <text
                  x={paddingX - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-gray-500 text-[10px] font-mono"
                >
                  {(maxAmount * ratio).toLocaleString("uk-UA", { maximumFractionDigits: 0 })}
                </text>
              </g>
            );
          })}

          {/* Area Path */}
          {areaPath && (
            <path d={areaPath} fill="url(#areaGrad)" />
          )}

          {/* Line Path */}
          {linePath && (
            <path
              d={linePath}
              fill="transparent"
              stroke={color}
              strokeWidth="3"
              className="stroke-linecap-round stroke-linejoin-round"
            />
          )}

          {/* Interaction Dots and Labels */}
          {points.map((pt, idx) => (
            <g key={idx}>
              {/* Interaction hot-zone */}
              <circle
                cx={pt.x}
                cy={pt.y}
                r="16"
                className="fill-transparent cursor-pointer"
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseLeave={() => setActiveIndex(null)}
              />
              {/* Visible dot */}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={activeIndex === idx ? "6" : "4"}
                style={{
                  fill: activeIndex === idx ? "#ffffff" : color,
                  stroke: color,
                  strokeWidth: 2,
                }}
                className="transition-all duration-200 pointer-events-none"
              />
              {/* X Axis Labels */}
              <text
                x={pt.x}
                y={height - 4}
                textAnchor="middle"
                className="fill-gray-400 text-[9px] font-mono"
              >
                {pt.month}
              </text>

              {/* Active tooltip box */}
              {activeIndex === idx && (
                <g className="pointer-events-none">
                  <rect
                    x={pt.x - 45}
                    y={pt.y - 30}
                    width="90"
                    height="22"
                    rx="4"
                    className="fill-gray-950 stroke border-gray-800"
                  />
                  <text
                    x={pt.x}
                    y={pt.y - 16}
                    textAnchor="middle"
                    className="fill-gray-100 text-[9px] font-bold font-mono"
                  >
                    {pt.amount.toLocaleString("uk-UA")} грн
                  </text>
                </g>
              )}
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}

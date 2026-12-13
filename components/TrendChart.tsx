import { usePalette } from '@/hooks/useTheme';
import { useMemo } from 'react';
import { EChart, tooltipStyle } from './EChart';
import { niceAxisRange } from '@/utils/format';

export interface TrendPoint {
  label: string;
  /** Interaction time. */
  minutes: number;
  /** Total time including idle; drawn as a dashed line when given. */
  totalMinutes?: number;
}

interface TrendChartProps {
  points: TrendPoint[];
  width?: number;
  height?: number;
}

const FONT = 'DM Sans, sans-serif';
/** Inset of the first and last point from the plot edges, in px. */
const EDGE_INSET = 8;

/**
 * Line and area chart of interaction hours over the last few periods, with a
 * dashed line of total hours (including idle time) above it when the points
 * carry totals.
 */
export function TrendChart({ points, width = 272, height = 136 }: TrendChartProps) {
  const palette = usePalette();
  const { primary: PRIMARY, secondary: SECONDARY, neutral: NEUTRAL, muted: MUTED } = palette;
  const option = useMemo(() => {
    const toHours = (m: number) => Math.round((m / 60) * 10) / 10;
    const hours = points.map((p) => toHours(p.minutes));
    const showTotals = points.some((p) => p.totalMinutes !== undefined);
    const totals = points.map((p) => toHours(p.totalMinutes ?? p.minutes));
    const { min, max, step } = niceAxisRange(showTotals ? [...hours, ...totals] : hours);
    const grid = { left: 40, right: 12, top: 16, bottom: 40 };
    const lastIndex = Math.max(1, points.length - 1);
    // Keep the first and last points 8px inside the plot, as in the design.
    const plotWidth = width - grid.left - grid.right;
    const inset = (EDGE_INSET / (plotWidth - 2 * EDGE_INSET)) * lastIndex;

    return {
      animationDuration: 400,
      grid: { ...grid, outerBoundsMode: 'none' },
      tooltip: {
        ...tooltipStyle(palette),
        trigger: 'axis',
        axisPointer: { type: 'line', lineStyle: { color: NEUTRAL, width: 1 } },
        formatter: (params: { dataIndex: number }[]) => {
          const i = params[0]?.dataIndex ?? 0;
          if (!showTotals) return `${points[i]?.label}: ${hours[i]}h`;
          return `${points[i]?.label}<br/>Interaction: ${hours[i]}h<br/>Total: ${totals[i]}h`;
        },
      },
      xAxis: {
        type: 'value',
        min: -inset,
        max: lastIndex + inset,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: {
          customValues: points.map((_, i) => i),
          formatter: (v: number) => points[Math.round(v)]?.label ?? '',
          margin: 10,
          color: MUTED,
          fontSize: 9,
          fontFamily: FONT,
        },
      },
      yAxis: {
        type: 'value',
        min,
        max,
        interval: step,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: NEUTRAL, width: 1, type: [3, 3] } },
        axisLabel: {
          formatter: (v: number) => `${v}h`,
          margin: 6,
          color: MUTED,
          fontSize: 9,
          fontFamily: FONT,
        },
      },
      series: [
        {
          type: 'line',
          data: hours.map((v, i) => [i, v]),
          smooth: false,
          symbol: 'circle',
          symbolSize: 7,
          showSymbol: true,
          itemStyle: { color: PRIMARY, borderWidth: 0 },
          lineStyle: { color: PRIMARY, width: 2, cap: 'round', join: 'round' },
          emphasis: { scale: 1.4 },
          areaStyle: {
            origin: 'start',
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: `${PRIMARY}4D` },
                { offset: 1, color: `${PRIMARY}05` },
              ],
            },
          },
        },
        ...(showTotals
          ? [
              {
                type: 'line',
                data: totals.map((v, i) => [i, v]),
                smooth: false,
                symbol: 'circle',
                symbolSize: 6,
                showSymbol: true,
                itemStyle: { color: SECONDARY, borderWidth: 0 },
                lineStyle: { color: SECONDARY, width: 2, type: [4, 3], cap: 'round', join: 'round' },
                emphasis: { scale: 1.4 },
              },
            ]
          : []),
      ],
    };
  }, [points, width, palette]);

  return <EChart option={option} width={width} height={height} ariaLabel="Browsing time trend" />;
}

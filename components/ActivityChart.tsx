import { usePalette } from '@/hooks/useTheme';
import { useCallback, useMemo } from 'react';
import type { ECharts } from 'echarts/core';
import { EChart } from './EChart';
import { durationAxisRange, formatDuration } from '@/utils/format';

export interface ActivityChartPoint {
  label: string;
  longLabel: string;
  minutes: number;
}

interface ActivityChartProps {
  points: ActivityChartPoint[];
  /** Previous period, aligned with `points` by index. */
  previous: number[];
  previousLabel: string;
  /** Point whose tooltip shows when the chart first renders. */
  highlightIndex?: number;
  width: number;
  height?: number;
}

const FONT = 'DM Sans, sans-serif';

/** Picks about seven evenly spaced x-axis labels, always including the last point. */
function labelIndices(count: number): number[] {
  if (count <= 12) return Array.from({ length: count }, (_, i) => i);
  const every = Math.ceil((count - 1) / 6);
  const out: number[] = [];
  for (let i = 0; i < count - every / 2; i += every) out.push(i);
  out.push(count - 1);
  return out;
}

/** Smoothed line and area chart comparing this period's browsing with the previous one. */
export function ActivityChart({
  points,
  previous,
  previousLabel,
  highlightIndex,
  width,
  height = 248,
}: ActivityChartProps) {
  const palette = usePalette();
  const { primary: CURRENT, secondary: PREVIOUS, neutral: NEUTRAL, muted: MUTED, fg: FG, bg: BG } = palette;
  const option = useMemo(() => {
    const current = points.map((p) => p.minutes);
    const { max, step } = durationAxisRange(Math.max(1, ...current, ...previous));
    const last = Math.max(1, points.length - 1);

    return {
      animationDuration: 500,
      grid: { left: 44, right: 16, top: 8, bottom: 30, outerBoundsMode: 'none' },
      tooltip: {
        trigger: 'axis',
        backgroundColor: NEUTRAL,
        borderWidth: 0,
        padding: [10, 15],
        extraCssText: 'border-radius: 8px; box-shadow: none; min-width: 140px;',
        textStyle: { color: FG, fontFamily: FONT },
        axisPointer: {
          type: 'line',
          lineStyle: { color: MUTED, width: 1, type: [4, 5], opacity: 0.6 },
        },
        formatter: (params: { dataIndex: number }[]) => {
          const i = params[0]?.dataIndex ?? 0;
          const p = points[i];
          if (!p) return '';
          const prev = previous[i];
          const prevLine =
            prev == null
              ? ''
              : `<div style="margin-top:4px;font-size:12px;color:${MUTED}">${previousLabel}: ${formatDuration(prev)}</div>`;
          return (
            `<div style="font-size:12px;color:${MUTED}">${p.longLabel}</div>` +
            `<div style="margin-top:2px;font-size:20px;font-weight:700;color:${FG}">${formatDuration(p.minutes)}</div>` +
            prevLine
          );
        },
      },
      xAxis: {
        type: 'value',
        min: 0,
        max: last,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: {
          customValues: labelIndices(points.length),
          formatter: (v: number) => points[Math.round(v)]?.label ?? '',
          margin: 14,
          color: MUTED,
          fontSize: 12,
          fontFamily: FONT,
          alignMinLabel: 'center',
          alignMaxLabel: 'center',
        },
      },
      yAxis: {
        type: 'value',
        min: 0,
        max,
        interval: step,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: NEUTRAL, width: 1, type: [3, 5] } },
        axisLabel: {
          formatter: (v: number) => (step >= 60 ? `${v / 60}h` : `${v}m`),
          margin: 26,
          align: 'left',
          color: MUTED,
          fontSize: 12,
          fontFamily: FONT,
        },
      },
      series: [
        {
          name: previousLabel,
          type: 'line',
          data: previous.map((v, i) => [i, v]),
          smooth: 0.4,
          showSymbol: false,
          symbol: 'none',
          silent: true,
          lineStyle: { color: PREVIOUS, width: 2, type: [5, 6], opacity: 0.8, cap: 'round' },
          emphasis: { disabled: true },
          z: 2,
        },
        {
          name: 'current',
          type: 'line',
          data: current.map((v, i) => [i, v]),
          smooth: 0.4,
          showSymbol: false,
          symbol: 'circle',
          symbolSize: 9,
          itemStyle: { color: CURRENT, borderColor: BG, borderWidth: 3.5 },
          lineStyle: { color: CURRENT, width: 3, cap: 'round', join: 'round' },
          emphasis: { scale: false },
          areaStyle: {
            origin: 'start',
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: `${CURRENT}4D` },
                { offset: 1, color: `${CURRENT}0A` },
              ],
            },
          },
          z: 3,
        },
      ],
    };
  }, [points, previous, previousLabel, palette]);

  const showHighlight = useCallback(
    (chart: ECharts) => {
      if (highlightIndex == null || highlightIndex >= points.length) return;
      // Place the tooltip once the entry animation is done, so it doesn't cut it short.
      const show = () => {
        chart.off('finished', show);
        if (!chart.isDisposed()) {
          chart.dispatchAction({ type: 'showTip', seriesIndex: 1, dataIndex: highlightIndex });
        }
      };
      chart.on('finished', show);
    },
    [highlightIndex, points.length],
  );

  return (
    <EChart
      option={option}
      width={width}
      height={height}
      ariaLabel="Browsing activity compared with the previous period"
      onRender={showHighlight}
    />
  );
}

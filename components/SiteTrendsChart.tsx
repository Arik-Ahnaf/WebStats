import { useMemo } from 'react';
import { usePalette } from '@/hooks/useTheme';
import { escapeHtml, formatDuration } from '@/utils/format';
import { EChart } from './EChart';

interface SiteTrendsChartProps {
  labels: string[];
  series: { name: string; points: number[]; color: string }[];
  width: number;
  height: number;
}

const FONT = 'DM Sans, sans-serif';

/** Three evenly placed x-axis labels (first, middle, last), as in the design. */
function labelIndices(count: number): number[] {
  if (count <= 1) return [0];
  if (count <= 7) return Array.from({ length: count }, (_, i) => i);
  return [0, Math.floor((count - 1) / 2), count - 1];
}

/** Smoothed lines of minutes per point for the top websites. */
export function SiteTrendsChart({ labels, series, width, height }: SiteTrendsChartProps) {
  const palette = usePalette();
  const option = useMemo(() => {
    const max = Math.max(1, ...series.flatMap((s) => s.points));
    const step = Math.max(1, Math.ceil(max / 3 / 10) * 10);
    const last = Math.max(1, labels.length - 1);
    return {
      animationDuration: 500,
      grid: { left: 36, right: 4, top: 8, bottom: 24, outerBoundsMode: 'none' },
      tooltip: {
        trigger: 'axis',
        backgroundColor: palette.neutral,
        borderWidth: 0,
        padding: [8, 12],
        extraCssText: 'border-radius: 8px; box-shadow: none;',
        textStyle: { color: palette.fg, fontFamily: FONT, fontSize: 12 },
        axisPointer: { type: 'line', lineStyle: { color: palette.muted, width: 1, type: [4, 5], opacity: 0.6 } },
        formatter: (params: { dataIndex: number; seriesIndex: number }[]) => {
          const i = params[0]?.dataIndex ?? 0;
          const rows = params
            .map((p) => {
              const s = series[p.seriesIndex];
              if (!s) return '';
              return `<div><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${s.color};margin-right:6px"></span>${escapeHtml(s.name)}: <b>${formatDuration(s.points[i] ?? 0)}</b></div>`;
            })
            .join('');
          return `<div style="color:${palette.muted};margin-bottom:4px">${escapeHtml(labels[i] ?? '')}</div>${rows}`;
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
          customValues: labelIndices(labels.length),
          formatter: (v: number) => labels[Math.round(v)] ?? '',
          color: palette.muted,
          fontSize: 11,
          fontFamily: FONT,
          alignMinLabel: 'left',
          alignMaxLabel: 'right',
        },
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: step * 3,
        interval: step,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: palette.neutral, width: 1, type: [3, 5] } },
        axisLabel: {
          formatter: (v: number) => (v === 0 ? '' : `${v}m`),
          align: 'left',
          margin: 36,
          color: palette.muted,
          fontSize: 10,
          fontFamily: FONT,
        },
      },
      series: series.map((s, n) => ({
        name: s.name,
        type: 'line',
        data: s.points.map((v, i) => [i, Math.round(v * 10) / 10]),
        smooth: 0.4,
        showSymbol: false,
        symbol: 'circle',
        symbolSize: 7,
        itemStyle: { color: s.color },
        lineStyle: { color: s.color, width: 2, cap: 'round', join: 'round' },
        emphasis: { scale: false },
        z: 10 - n,
      })),
    };
  }, [labels, series, palette]);

  return <EChart option={option} width={width} height={height} ariaLabel="Daily minutes for the top websites" />;
}

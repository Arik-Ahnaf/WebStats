import type { Palette } from '@/utils/theme/palette';
import { useEffect, useRef } from 'react';
import * as echarts from 'echarts/core';
import { LineChart, PieChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { SVGRenderer } from 'echarts/renderers';
import type { EChartsCoreOption } from 'echarts/core';

echarts.use([LineChart, PieChart, GridComponent, TooltipComponent, SVGRenderer]);

interface EChartProps {
  option: EChartsCoreOption;
  width: number;
  height: number;
  className?: string;
  ariaLabel?: string;
  /** Called after each option update, for example to show a tooltip. */
  onRender?: (chart: echarts.ECharts) => void;
}

/** Thin React wrapper around a tree-shaken ECharts instance (SVG renderer). */
export function EChart({ option, width, height, className, ariaLabel, onRender }: EChartProps) {
  const ref = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  const onRenderRef = useRef(onRender);
  onRenderRef.current = onRender;

  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current, undefined, { renderer: 'svg', width, height });
    chartRef.current = chart;
    return () => {
      chart.dispose();
      chartRef.current = null;
    };
    // Size changes resize the existing instance below instead of recreating it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    chartRef.current?.resize({ width, height });
  }, [width, height]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.setOption(option, { notMerge: true });
    onRenderRef.current?.(chart);
  }, [option, width, height]);

  return (
    <div
      ref={ref}
      className={className}
      style={{ width, height }}
      role="img"
      aria-label={ariaLabel}
    />
  );
}

/** Shared tooltip look for every chart. */
export const tooltipStyle = (palette: Palette) => ({
  backgroundColor: palette.bg,
  borderColor: palette.neutral,
  borderWidth: 1,
  padding: [4, 8],
  textStyle: { color: palette.fg, fontSize: 11, fontFamily: 'DM Sans, sans-serif' },
  extraCssText: 'border-radius: 6px; box-shadow: none;',
});

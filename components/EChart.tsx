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
}

/** Thin React wrapper around a tree-shaken ECharts instance (SVG renderer). */
export function EChart({ option, width, height, className, ariaLabel }: EChartProps) {
  const ref = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current, undefined, { renderer: 'svg', width, height });
    chartRef.current = chart;
    return () => {
      chart.dispose();
      chartRef.current = null;
    };
  }, [width, height]);

  useEffect(() => {
    chartRef.current?.setOption(option, { notMerge: true });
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
export const tooltipStyle = {
  backgroundColor: '#333333',
  borderColor: '#595959',
  borderWidth: 1,
  padding: [4, 8],
  textStyle: { color: '#F2F2F2', fontSize: 11, fontFamily: 'DM Sans, sans-serif' },
  extraCssText: 'border-radius: 6px; box-shadow: none;',
};

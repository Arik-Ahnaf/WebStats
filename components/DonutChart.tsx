import { usePalette } from '@/hooks/useTheme';
import { useMemo, useRef } from 'react';
import { EChart, tooltipStyle } from './EChart';
import { formatCompactDuration } from '@/utils/format';
import { placeTooltip } from '@/utils/chart-tooltip';
import styles from './DonutChart.module.css';

export interface DonutSlice {
  name: string;
  minutes: number;
  color: string;
}

interface DonutChartProps {
  slices: DonutSlice[];
  /** Small caption under the total in the middle of the ring. */
  caption: string;
  size?: number;
  /** Inner radius as a fraction of the outer radius. */
  innerRatio?: number;
  /** "large" uses the full-page dashboard's bigger center text. */
  variant?: 'compact' | 'large';
}

/** Room around the ring for a hovered slice to grow into without being cut off. */
const HOVER_SCALE = 2;
const CANVAS_PAD = HOVER_SCALE + 2;
/** Ring chart of time per site, with the total in the middle. */
export function DonutChart({ slices, caption, size = 92, innerRatio = 0.7, variant = 'compact' }: DonutChartProps) {
  const total = slices.reduce((sum, s) => sum + s.minutes, 0);
  const totalLabel = formatCompactDuration(total);
  const palette = usePalette();
  const canvasRef = useRef<HTMLDivElement>(null);
  const canvasSize = size + CANVAS_PAD * 2;
  const option = useMemo(
    () => ({
      animationDuration: 400,
      tooltip: {
        ...tooltipStyle(palette),
        trigger: 'item',
        appendTo: 'body',
        position: (point: [number, number], _p: unknown, _d: unknown, _r: unknown, box: { contentSize: [number, number] }) => {
          const rect = canvasRef.current?.getBoundingClientRect() ?? { left: 0, top: 0 };
          const root = document.documentElement;
          return placeTooltip(point, box.contentSize, rect, { width: root.clientWidth, height: root.clientHeight });
        },
        formatter: (p: { name: string; value: number; percent: number }) =>
          `${p.name}: ${formatCompactDuration(p.value)} (${Math.round(p.percent)}%)`,
      },
      series: [
        {
          type: 'pie',
          radius: [(size / 2) * innerRatio, size / 2],
          center: ['50%', '50%'],
          startAngle: 90,
          clockwise: true,
          padAngle: 3,
          avoidLabelOverlap: false,
          label: { show: false },
          labelLine: { show: false },
          itemStyle: { borderWidth: 0, borderRadius: 0 },
          emphasis: { scale: true, scaleSize: HOVER_SCALE },
          data: slices.map((s) => ({ name: s.name, value: s.minutes, itemStyle: { color: s.color } })),
        },
      ],
    }),
    [slices, size, innerRatio, palette],
  );

  return (
    <div className={`${styles.donut} ${variant === 'large' ? styles.large : ''}`} style={{ width: size, height: size }}>
      {/* The canvas is a little larger than the ring so a hovered slice has room to grow. */}
      <div ref={canvasRef} className={styles.canvas} style={{ inset: -CANVAS_PAD }}>
        <EChart option={option} width={canvasSize} height={canvasSize} ariaLabel="Time spent by website" />
      </div>
      <div className={styles.center}>
        <span className={`${styles.total} ${totalLabel.length > 4 ? styles.long : ''}`}>{totalLabel}</span>
        <span className={styles.caption}>{caption}</span>
      </div>
    </div>
  );
}

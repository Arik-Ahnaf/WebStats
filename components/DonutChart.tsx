import { usePalette } from '@/hooks/useTheme';
import { useMemo } from 'react';
import { EChart, tooltipStyle } from './EChart';
import { formatCompactDuration } from '@/utils/format';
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

/** Ring chart of time per site, with the total in the middle. */
export function DonutChart({ slices, caption, size = 92, innerRatio = 0.7, variant = 'compact' }: DonutChartProps) {
  const total = slices.reduce((sum, s) => sum + s.minutes, 0);
  const totalLabel = formatCompactDuration(total);
  const palette = usePalette();
  const option = useMemo(
    () => ({
      animationDuration: 400,
      tooltip: {
        ...tooltipStyle(palette),
        trigger: 'item',
        appendTo: 'body',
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
          emphasis: { scale: true, scaleSize: 2 },
          data: slices.map((s) => ({ name: s.name, value: s.minutes, itemStyle: { color: s.color } })),
        },
      ],
    }),
    [slices, size, innerRatio, palette],
  );

  return (
    <div className={`${styles.donut} ${variant === 'large' ? styles.large : ''}`} style={{ width: size, height: size }}>
      <EChart option={option} width={size} height={size} ariaLabel="Time spent by website" />
      <div className={styles.center}>
        <span className={`${styles.total} ${totalLabel.length > 4 ? styles.long : ''}`}>{totalLabel}</span>
        <span className={styles.caption}>{caption}</span>
      </div>
    </div>
  );
}

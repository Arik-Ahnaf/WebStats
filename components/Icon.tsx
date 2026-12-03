import type { CSSProperties } from 'react';

interface IconProps {
  src: string;
  size: number;
  /** A CSS colour, usually a theme variable such as `var(--fg-color)`. */
  color?: string;
  className?: string;
}

/** A single-colour SVG icon painted in a theme colour, so it follows the light and dark themes. */
export function Icon({ src, size, color = 'var(--fg-color)', className }: IconProps) {
  const style = { width: size, height: size, background: color, '--icon': `url("${src}")` } as CSSProperties;
  return <span className={`ws-icon${className ? ` ${className}` : ''}`} style={style} aria-hidden="true" />;
}

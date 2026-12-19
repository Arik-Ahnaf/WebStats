/** Gap between the pointer and the tooltip, and between the tooltip and the window edge. */
const TOOLTIP_GAP = 10;
const EDGE_GAP = 4;

/**
 * Places the tooltip beside the pointer, flipping and clamping it so it stays
 * inside the window. ECharts' default only knows the tiny chart box, so in the
 * popup it always put the tooltip to the left, past the window edge.
 */
export function placeTooltip(
  pointer: [number, number],
  content: [number, number],
  chartRect: { left: number; top: number },
  viewport: { width: number; height: number },
): [number, number] {
  const place = (at: number, origin: number, size: number, limit: number) => {
    const abs = origin + at;
    let pos = abs + TOOLTIP_GAP;
    if (pos + size > limit - EDGE_GAP) pos = abs - TOOLTIP_GAP - size;
    pos = Math.min(Math.max(pos, EDGE_GAP), Math.max(EDGE_GAP, limit - EDGE_GAP - size));
    return pos - origin;
  };
  return [
    place(pointer[0], chartRect.left, content[0], viewport.width),
    place(pointer[1], chartRect.top, content[1], viewport.height),
  ];
}

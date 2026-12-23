export function tooltipPosition(anchor, tooltip, viewport) {
  const margin = 8;
  const maxLeft = Math.max(margin, viewport.width - tooltip.width - margin);
  const maxTop = Math.max(margin, viewport.height - tooltip.height - margin);
  const left = anchor.left + (anchor.width - tooltip.width) / 2;
  const above = anchor.top - tooltip.height - margin;
  const top = above >= margin ? above : anchor.bottom + margin;

  return {
    left: Math.min(maxLeft, Math.max(margin, left)),
    top: Math.min(maxTop, Math.max(margin, top)),
  };
}

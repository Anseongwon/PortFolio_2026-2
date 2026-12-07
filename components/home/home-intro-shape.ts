const pointCount = 28;

export function introShape(width: number, height: number, progress: number, wash = false) {
  const diffusion = Math.sin(progress * Math.PI);
  const spread = Math.min(1, 1 - (1 - progress) ** 1.72 + (wash ? 0.095 * diffusion : 0));
  const pearl = Math.min(46, Math.max(28, Math.min(width, height) * 0.05));
  const seed = pearl * 0.49;
  const centerX = width * (0.5 + 0.026 * Math.sin(progress * Math.PI));
  const centerY = height * (0.5 - 0.024 * spread) - pearl * 0.16 * (1 - spread);
  const radiusX = seed + (width * 0.90 + 20 - seed) * spread;
  const radiusY = seed * 0.8 + (height * 0.91 + 20 - seed * 0.8) * spread;
  const bend = Math.min(1, progress * 9) * (1 - progress * 0.55);

  const points = Array.from({ length: pointCount }, (_, index) => {
    const angle = index * Math.PI * 2 / pointCount;
    const radius = 1 + bend * (
      0.095 * Math.cos(3 * angle + 0.6 + progress * 0.8)
      + 0.048 * Math.sin(2 * angle - 0.7 + progress * 0.55)
      + 0.058 * Math.sin(7 * angle + 0.8 - progress * 1.1)
      + 0.027 * Math.cos(11 * angle - 1.4 + progress * 1.5)
      + (wash ? 0.075 * diffusion * Math.sin(5 * angle + 0.4 + progress * 2) : 0)
    );
    return [centerX + Math.cos(angle) * radiusX * radius, centerY + Math.sin(angle) * radiusY * radius];
  });

  const pair = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  const segments = points.map(([x, y], index) => {
    const [beforeX, beforeY] = points[(index + pointCount - 1) % pointCount];
    const [nextX, nextY] = points[(index + 1) % pointCount];
    const [afterX, afterY] = points[(index + 2) % pointCount];
    return `C${pair(x + (nextX - beforeX) / 6, y + (nextY - beforeY) / 6)} ${pair(nextX - (afterX - x) / 6, nextY - (afterY - y) / 6)} ${pair(nextX, nextY)}`;
  });
  return `M${pair(points[0][0], points[0][1])}${segments.join("")}Z`;
}

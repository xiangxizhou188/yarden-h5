export type Point = {x: number; value: number; label: string; recordedAt: string};
export function trendGeometry(points: Point[], width: number, watering: boolean) {
  const right = width - 16, top = 16, bottom = 224;
  const min = Math.min(...points.map(point => point.value)), max = Math.max(...points.map(point => point.value)), padding = Math.max((max - min) * 0.15, 0.1);
  const low = min >= 0 ? Math.max(0, min - padding) : min - padding, high = max + padding;
  const left = Math.max(48, ...[0,1,2,3].map(index => String(Number((low + (high - low) * index / 3).toFixed(2))).length * 8 + 12));
  const first = watering ? 1 : Math.min(...points.map(point => point.x)), last = watering ? 60 : Math.max(...points.map(point => point.x));
  const x = (value: number) => first === last ? (left + right) / 2 : left + (value - first) / (last - first) * (right - left);
  const y = (value: number) => bottom - (value - low) / (high - low) * (bottom - top);
  return {left,right,top,bottom,low,high,x,y};
}

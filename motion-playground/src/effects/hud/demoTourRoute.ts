export interface TourStop { x: number; y: number; z: number }
export const round1 = (n: number) => Math.round(n * 10) / 10;
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

export function parseStopInput(raw: string): TourStop[] {
  return raw.split(/\n+/).map(line => line.trim()).filter(Boolean).map(line => {
    const [x, y, z] = line.split(/[,，\s]+/).map(Number);
    return { x: Number.isFinite(x) ? x : 0, y: Number.isFinite(y) ? y : 0, z: Number.isFinite(z) && z > 0 ? z : 1 };
  });
}
export function parseStops(raw: string): TourStop[] {
  const stops = parseStopInput(raw);
  return stops.length ? stops : [{ x: 0, y: 0, z: 1 }];
}
export const formatStops = (stops: TourStop[]) => stops.map(stop => `${round1(stop.x)},${round1(stop.y)},${round1(stop.z)}`).join("\n");
export function routePoint(x: number, y: number, zoom: number): TourStop {
  return { x: round1(clamp(x, 0, 1) * 100 - 50), y: round1(clamp(y, 0, 1) * 100 - 50), z: round1(clamp(zoom, 1, 3)) };
}
export function resizeStops(stops: TourStop[], count: number, zoom: number): TourStop[] {
  return Array.from({ length: count }, (_, index) => stops[index] ?? routePoint(.5, .5, zoom));
}

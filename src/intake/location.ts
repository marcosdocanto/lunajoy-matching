import { states } from "./catalog";

type Coordinates = Pick<
  GeolocationCoordinates,
  "latitude" | "longitude" | "accuracy"
>;
type Boundaries = Record<string, [number, number][][]>;

// Simplified U.S. Census state polygons (2024, 1:500,000). Keep the location
// and accuracy on the device. Only a state code can enter the intake.
export function stateAt(
  { latitude, longitude, accuracy }: Coordinates,
  shapes: Boundaries,
) {
  if (![latitude, longitude, accuracy].every(Number.isFinite) || accuracy < 0)
    return;
  // Work in local metres. Avoid suggesting a state when the reported
  // accuracy circle touches a border, allowing for simplified shorelines.
  const xScale = 111320 * Math.cos((latitude * Math.PI) / 180);
  const limit = (accuracy + 150) ** 2;
  let match;
  for (const [state, rings] of Object.entries(shapes)) {
    let inside = false;
    let nearEdge = false;
    for (const ring of rings) {
      const [lon, lat] = ring[ring.length - 1];
      let x = (lon - longitude) * xScale;
      let y = (lat - latitude) * 111320;
      for (const [lng, lat] of ring) {
        const u = (lng - longitude) * xScale;
        const v = (lat - latitude) * 111320;
        const dx = u - x,
          dy = v - y;
        if (y > 0 !== v > 0 && x - (y * dx) / dy > 0) inside = !inside;
        const length2 = dx * dx + dy * dy;
        if (length2) {
          const t = Math.max(0, Math.min(1, -(x * dx + y * dy) / length2));
          if ((x + t * dx) ** 2 + (y + t * dy) ** 2 <= limit) nearEdge = true;
        }
        x = u;
        y = v;
      }
    }
    if (inside) {
      if (nearEdge || match) return;
      match = state;
    }
  }
  return match;
}

export async function currentState() {
  const { coords } = await new Promise<GeolocationPosition>((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      maximumAge: 120000,
      timeout: 8000,
    }),
  );
  const response = await fetch("/states.json");
  if (!response.ok) throw new Error("Unavailable boundaries");
  const code = stateAt(coords, await response.json());
  return states.find((state) => state === code);
}

/** Address search (Nominatim) helpers: pure, so the network call stays a thin wrapper around them. */
export type GeocodeResult = { label: string; lat: number; lng: number };

const MIN_QUERY = 3;
const MAX_QUERY = 200;

export function validateQuery(input: string): { ok: true; query: string } | { ok: false; error: string } {
  const query = input.trim();
  if (query.length < MIN_QUERY) return { ok: false, error: "Введи хоча б 3 символи адреси" };
  if (query.length > MAX_QUERY) return { ok: false, error: "Адреса задовга" };
  return { ok: true, query };
}

export function buildSearchUrl(query: string, base: string, countryCodes: string): string {
  const u = new URL(base);
  u.searchParams.set("q", query);
  u.searchParams.set("format", "jsonv2");
  u.searchParams.set("limit", "5");
  u.searchParams.set("countrycodes", countryCodes);
  u.searchParams.set("accept-language", "uk");
  return u.toString();
}

/** Same server as the search, its «what is at this point» side. */
export function buildReverseUrl(lat: number, lng: number, base: string): string {
  const u = new URL(base);
  u.pathname = u.pathname.replace(/search$/, "reverse");
  u.searchParams.set("lat", String(lat));
  u.searchParams.set("lon", String(lng));
  u.searchParams.set("format", "jsonv2");
  u.searchParams.set("zoom", "18");
  u.searchParams.set("accept-language", "uk");
  return u.toString();
}

/** «вулиця, номер, місто», or null when the place has no street. */
export function parseReverse(json: unknown): string | null {
  const a = (json as { address?: unknown } | null)?.address;
  if (typeof a !== "object" || a === null) return null;
  const get = (...keys: string[]) => keys.map((k) => (a as Record<string, unknown>)[k]).find((v) => typeof v === "string" && v !== "");
  const street = get("road", "square", "pedestrian");
  if (!street) return null;
  return [street, get("house_number"), get("city", "town", "village", "hamlet")].filter(Boolean).join(", ");
}

export function parseNominatim(json: unknown): GeocodeResult[] {
  if (!Array.isArray(json)) return [];
  const out: GeocodeResult[] = [];
  for (const item of json) {
    if (typeof item !== "object" || item === null) continue;
    const { display_name, lat, lon } = item as Record<string, unknown>;
    if (typeof display_name !== "string" || display_name === "") continue;
    const la = Number(lat);
    const ln = Number(lon);
    if (!Number.isFinite(la) || !Number.isFinite(ln) || Math.abs(la) > 90 || Math.abs(ln) > 180) continue;
    out.push({ label: display_name, lat: la, lng: ln });
  }
  return out;
}

/** Nominatim's «1, вулиця, район, місто, індекс, країна» as a two-line result. */
export function splitLabel(label: string): { title: string; place: string } {
  const parts = label.split(",").map((s) => s.trim()).filter((s) => s !== "" && s !== "Україна" && !/^\d{5}$/.test(s));
  const numberFirst = parts.length > 1 && /^\d/.test(parts[0]);
  const title = numberFirst ? `${parts[1]}, ${parts[0]}` : (parts[0] ?? label);
  return { title, place: parts.slice(numberFirst ? 2 : 1).join(", ") };
}

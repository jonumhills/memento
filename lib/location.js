// DevFest DC 2026 seed/fallback — used whenever GPS is missing or reverse
// geocoding fails, so the demo always has a clean result.
export const SEED_EVENT = {
  eventName: "DevFest DC 2026",
  location: "Arlington, Virginia",
  date: "2026-08-28T15:00:00",
};

// Free, keyless reverse-geocoding endpoint — fine for a client-side demo call.
export async function reverseGeocode(lat, lon) {
  const res = await fetch(
    `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`,
    { signal: AbortSignal.timeout(6000) }
  );
  if (!res.ok) throw new Error("reverse geocode failed");
  const data = await res.json();
  const city = data.city || data.locality || data.principalSubdivision;
  const region = data.principalSubdivision || data.countryName;
  const label = [city, region].filter(Boolean).join(", ");
  if (!label) throw new Error("no location label");
  return label;
}

// Best-effort: real GPS -> real reverse geocode -> DevFest DC 2026 fallback.
export async function resolveLocation({ lat, lon }) {
  if (lat != null && lon != null) {
    try {
      const label = await reverseGeocode(lat, lon);
      return { location: label, eventName: guessEventName(label), source: "gps" };
    } catch {
      // fall through to seed
    }
  }
  return { location: SEED_EVENT.location, eventName: SEED_EVENT.eventName, source: "seed" };
}

function guessEventName(label) {
  if (/arlington|washington|dc/i.test(label)) return SEED_EVENT.eventName;
  return `A moment in ${label.split(",")[0]}`;
}

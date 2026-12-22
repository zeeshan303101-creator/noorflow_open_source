import { CITIES, CityPreset } from './prayerTimes';

export interface ReverseGeocodeCandidate {
  city?: string | null;
  district?: string | null;
  subregion?: string | null;
  region?: string | null;
  isoCountryCode?: string | null;
  country?: string | null;
}

/**
 * Formats a human-readable city label from reverse-geocode metadata, falling back
 * to the nearest preset city (within ~1.2 deg) or formatted coordinates if geocoding
 * is unavailable or offline.
 */
export function resolveGpsCityLabel(
  lat: number,
  lng: number,
  place?: ReverseGeocodeCandidate | null
): string {
  const locality =
    place?.city?.trim() ||
    place?.district?.trim() ||
    place?.subregion?.trim() ||
    place?.region?.trim();

  if (locality) {
    const country = place?.isoCountryCode?.trim() || place?.country?.trim() || '';
    return country ? `${locality}, ${country}` : locality;
  }

  let bestCity: string | null = null;
  let bestDistSq = Number.POSITIVE_INFINITY;
  for (const c of CITIES) {
    const dLat = c.lat - lat;
    const dLng = c.lng - lng;
    const distSq = dLat * dLat + dLng * dLng;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestCity = c.name;
    }
  }

  // Within ~1.2 degrees (~130 km) we can show nearest known preset city cleanly
  if (bestCity && bestDistSq <= 1.44) {
    return bestCity;
  }

  return `${lat.toFixed(2)}, ${lng.toFixed(2)}`;
}

/**
 * Races an async location call against a timeout so indoor Android GPS never hangs indefinitely.
 */
export function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('GPS_TIMEOUT')), timeoutMs);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

/**
 * Searches matching global cities offline first, and queries OpenStreetMap Nominatim
 * for any town, city, or country worldwide when online.
 */
export async function searchWorldwideLocations(queryText: string): Promise<CityPreset[]> {
  const q = queryText.trim();
  if (q.length < 2) return [];
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = setTimeout(() => controller?.abort(), 4500);
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=8&addressdetails=1&q=${encodeURIComponent(
      q
    )}`;
    const res = await fetch(url, {
      signal: controller?.signal,
      headers: {
        Accept: 'application/json',
        'Accept-Language': 'en',
        'User-Agent': 'NoorFlow/1.0',
      },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as Array<{
      display_name?: string;
      lat?: string;
      lon?: string;
      address?: {
        city?: string;
        town?: string;
        village?: string;
        state?: string;
        country?: string;
        country_code?: string;
      };
    }>;
    if (!Array.isArray(data)) return [];
    const seen = new Set<string>();
    const results: CityPreset[] = [];
    for (const item of data) {
      const lat = Number(item.lat);
      const lng = Number(item.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const addr = item.address;
      const place =
        addr?.city ||
        addr?.town ||
        addr?.village ||
        addr?.state ||
        item.display_name?.split(',')[0]?.trim() ||
        'Location';
      const cc = addr?.country_code ? addr.country_code.toUpperCase() : addr?.country || '';
      const label = cc ? `${place}, ${cc}` : place;
      if (seen.has(label)) continue;
      seen.add(label);
      results.push({ name: label, lat, lng });
    }
    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

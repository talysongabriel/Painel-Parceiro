export interface RouteCalculationResult {
  distanceKm: number;
  durationMinutes: number;
  source: 'google_maps' | 'fallback_estimate';
}

const GOOGLE_MAPS_KEY =
  (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY ||
  'AIzaSyBep-DYEUjAB0u-szvdZdVt4zgpGNpYVcs';

/**
 * Calculates real driving distance and duration using Google Maps Routes API (New).
 * Falls back safely to an estimated calculation if Google Maps is unreachable or exceeds limits.
 */
export async function calculateRouteDistance(
  originAddress: string,
  destinationAddress: string
): Promise<RouteCalculationResult> {
  const origin = originAddress.trim();
  const destination = destinationAddress.trim();

  if (!origin || !destination) {
    return { distanceKm: 2.5, durationMinutes: 10, source: 'fallback_estimate' };
  }

  // 1. Try Google Maps Routes API (Modern & Cost-Effective v2 endpoint)
  if (GOOGLE_MAPS_KEY) {
    try {
      const response = await fetch(
        'https://routes.googleapis.com/directions/v2:computeRoutes',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': GOOGLE_MAPS_KEY,
            'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters',
          },
          body: JSON.stringify({
            origin: { address: origin },
            destination: { address: destination },
            travelMode: 'DRIVE',
            routingPreference: 'TRAFFIC_UNAWARE',
          }),
        }
      );

      if (response.ok) {
        const data = await response.json();
        if (data.routes && data.routes.length > 0) {
          const route = data.routes[0];
          const meters = Number(route.distanceMeters) || 0;
          const durationStr = route.duration || '0s'; // e.g., "300s"
          const seconds = parseInt(durationStr.replace('s', ''), 10) || 0;

          const distanceKm = Number((meters / 1000).toFixed(1));
          const durationMinutes = Math.max(1, Math.round(seconds / 60));

          if (distanceKm > 0) {
            return {
              distanceKm,
              durationMinutes,
              source: 'google_maps',
            };
          }
        }
      } else {
        console.warn('Google Maps Routes API response note:', response.status);
      }
    } catch (err) {
      console.warn('Google Maps calculation error:', err);
    }
  }

  // 2. Intelligent Fallback: Generates a reasonable local estimate (~3 km)
  return {
    distanceKm: 3.0,
    durationMinutes: 12,
    source: 'fallback_estimate',
  };
}

/**
 * Calculates delivery fee based on Supabase platform_settings:
 * Formula: base_delivery_fee + (distanceKm * price_per_km)
 */
export function calculateDeliveryPrice(
  distanceKm: number,
  baseFee: number,
  pricePerKm: number
): number {
  const calculated = baseFee + distanceKm * pricePerKm;
  return Number(Math.max(baseFee, calculated).toFixed(2));
}

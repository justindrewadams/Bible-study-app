/**
 * Where you are, for "Near me". Asked only when you tap Near me, used on this device to find the nearest
 * Bible places, and never sent anywhere or saved. In the iPhone and Android apps the phone's own location
 * service is used (one clear permission prompt); on the website, the browser's.
 */
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';

export interface Here {
  lat: number;
  lon: number;
}

export class LocationError extends Error {
  constructor(
    public why: 'denied' | 'unavailable',
    message: string,
  ) {
    super(message);
  }
}

const DENIED = 'Location is turned off for Ancient Pathfinder. To use Near me, allow location in your settings, then try again.';
const UNAVAILABLE = 'Your location couldn’t be found just now. Please try again in a moment.';

export async function whereAmI(): Promise<Here> {
  if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('Geolocation')) {
    try {
      let perm = await Geolocation.checkPermissions();
      if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') perm = await Geolocation.requestPermissions({ permissions: ['coarseLocation'] });
      if (perm.location === 'denied' && perm.coarseLocation !== 'granted') throw new LocationError('denied', DENIED);
      const p = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 20000, maximumAge: 300000 });
      return { lat: p.coords.latitude, lon: p.coords.longitude };
    } catch (e) {
      if (e instanceof LocationError) throw e;
      throw new LocationError(/denied|permission/i.test(String((e as Error)?.message)) ? 'denied' : 'unavailable', /denied|permission/i.test(String((e as Error)?.message)) ? DENIED : UNAVAILABLE);
    }
  }
  if (!navigator.geolocation) throw new LocationError('unavailable', 'This browser can’t share your location.');
  return new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
      (e) => reject(new LocationError(e.code === e.PERMISSION_DENIED ? 'denied' : 'unavailable', e.code === e.PERMISSION_DENIED ? DENIED : UNAVAILABLE)),
      { enableHighAccuracy: false, timeout: 20000, maximumAge: 300000 },
    ),
  );
}

import type { LatLng } from '@previa/core';
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';

// Asks for foreground permission once and reads one position. Denial or any
// error leaves it null, and the venue list falls back to alphabetical.
export function useHere(): LatLng | null {
  const [here, setHere] = useState<LatLng | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) return;
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (live) setHere({ lat: coords.latitude, lng: coords.longitude });
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return here;
}

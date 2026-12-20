"use client";

import { useEffect, useRef } from "react";
import { useMap, useApiIsLoaded } from "@vis.gl/react-google-maps";

type LatLngLiteral = google.maps.LatLngLiteral;

function pointKey(point: LatLngLiteral | null): string | null {
  if (!point) return null;
  return `${point.lat},${point.lng}`;
}

export function DirectionsLayer({
  origin,
  destination,
  suppressMarkers = true,
}: {
  origin: LatLngLiteral | null;
  destination: LatLngLiteral | null;
  suppressMarkers?: boolean;
}) {
  const map = useMap();
  const isLoaded = useApiIsLoaded();
  const rendererRef = useRef<google.maps.DirectionsRenderer | null>(null);
  const fittedRouteRef = useRef<string | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    if (!isLoaded || !map) return;

    const renderer = new google.maps.DirectionsRenderer({
      map,
      suppressMarkers,
      // Keep the zoom and pan the rider (or viewer) has chosen.
      preserveViewport: true,
    });
    rendererRef.current = renderer;

    return () => {
      renderer.setMap(null);
      rendererRef.current = null;
      fittedRouteRef.current = null;
    };
  }, [isLoaded, map, suppressMarkers]);

  useEffect(() => {
    const renderer = rendererRef.current;
    if (!isLoaded || !map || !renderer) return;

    if (!origin || !destination) {
      renderer.setMap(null);
      fittedRouteRef.current = null;
      return;
    }

    renderer.setMap(map);

    // Fit once per destination so a rider moving does not reset zoom.
    // A new destination (for example pickup → drop-off) fits again.
    const routeKey = pointKey(destination);
    const requestId = ++requestIdRef.current;
    const directionsService = new google.maps.DirectionsService();

    directionsService.route(
      {
        origin,
        destination,
        travelMode: google.maps.TravelMode.DRIVING,
      },
      (result, status) => {
        if (requestId !== requestIdRef.current) return;
        if (status !== google.maps.DirectionsStatus.OK || !result || !rendererRef.current) return;

        rendererRef.current.setDirections(result);

        if (routeKey && fittedRouteRef.current !== routeKey) {
          const bounds = result.routes[0]?.bounds;
          if (bounds) {
            map.fitBounds(bounds, 48);
          }
          fittedRouteRef.current = routeKey;
        }
      }
    );
  }, [isLoaded, map, origin?.lat, origin?.lng, destination?.lat, destination?.lng]);

  return null;
}

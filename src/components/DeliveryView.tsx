/// <reference types="google.maps" />
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { CheckCircle2, Clock, MapPin, Navigation, Package, Search, Truck } from 'lucide-react';
import {
  SAMPLE_DELIVERIES,
  SHAPES_HUBS,
  resolveShipmentForCity,
  type DeliveryShipment,
  type ShapesHubLocation,
} from '../data/shapesData';
import type { CmsPageContent, GadgetOrder } from '../types/marketplace';

interface DeliveryViewProps {
  orders: GadgetOrder[];
  theme: 'light' | 'dark';
  deliveryOverrides?: CmsPageContent['delivery'];
}

interface RouteStats {
  distanceText: string;
  durationText: string;
}

type ComputeRoutesPromise = ReturnType<
  typeof google.maps.routes.Route.computeRoutes
>;

function DeliveryRouteLayer({
  origin,
  destination,
  onStats,
  onRouteError,
}: {
  origin: google.maps.LatLngLiteral;
  destination: google.maps.LatLngLiteral;
  onStats: (stats: RouteStats | null) => void;
  onRouteError: (msg: string | null) => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ComputeRoutesPromise;
  } | null>(null);
  const onStatsRef = useRef(onStats);
  const onErrorRef = useRef(onRouteError);

  useEffect(() => {
    onStatsRef.current = onStats;
    onErrorRef.current = onRouteError;
  }, [onStats, onRouteError]);

  const originLat = origin.lat;
  const originLng = origin.lng;
  const destLat = destination.lat;
  const destLng = destination.lng;

  useEffect(() => {
    if (!routesLib || !map) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      return;
    }

    const requestKey = `${originLat},${originLng}->${destLat},${destLng}:DRIVING`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    const reusesInFlight = inFlightRef.current?.key === requestKey;
    let activePromise: ComputeRoutesPromise;

    if (reusesInFlight && inFlightRef.current) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: { lat: originLat, lng: originLng },
        destination: { lat: destLat, lng: destLng },
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        if (!routes || routes.length === 0) {
          onStatsRef.current(null);
          onErrorRef.current('Direct regional air-courier corridor active.');
          return;
        }

        const route = routes[0];
        const newPolylines = route.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#D94E28',
            strokeOpacity: 0.92,
            strokeWeight: 4,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (route.viewport) {
          map.fitBounds(route.viewport, 48);
        }

        const km = typeof route.distanceMeters === 'number'
          ? `${(route.distanceMeters / 1000).toFixed(1)} km`
          : 'Direct';
        const mins = typeof route.durationMillis === 'number'
          ? Math.max(1, Math.round(route.durationMillis / 60000))
          : null;
        const durationText = mins !== null
          ? mins >= 60
            ? `${Math.floor(mins / 60)}h ${mins % 60}m`
            : `${mins} min`
          : 'Live ETA';

        onStatsRef.current({ distanceText: km, durationText });
        onErrorRef.current(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('429')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onStatsRef.current(null);
        onErrorRef.current('Route telemetry temporarily unavailable; showing live coordinates.');
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originLat, originLng, destLat, destLng]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

function DeliveryMapCanvas({
  shipment,
  mapViewMode,
  selectedHub,
  onSelectHub,
  theme,
  onStats,
  onRouteError,
}: {
  shipment: DeliveryShipment;
  mapViewMode: 'shipment' | 'hubs';
  selectedHub: ShapesHubLocation | null;
  onSelectHub: (hub: ShapesHubLocation | null) => void;
  theme: 'light' | 'dark';
  onStats: (stats: RouteStats | null) => void;
  onRouteError: (msg: string | null) => void;
}) {
  const map = useMap();
  const loadingStatus = useApiLoadingStatus();
  const [openPin, setOpenPin] = useState<'origin' | 'courier' | 'dest' | null>('courier');
  const [originMarker, setOriginMarker] = useState<google.maps.marker.AdvancedMarkerElement | null>(null);
  const [courierMarker, setCourierMarker] = useState<google.maps.marker.AdvancedMarkerElement | null>(null);
  const [destMarker, setDestMarker] = useState<google.maps.marker.AdvancedMarkerElement | null>(null);
  const [hubMarker, setHubMarker] = useState<google.maps.marker.AdvancedMarkerElement | null>(null);

  const handleOriginRef = useCallback((m: google.maps.marker.AdvancedMarkerElement | null) => {
    setOriginMarker(m);
  }, []);
  const handleCourierRef = useCallback((m: google.maps.marker.AdvancedMarkerElement | null) => {
    setCourierMarker(m);
  }, []);
  const handleDestRef = useCallback((m: google.maps.marker.AdvancedMarkerElement | null) => {
    setDestMarker(m);
  }, []);

  useEffect(() => {
    if (!map) return;
    if (mapViewMode === 'hubs') {
      if (selectedHub) {
        map.panTo(selectedHub.coords);
        map.setZoom(12);
      } else {
        map.panTo({ lat: 36, lng: 12 });
        map.setZoom(2);
      }
    } else {
      map.panTo(shipment.courierCoords);
    }
  }, [map, mapViewMode, selectedHub, shipment.courierCoords]);

  if (
    loadingStatus === APILoadingStatus.FAILED ||
    loadingStatus === APILoadingStatus.AUTH_FAILURE
  ) {
    return (
      <div className="w-full h-[360px] sm:h-[440px] bg-[#EBEBE6] dark:bg-[#232320] rounded-xl border border-[#E4E4E0] dark:border-[#2A2A27] flex flex-col items-center justify-center p-6 text-center space-y-2">
        <MapPin className="w-6 h-6 text-[#D94E28]" />
        <p className="text-sm font-semibold text-[#141413] dark:text-[#F4F4F0]">
          Google Maps could not initialize
        </p>
        <p className="text-xs text-[#686763] dark:text-[#A1A19B] max-w-md">
          Check your network or Maps API key configuration. Tracking checkpoints remain active
          alongside the map.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full h-[360px] sm:h-[440px] rounded-xl overflow-hidden border border-[#E4E4E0] dark:border-[#2A2A27]">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={shipment.courierCoords}
        defaultZoom={11}
        colorScheme={theme === 'dark' ? 'DARK' : 'LIGHT'}
        gestureHandling="greedy"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        className="w-full h-full"
      >
        {mapViewMode === 'shipment' ? (
          <>
            <DeliveryRouteLayer
              origin={shipment.originCoords}
              destination={shipment.destinationCoords}
              onStats={onStats}
              onRouteError={onRouteError}
            />

            <AdvancedMarker
              ref={handleOriginRef}
              position={shipment.originCoords}
              onClick={() => setOpenPin('origin')}
              title={shipment.originName}
            >
              <Pin background="#141413" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
            </AdvancedMarker>

            <AdvancedMarker
              ref={handleCourierRef}
              position={shipment.courierCoords}
              onClick={() => setOpenPin('courier')}
              title={shipment.courierName}
            >
              <Pin background="#D94E28" borderColor="#FFFFFF" glyphColor="#FFFFFF" scale={1.15} />
            </AdvancedMarker>

            <AdvancedMarker
              ref={handleDestRef}
              position={shipment.destinationCoords}
              onClick={() => setOpenPin('dest')}
              title={shipment.destinationCity}
            >
              <Pin background="#0F766E" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
            </AdvancedMarker>

            {openPin === 'origin' && originMarker && (
              <InfoWindow anchor={originMarker} onCloseClick={() => setOpenPin(null)}>
                <div className="text-xs text-[#141413] space-y-0.5">
                  <p className="font-semibold">Dispatch Hub</p>
                  <p>{shipment.originName}</p>
                </div>
              </InfoWindow>
            )}

            {openPin === 'courier' && courierMarker && (
              <InfoWindow anchor={courierMarker} onCloseClick={() => setOpenPin(null)}>
                <div className="text-xs text-[#141413] space-y-0.5">
                  <p className="font-semibold">{shipment.courierName}</p>
                  <p>{shipment.status} · {shipment.etaLabel}</p>
                </div>
              </InfoWindow>
            )}

            {openPin === 'dest' && destMarker && (
              <InfoWindow anchor={destMarker} onCloseClick={() => setOpenPin(null)}>
                <div className="text-xs text-[#141413] space-y-0.5">
                  <p className="font-semibold">Destination</p>
                  <p>{shipment.destinationCity}</p>
                </div>
              </InfoWindow>
            )}
          </>
        ) : (
          <>
            {SHAPES_HUBS.map((hub) => (
              <AdvancedMarker
                key={hub.id}
                ref={selectedHub?.id === hub.id ? setHubMarker : undefined}
                position={hub.coords}
                onClick={() => onSelectHub(hub)}
                title={hub.name}
              >
                <Pin background="#D94E28" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
              </AdvancedMarker>
            ))}

            {selectedHub && hubMarker && (
              <InfoWindow anchor={hubMarker} onCloseClick={() => onSelectHub(null)}>
                <div className="text-xs text-[#141413] space-y-1 max-w-[210px]">
                  <p className="font-semibold">{selectedHub.name}</p>
                  <p>{selectedHub.address}</p>
                  <p className="text-[#686763]">{selectedHub.hours}</p>
                </div>
              </InfoWindow>
            )}
          </>
        )}
      </GoogleMap>
    </div>
  );
}

export function DeliveryView({ orders, theme, deliveryOverrides }: DeliveryViewProps) {
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  const allShipments = useMemo<DeliveryShipment[]>(() => {
    const orderShipments = orders.map((ord) =>
      resolveShipmentForCity(ord.shippingCity, ord.id, ord.itemTitle, ord.status),
    );
    return [...orderShipments, ...SAMPLE_DELIVERIES];
  }, [orders]);

  const [selectedTrackingId, setSelectedTrackingId] = useState(
    allShipments[0]?.trackingId || SAMPLE_DELIVERIES[0].trackingId,
  );
  const [trackingInput, setTrackingInput] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [mapViewMode, setMapViewMode] = useState<'shipment' | 'hubs'>('shipment');
  const [selectedHub, setSelectedHub] = useState<ShapesHubLocation | null>(SHAPES_HUBS[0]);
  const [routeStats, setRouteStats] = useState<RouteStats | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  const activeShipment =
    allShipments.find((s) => s.trackingId === selectedTrackingId) || allShipments[0];

  const handleTrackingLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const q = trackingInput.trim().toUpperCase();
    if (!q) return;
    const match = allShipments.find(
      (s) => s.trackingId.toUpperCase().includes(q) || s.itemTitle.toUpperCase().includes(q),
    );
    if (match) {
      setSelectedTrackingId(match.trackingId);
      setMapViewMode('shipment');
      setLookupError(null);
    } else {
      setLookupError(`No Shapes shipment matched "${trackingInput.trim()}". Try SHP-2026-8841.`);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E4E4E0] dark:border-[#2A2A27] pb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141413] dark:text-[#F4F4F0]">
            {deliveryOverrides?.headline || 'Delivery & Live Courier Maps'}
          </h1>
          <p className="text-sm text-[#686763] dark:text-[#A1A19B] max-w-2xl">
            {deliveryOverrides?.subtitle ||
              'Track active Shapes Devices dispatches with live route telemetry, courier coordinates, and worldwide calibration hub coverage.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg">
          <button
            type="button"
            onClick={() => setMapViewMode('shipment')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              mapViewMode === 'shipment'
                ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413]'
                : 'text-[#686763] dark:text-[#A1A19B]'
            }`}
          >
            Live Route Tracker
          </button>
          <button
            type="button"
            onClick={() => setMapViewMode('hubs')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              mapViewMode === 'hubs'
                ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413]'
                : 'text-[#686763] dark:text-[#A1A19B]'
            }`}
          >
            Shapes Devices Hubs ({SHAPES_HUBS.length})
          </button>
        </div>
      </div>

      {/* Tracking Code Search + Active Shipments Selector */}
      <div className="bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-4 sm:p-5 space-y-4">
        <form onSubmit={handleTrackingLookup} className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#686763] dark:text-[#A1A19B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={trackingInput}
              onChange={(e) => setTrackingInput(e.target.value)}
              placeholder="Enter tracking ID (e.g. SHP-2026-8841 or SHP-2026-8819)"
              aria-label="Tracking ID lookup"
              className="w-full pl-9 pr-3 py-2 text-sm bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg text-[#141413] dark:text-[#F4F4F0] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F4F0]"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium bg-[#D94E28] text-white rounded-lg hover:bg-[#BF411F] transition-colors whitespace-nowrap"
          >
            Track Shipment
          </button>
        </form>

        {lookupError && <p className="text-xs text-[#D94E28]">{lookupError}</p>}

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
          {allShipments.map((s) => (
            <button
              key={s.trackingId}
              type="button"
              onClick={() => {
                setSelectedTrackingId(s.trackingId);
                setMapViewMode('shipment');
                setLookupError(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 transition-colors ${
                selectedTrackingId === s.trackingId && mapViewMode === 'shipment'
                  ? 'bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] border-[#141413] dark:border-[#F4F4F0]'
                  : 'bg-[#F7F7F5] dark:bg-[#232320] text-[#686763] dark:text-[#A1A19B] border-[#E4E4E0] dark:border-[#2A2A27] hover:text-[#141413] dark:hover:text-[#F4F4F0]'
              }`}
            >
              <span className="font-mono">{s.trackingId}</span> · {s.status}
            </button>
          ))}
        </div>
      </div>

      {/* Main Map + Telemetry Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-3">
          {mapsApiKey ? (
            <APIProvider apiKey={mapsApiKey} language="en" region="US" libraries={['routes', 'marker']}>
              <DeliveryMapCanvas
                shipment={activeShipment}
                mapViewMode={mapViewMode}
                selectedHub={selectedHub}
                onSelectHub={setSelectedHub}
                theme={theme}
                onStats={setRouteStats}
                onRouteError={setRouteError}
              />
            </APIProvider>
          ) : (
            <div className="w-full h-[360px] sm:h-[440px] bg-[#EBEBE6] dark:bg-[#232320] rounded-xl border border-[#E4E4E0] dark:border-[#2A2A27] flex flex-col items-center justify-center p-6 text-center space-y-2">
              <MapPin className="w-6 h-6 text-[#D94E28]" />
              <p className="text-sm font-semibold text-[#141413] dark:text-[#F4F4F0]">
                Interactive Map Key Pending
              </p>
              <p className="text-xs text-[#686763] dark:text-[#A1A19B] max-w-md">
                Google Maps API key (`VITE_GOOGLE_MAPS_API_KEY`) will activate interactive map tiles
                once the dev server restarts with provisioned secrets.
              </p>
            </div>
          )}

          {mapViewMode === 'shipment' && (
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#686763] dark:text-[#A1A19B] px-1">
              <span>
                Origin: <strong className="text-[#141413] dark:text-[#F4F4F0]">{activeShipment.originName}</strong> →{' '}
                <strong className="text-[#141413] dark:text-[#F4F4F0]">{activeShipment.destinationCity}</strong>
              </span>
              {routeStats ? (
                <span className="font-mono tabular-nums text-[#141413] dark:text-[#F4F4F0]">
                  {routeStats.distanceText} · {routeStats.durationText}
                </span>
              ) : (
                routeError && <span>{routeError}</span>
              )}
            </div>
          )}
        </div>

        {/* Right Panel: Shipment Details & Checkpoints OR Hub Directory */}
        <div className="lg:col-span-5 bg-white dark:bg-[#191918] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-xl p-5 space-y-5">
          {mapViewMode === 'shipment' ? (
            <>
              <div className="flex items-start justify-between gap-3 border-b border-[#F0F0EC] dark:border-[#262623] pb-4">
                <div className="space-y-1 min-w-0">
                  <p className="font-mono text-xs text-[#D94E28] font-medium">
                    {activeShipment.trackingId} · {activeShipment.status}
                  </p>
                  <h2 className="font-display text-lg font-semibold text-[#141413] dark:text-[#F4F4F0] truncate">
                    {activeShipment.itemTitle}
                  </h2>
                  <p className="text-xs text-[#686763] dark:text-[#A1A19B]">
                    {activeShipment.courierName} · {activeShipment.serviceTier}
                  </p>
                </div>
                <Truck className="w-5 h-5 text-[#D94E28] shrink-0" />
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs bg-[#F7F7F5] dark:bg-[#232320] border border-[#E4E4E0] dark:border-[#2A2A27] rounded-lg p-3.5">
                <div>
                  <p className="text-[#686763] dark:text-[#A1A19B] flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Estimated Window</span>
                  </p>
                  <p className="font-semibold text-[#141413] dark:text-[#F4F4F0] mt-0.5">
                    {routeStats ? `${routeStats.durationText} (${routeStats.distanceText})` : activeShipment.etaLabel}
                  </p>
                </div>
                <div>
                  <p className="text-[#686763] dark:text-[#A1A19B] flex items-center gap-1">
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Destination</span>
                  </p>
                  <p className="font-semibold text-[#141413] dark:text-[#F4F4F0] mt-0.5 truncate">
                    {activeShipment.destinationCity}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-[#141413] dark:text-[#F4F4F0] flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-[#D94E28]" />
                  <span>Delivery Checkpoints</span>
                </h3>
                <ol className="space-y-3">
                  {activeShipment.checkpoints.map((cp, idx) => (
                    <li key={idx} className="flex items-start gap-3">
                      <CheckCircle2
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          cp.done
                            ? 'text-[#D94E28]'
                            : 'text-[#686763]/40 dark:text-[#A1A19B]/40'
                        }`}
                      />
                      <div className="flex-1 min-w-0 flex items-baseline justify-between gap-2">
                        <div>
                          <p
                            className={`text-xs font-medium ${
                              cp.done
                                ? 'text-[#141413] dark:text-[#F4F4F0]'
                                : 'text-[#686763] dark:text-[#A1A19B]'
                            }`}
                          >
                            {cp.label}
                          </p>
                          <p className="text-[11px] text-[#686763] dark:text-[#A1A19B]">
                            {cp.location}
                          </p>
                        </div>
                        <span className="font-mono text-[11px] text-[#686763] dark:text-[#A1A19B] shrink-0">
                          {cp.time}
                        </span>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-[#141413] dark:text-[#F4F4F0]">
                Shapes Devices Dispatch &amp; Service Hubs
              </h2>
              <div className="space-y-3">
                {SHAPES_HUBS.map((hub) => (
                  <button
                    key={hub.id}
                    type="button"
                    onClick={() => setSelectedHub(hub)}
                    className={`w-full text-left p-3.5 rounded-lg border transition-colors ${
                      selectedHub?.id === hub.id
                        ? 'bg-[#F7F7F5] dark:bg-[#232320] border-[#D94E28]'
                        : 'border-[#E4E4E0] dark:border-[#2A2A27] hover:bg-[#FAF9F6] dark:hover:bg-[#232320]'
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#141413] dark:text-[#F4F4F0]">
                      {hub.name}
                    </p>
                    <p className="text-xs text-[#686763] dark:text-[#A1A19B] mt-0.5">
                      {hub.address}
                    </p>
                    <p className="text-[11px] text-[#D94E28] mt-1">{hub.hours}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

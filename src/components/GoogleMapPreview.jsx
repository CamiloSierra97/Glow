import { useEffect, useRef, useState } from "react";
import { extractAddressFields, isGoogleMapsConfigured, loadGoogleMaps } from "../lib/googleMaps";
import { GlowSpinner } from "./ui/GlowLoader";

const DEFAULT_CENTER = { lat: 4.5709, lng: -74.2973 };
const MAP_ERROR = "No se pudo cargar el mapa. Puedes continuar con la dirección escrita.";
const ADDRESS_LOOKUP_ERROR =
  "Pin colocado, pero no se pudo completar la dirección. Verifica que Geocoding API esté habilitada o escríbela manualmente.";
const ADDRESS_NOT_FOUND =
  "Pin colocado. No encontramos una dirección para ese punto; puedes escribirla manualmente.";

export default function GoogleMapPreview({
  location,
  onLocationSelect,
  compact = false,
  showHeader = true,
}) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const mapClickListenerRef = useRef(null);
  const markerDragListenerRef = useRef(null);
  const locationRef = useRef(location);
  const onLocationSelectRef = useRef(onLocationSelect);
  const geocoderRef = useRef(null);
  const selectionRequestRef = useRef(0);
  const selectMapLocationRef = useRef(null);
  const updateMarkerRef = useRef(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState("");
  const [selectionStatus, setSelectionStatus] = useState("");
  const configured = isGoogleMapsConfigured();

  useEffect(() => {
    locationRef.current = location;
    onLocationSelectRef.current = onLocationSelect;
  }, [location, onLocationSelect]);

  useEffect(() => {
    if (!configured || !mapContainerRef.current) return undefined;

    let cancelled = false;

    loadGoogleMaps()
      .then(async (result) => {
        if (cancelled) return;
        if (!result.loaded) {
          setMapError(result.error || MAP_ERROR);
          return;
        }

        try {
          const [{ Map: GoogleMap }, { Marker }] = await Promise.all([
            window.google.maps.importLibrary("maps"),
            window.google.maps.importLibrary("marker"),
          ]);
          if (cancelled) return;

          const initialLocation = locationRef.current;
          const map = new GoogleMap(mapContainerRef.current, {
            center: initialLocation || DEFAULT_CENTER,
            zoom: initialLocation ? 16 : 5,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: true,
            mapTypeId: "roadmap",
            clickableIcons: !onLocationSelectRef.current,
            draggableCursor: onLocationSelectRef.current ? "crosshair" : undefined,
          });
          mapRef.current = map;
          updateMarkerRef.current = (position) => {
            if (markerRef.current) {
              markerRef.current.setPosition(position);
              return;
            }

            const marker = new Marker({
              map,
              position,
              title: "Ubicación seleccionada; arrastra para ajustar",
              draggable: Boolean(onLocationSelectRef.current),
            });
            markerDragListenerRef.current = marker.addListener("dragend", (event) => {
              if (event.latLng) void selectMapLocationRef.current?.(event.latLng);
            });
            markerRef.current = marker;
          };

          selectMapLocationRef.current = async (point) => {
            if (!point || !onLocationSelectRef.current) return;

            const selectedLocation = {
              lat: typeof point.lat === "function" ? point.lat() : Number(point.lat),
              lng: typeof point.lng === "function" ? point.lng() : Number(point.lng),
            };
            if (!Number.isFinite(selectedLocation.lat) || !Number.isFinite(selectedLocation.lng)) {
              return;
            }

            const requestId = ++selectionRequestRef.current;
            locationRef.current = selectedLocation;
            updateMarkerRef.current?.(selectedLocation);
            onLocationSelectRef.current({
              location: selectedLocation,
              address: "",
              city: "",
            });
            setSelectionStatus({
              location: selectedLocation,
              message: "Buscando la dirección del punto...",
            });

            try {
              if (!geocoderRef.current) {
                const { Geocoder } = await window.google.maps.importLibrary("geocoding");
                if (cancelled || requestId !== selectionRequestRef.current) return;
                geocoderRef.current = new Geocoder();
              }

              const { results } = await geocoderRef.current.geocode({
                location: selectedLocation,
              });
              if (cancelled || requestId !== selectionRequestRef.current) return;

              const addressFields = extractAddressFields(results?.[0]);
              if (!addressFields.address) {
                setSelectionStatus({
                  location: selectedLocation,
                  message: ADDRESS_NOT_FOUND,
                });
                return;
              }

              onLocationSelectRef.current({
                ...addressFields,
                location: selectedLocation,
              });
              setSelectionStatus({
                location: selectedLocation,
                message: "Dirección y ubicación seleccionadas.",
              });
            } catch {
              if (!cancelled && requestId === selectionRequestRef.current) {
                setSelectionStatus({
                  location: selectedLocation,
                  message: ADDRESS_LOOKUP_ERROR,
                });
              }
            }
          };

          if (onLocationSelectRef.current) {
            mapClickListenerRef.current = map.addListener("click", (event) => {
              if (event.latLng) void selectMapLocationRef.current?.(event.latLng);
            });
          }
          setMapReady(true);
        } catch {
          setMapError(MAP_ERROR);
        }
      })
      .catch(() => {
        if (!cancelled) setMapError(MAP_ERROR);
      });

    return () => {
      cancelled = true;
      selectionRequestRef.current += 1;
      mapClickListenerRef.current?.remove();
      mapClickListenerRef.current = null;
      markerDragListenerRef.current?.remove();
      markerDragListenerRef.current = null;
      markerRef.current?.setMap(null);
      markerRef.current = null;
      mapRef.current = null;
      geocoderRef.current = null;
      selectMapLocationRef.current = null;
      updateMarkerRef.current = null;
    };
  }, [configured]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const selectedLocation = locationRef.current;
    if (!selectedLocation) {
      markerDragListenerRef.current?.remove();
      markerDragListenerRef.current = null;
      markerRef.current?.setMap(null);
      markerRef.current = null;
      map.setCenter(DEFAULT_CENTER);
      map.setZoom(5);
      return;
    }

    map.setCenter(selectedLocation);
    map.setZoom(16);
    if (markerRef.current) {
      markerRef.current.setPosition(selectedLocation);
    } else {
      updateMarkerRef.current?.(selectedLocation);
    }
  }, [location?.lat, location?.lng, mapReady]);

  const visibleSelectionStatus =
    location &&
    location.lat === selectionStatus?.location.lat &&
    location.lng === selectionStatus?.location.lng
      ? selectionStatus.message
      : "";

  return (
    <section className="overflow-hidden rounded-2xl border border-[#e2c6bc] bg-white">
      {showHeader && (
        <header className="border-b border-[#e2c6bc] px-4 py-3">
          <h2 className="text-sm font-bold text-[#222222]">Selecciona la ubicación del cliente</h2>
          <p className="mt-0.5 text-xs text-[#733a22]/80">
            Haz clic para colocar un pin o arrástralo para ajustar. Glow intentará completar la
            dirección y la ciudad.
          </p>
        </header>
      )}
      <div className={`relative ${compact ? "h-64" : "h-[360px]"} bg-[#f2f2f2]`}>
        {configured ? (
          <div
            ref={mapContainerRef}
            className="absolute inset-0"
            aria-label="Mapa de ubicación del cliente"
          />
        ) : (
          <p className="absolute inset-0 grid place-items-center px-6 text-center text-sm text-[#733a22]">
            Google Maps no está configurado. La dirección se puede escribir manualmente.
          </p>
        )}
        {configured && (!mapReady || mapError) && (
          <p
            className="absolute inset-0 grid place-items-center bg-[#f2f2f2]/90 px-6 text-center text-sm text-[#733a22]"
            role="status"
          >
            {mapError || (
              <span className="inline-flex items-center gap-2">
                <GlowSpinner />
                Cargando mapa...
              </span>
            )}
          </p>
        )}
      </div>
      {visibleSelectionStatus && (
        <p className="border-t border-[#e2c6bc] px-4 py-2 text-xs text-[#733a22]" role="status">
          {visibleSelectionStatus}
        </p>
      )}
    </section>
  );
}

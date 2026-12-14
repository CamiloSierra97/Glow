import { useEffect, useRef, useState } from "react";
import {
    isGoogleMapsConfigured,
    loadGoogleMaps,
} from "../lib/googleMaps";

const DEFAULT_CENTER = { lat: 4.5709, lng: -74.2973 };
const MAP_ERROR =
    "No se pudo cargar el mapa. Puedes continuar con la dirección escrita.";

export default function GoogleMapPreview({ location }) {
    const mapContainerRef = useRef(null);
    const mapRef = useRef(null);
    const markerRef = useRef(null);
    const markerClassRef = useRef(null);
    const locationRef = useRef(location);
    const [mapReady, setMapReady] = useState(false);
    const [mapError, setMapError] = useState("");
    const configured = isGoogleMapsConfigured();

    useEffect(() => {
        locationRef.current = location;
    }, [location]);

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
                    });
                    mapRef.current = map;
                    markerClassRef.current = Marker;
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
            markerRef.current?.setMap(null);
            markerRef.current = null;
            mapRef.current = null;
        };
    }, [configured]);

    useEffect(() => {
        const map = mapRef.current;
        if (!map) return;

        const selectedLocation = locationRef.current;
        if (!selectedLocation) {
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
        } else if (markerClassRef.current) {
            markerRef.current = new markerClassRef.current({
                map,
                position: selectedLocation,
                title: "Dirección seleccionada",
            });
        }
    }, [location?.lat, location?.lng, mapReady]);

    return (
        <section className="overflow-hidden rounded-2xl border border-[#e2c6bc] bg-white">
            <header className="border-b border-[#e2c6bc] px-4 py-3">
                <h2 className="text-sm font-bold text-[#222222]">Ubicación del cliente</h2>
                <p className="mt-0.5 text-xs text-[#733a22]/80">
                    Selecciona una sugerencia de dirección para ubicarla en el mapa.
                </p>
            </header>
            <div className="relative h-[360px] bg-[#f2f2f2]">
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
                        {mapError}
                    </p>
                )}
            </div>
        </section>
    );
}

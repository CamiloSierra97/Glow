const GOOGLE_MAPS_LOAD_ERROR =
    "No se pudo cargar Google Maps. Puedes escribir la dirección manualmente.";
const GOOGLE_MAPS_SCRIPT_SELECTOR =
    'script[data-glow-google-maps="true"], script[src*="maps.googleapis.com/maps/api/js"]';

let googleMapsLoadPromise = null;

function getGoogleMapsApiKey() {
    try {
        return String(import.meta.env.GOOGLE_MAPS_API_KEY ?? "").trim();
    } catch {
        return "";
    }
}

function getLoadResult(loaded, error = "") {
    return { configured: true, loaded, error };
}

export function isGoogleMapsConfigured() {
    return Boolean(getGoogleMapsApiKey());
}

export function extractAddressFields(place) {
    const components = Array.isArray(place?.addressComponents)
        ? place.addressComponents
        : Array.isArray(place?.address_components)
          ? place.address_components
        : [];
    const findComponent = (type) =>
        components.find(
            (component) =>
                Array.isArray(component?.types) && component.types.includes(type)
        );
    const clean = (value) => String(value ?? "").trim();

    const locality = findComponent("locality");
    const administrativeArea = findComponent("administrative_area_level_2");
    const rawLocation = place?.location ?? place?.geometry?.location;
    const getCoordinate = (axis) => {
        let value = rawLocation?.[axis];
        if (typeof value === "function") {
            try {
                value = value.call(rawLocation);
            } catch {
                return null;
            }
        }
        const coordinate = Number(value);
        return Number.isFinite(coordinate) ? coordinate : null;
    };
    const longName = (component) =>
        clean(component?.longText ?? component?.long_name);
    const shortName = (component) =>
        clean(component?.shortText ?? component?.short_name);
    const lat = getCoordinate("lat");
    const lng = getCoordinate("lng");

    return {
        address: clean(place?.formattedAddress ?? place?.formatted_address),
        city:
            longName(locality) ||
            shortName(locality) ||
            longName(administrativeArea) ||
            shortName(administrativeArea),
        location: lat !== null && lng !== null ? { lat, lng } : null,
    };
}

export async function loadGoogleMaps() {
    const apiKey = getGoogleMapsApiKey();
    if (!apiKey) {
        return { configured: false, loaded: false, error: "" };
    }

    if (typeof window === "undefined" || typeof document === "undefined") {
        return getLoadResult(false, GOOGLE_MAPS_LOAD_ERROR);
    }

    if (window.google?.maps?.importLibrary) {
        return getLoadResult(true);
    }

    if (googleMapsLoadPromise) return googleMapsLoadPromise;

    googleMapsLoadPromise = new Promise((resolve) => {
        let script;
        let isNewScript = false;
        let timeoutId;
        let isSettled = false;

        const finish = (loaded) => {
            if (isSettled) return;
            isSettled = true;
            clearTimeout(timeoutId);
            script?.removeEventListener("load", handleLoad);
            script?.removeEventListener("error", handleError);
            if (!loaded && isNewScript) script?.remove();
            if (!loaded) googleMapsLoadPromise = null;
            resolve(
                loaded
                    ? getLoadResult(true)
                    : getLoadResult(false, GOOGLE_MAPS_LOAD_ERROR)
            );
        };

        const handleLoad = () => {
            finish(Boolean(window.google?.maps?.importLibrary));
        };
        const handleError = () => finish(false);

        try {
            script = document.querySelector(GOOGLE_MAPS_SCRIPT_SELECTOR);
            if (!script) {
                script = document.createElement("script");
                isNewScript = true;
                script.dataset.glowGoogleMaps = "true";
                script.async = true;
                script.defer = true;
                const params = new URLSearchParams({
                    key: apiKey,
                    libraries: "places",
                    loading: "async",
                });
                script.src = `https://maps.googleapis.com/maps/api/js?${params}`;
            }

            script.addEventListener("load", handleLoad, { once: true });
            script.addEventListener("error", handleError, { once: true });
            timeoutId = setTimeout(() => finish(false), 15000);

            if (isNewScript) document.head.appendChild(script);
        } catch {
            finish(false);
        }
    });

    return googleMapsLoadPromise;
}

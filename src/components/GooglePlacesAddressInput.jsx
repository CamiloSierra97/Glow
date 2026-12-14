import { useEffect, useRef, useState } from "react";
import {
    extractAddressFields,
    isGoogleMapsConfigured,
    loadGoogleMaps,
} from "../lib/googleMaps";

const LOAD_ERROR =
    "No se pudo cargar Google Maps. Puedes escribir la dirección manualmente.";
const PLACES_API_ERROR =
    "Google Places no está disponible para esta clave. Verifica que Places API (New) esté habilitada o escribe la dirección manualmente.";
const PLACE_DETAILS_ERROR =
    "No se pudo obtener la dirección seleccionada. Puedes escribirla manualmente.";

export default function GooglePlacesAddressInput({
    id,
    value,
    onChange,
    onPlaceSelected,
    label = "Dirección",
    placeholder = "Escribe la dirección",
    inputClassName = "",
    dataField = "address",
}) {
    const widgetContainerRef = useRef(null);
    const widgetElementRef = useRef(null);
    const valueRef = useRef(String(value ?? ""));
    const onChangeRef = useRef(onChange);
    const onPlaceSelectedRef = useRef(onPlaceSelected);
    const [widgetReady, setWidgetReady] = useState(false);
    const [loadError, setLoadError] = useState("");

    useEffect(() => {
        valueRef.current = String(value ?? "");
        onChangeRef.current = onChange;
        onPlaceSelectedRef.current = onPlaceSelected;
    }, [value, onChange, onPlaceSelected]);

    useEffect(() => {
        const widget = widgetElementRef.current;
        const nextValue = String(value ?? "");
        if (widget && widget.value !== nextValue) {
            widget.value = nextValue;
        }
    }, [value]);

    useEffect(() => {
        if (!isGoogleMapsConfigured() || !widgetContainerRef.current) {
            return undefined;
        }

        let cancelled = false;
        let widget = null;
        let inputListener = null;
        let selectListener = null;
        let errorListener = null;

        const fallbackToTextField = (message) => {
            if (widget) {
                const currentValue = String(widget.value ?? "");
                valueRef.current = currentValue;
                onChangeRef.current?.(currentValue);
                widget.removeEventListener("input", inputListener);
                widget.removeEventListener("gmp-select", selectListener);
                widget.removeEventListener("gmp-error", errorListener);
                widget.remove();
                widget = null;
            }
            widgetElementRef.current = null;
            setLoadError(message);
            setWidgetReady(false);
        };

        loadGoogleMaps().then(async (result) => {
            if (cancelled) return;
            if (!result.loaded) {
                setLoadError(result.error || LOAD_ERROR);
                return;
            }

            try {
                const places = await window.google.maps.importLibrary("places");
                if (cancelled) return;
                if (typeof places?.PlaceAutocompleteElement !== "function") {
                    setLoadError(LOAD_ERROR);
                    return;
                }

                const PlaceAutocompleteElement = places.PlaceAutocompleteElement;
                widget = new PlaceAutocompleteElement();
                widget.id = id;
                widget.dataset.field = dataField;
                widget.includedRegionCodes = ["co"];
                widget.placeholder = placeholder;
                widget.description = label;
                widget.value = valueRef.current;
                widget.className = "w-full";
                widget.style.width = "100%";
                widget.style.height = "2.5rem";
                widget.style.minHeight = "2.5rem";
                widget.style.marginTop = "0.25rem";
                widget.style.boxSizing = "border-box";
                widget.style.border = "1px solid #e2c6bc";
                widget.style.borderRadius = "0.5rem";
                widget.style.backgroundColor = "#ffffff";
                widget.style.color = "#222222";
                widget.style.fontFamily = "inherit";
                widget.style.fontSize = inputClassName.includes("text-xs")
                    ? "0.75rem"
                    : "0.875rem";

                inputListener = () => {
                    const nextValue = String(widget.value ?? "");
                    valueRef.current = nextValue;
                    onChangeRef.current?.(nextValue);
                };
                selectListener = async (event) => {
                    try {
                        const place = event.placePrediction?.toPlace();
                        if (!place) return;
                        await place.fetchFields({
                            fields: ["formattedAddress", "addressComponents", "location"],
                        });
                        if (cancelled) return;
                        const fields = extractAddressFields(place);
                        if (fields.address) {
                            widget.value = fields.address;
                            valueRef.current = fields.address;
                            onChangeRef.current?.(fields.address);
                        }
                        onPlaceSelectedRef.current?.(fields);
                    } catch {
                        fallbackToTextField(PLACE_DETAILS_ERROR);
                    }
                };
                errorListener = () => {
                    fallbackToTextField(PLACES_API_ERROR);
                };

                widget.addEventListener("input", inputListener);
                widget.addEventListener("gmp-select", selectListener);
                widget.addEventListener("gmp-error", errorListener);
                widgetContainerRef.current.replaceChildren(widget);
                widgetElementRef.current = widget;
                setLoadError("");
                setWidgetReady(true);
            } catch {
                if (!cancelled) fallbackToTextField(PLACES_API_ERROR);
            }
        }).catch(() => {
            if (!cancelled) setLoadError(LOAD_ERROR);
        });

        return () => {
            cancelled = true;
            if (widget) {
                widget.removeEventListener("input", inputListener);
                widget.removeEventListener("gmp-select", selectListener);
                widget.removeEventListener("gmp-error", errorListener);
                widget.remove();
            }
            widgetElementRef.current = null;
        };
    }, [dataField, id, inputClassName, label, placeholder]);

    return (
        <div>
            <label
                htmlFor={widgetReady ? undefined : `${id}-fallback`}
                className="block text-sm font-medium text-gray-700"
            >
                {label}
            </label>
            <input
                id={`${id}-fallback`}
                type="text"
                data-field={dataField}
                aria-label={label}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                placeholder={placeholder}
                autoComplete="off"
                className={`${inputClassName} ${widgetReady ? "hidden" : ""}`}
            />
            <div
                ref={widgetContainerRef}
                className={widgetReady ? "block" : "hidden"}
                aria-label={label}
            />
            {loadError && (
                <p className="mt-1 text-xs text-[#733a22]" role="status">
                    {loadError}
                </p>
            )}
        </div>
    );
}

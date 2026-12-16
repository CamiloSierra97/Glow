import assert from "node:assert/strict";
import test from "node:test";
import { extractAddressFields, isGoogleMapsConfigured, loadGoogleMaps } from "./googleMaps.js";

test("Google Maps queda desactivado sin una clave Vite configurada", async () => {
  assert.equal(isGoogleMapsConfigured(), false);
  assert.deepEqual(await loadGoogleMaps(), {
    configured: false,
    loaded: false,
    error: "",
  });
});

test("extractAddressFields limpia dirección y prioriza locality como ciudad", () => {
  assert.deepEqual(
    extractAddressFields({
      formatted_address: "  Cra. 7 # 12-34, Bogotá, Colombia  ",
      address_components: [
        {
          long_name: " Bogotá ",
          short_name: "Bogotá",
          types: ["locality", "political"],
        },
        {
          long_name: "Bogotá D.C.",
          types: ["administrative_area_level_2", "political"],
        },
      ],
    }),
    {
      address: "Cra. 7 # 12-34, Bogotá, Colombia",
      city: "Bogotá",
      location: null,
    },
  );
});

test("extractAddressFields usa administrative_area_level_2 como fallback", () => {
  assert.deepEqual(
    extractAddressFields({
      formatted_address: " ",
      address_components: [
        {
          long_name: "  Medellín ",
          types: ["administrative_area_level_2", "political"],
        },
      ],
    }),
    { address: "", city: "Medellín", location: null },
  );
});

test("extractAddressFields devuelve campos vacíos ante datos incompletos", () => {
  assert.deepEqual(extractAddressFields(null), {
    address: "",
    city: "",
    location: null,
  });
  assert.deepEqual(extractAddressFields({ address_components: "invalid" }), {
    address: "",
    city: "",
    location: null,
  });
});

test("extractAddressFields acepta el formato Place de Places API nueva", () => {
  assert.deepEqual(
    extractAddressFields({
      formattedAddress: " Calle 10, Medellín ",
      addressComponents: [
        {
          longText: " Medellín ",
          shortText: "Medellín",
          types: ["locality", "political"],
        },
      ],
    }),
    { address: "Calle 10, Medellín", city: "Medellín", location: null },
  );
});

test("extractAddressFields normaliza una dirección devuelta por geocodificación inversa", () => {
  assert.deepEqual(
    extractAddressFields({
      formatted_address: "  Calle 10 # 20-30, Medellín, Antioquia, Colombia ",
      address_components: [
        {
          long_name: "Medellín",
          types: ["locality", "political"],
        },
      ],
      geometry: {
        location: {
          lat: () => 6.2442,
          lng: () => -75.5812,
        },
      },
    }),
    {
      address: "Calle 10 # 20-30, Medellín, Antioquia, Colombia",
      city: "Medellín",
      location: { lat: 6.2442, lng: -75.5812 },
    },
  );
});

test("extractAddressFields normaliza la ubicación del sitio seleccionado", () => {
  assert.deepEqual(
    extractAddressFields({
      formattedAddress: "Calle 10, Medellín",
      location: {
        lat: () => 6.2442,
        lng: () => -75.5812,
      },
    }),
    {
      address: "Calle 10, Medellín",
      city: "",
      location: { lat: 6.2442, lng: -75.5812 },
    },
  );
});

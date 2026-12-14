import test from "node:test";
import assert from "node:assert/strict";
import { requestSupabase } from "./serviceErrors.js";

test("requestSupabase traduce fallos RLS de private.is_active_admin", async () => {
    await assert.rejects(
        () =>
            requestSupabase(
                async () => {
                    throw Object.assign(new Error("permission denied for schema private"), {
                        response: {
                            status: 400,
                            data: {
                                code: "42501",
                                message: "Database policy rejected the request",
                                details: "private.is_active_admin() denied access",
                            },
                        },
                    });
                },
                "No se pudo completar la operación."
            ),
        /Acceso denegado \(403\)\. Verifica que tu perfil esté activo y tenga permisos de administrador\./
    );
});

test("requestSupabase normaliza errores HTTP comunes de PostgREST", async () => {
    const cases = [
        [
            401,
            {},
            "Tu sesión no es válida o expiró. Inicia sesión nuevamente.",
        ],
        [429, {}, "Demasiadas solicitudes. Espera un momento e inténtalo de nuevo."],
        [
            400,
            { code: "22P02", message: "invalid input syntax for type integer" },
            "Los datos enviados no cumplen el esquema de Supabase. Revisa los tipos y campos requeridos.",
        ],
    ];

    for (const [status, data, expected] of cases) {
        await assert.rejects(
            () =>
                requestSupabase(
                    async () => {
                        throw Object.assign(
                            new Error(`Request failed with status code ${status}`),
                            { response: { status, data } }
                        );
                    },
                    "No se pudo completar la operación."
                ),
            (error) => error.message === expected
        );
    }
});

test("requestSupabase muestra un mensaje en español para fallos de red", async () => {
    await assert.rejects(
        () =>
            requestSupabase(
                async () => {
                    throw Object.assign(new Error("Network Error"), {
                        code: "ERR_NETWORK",
                    });
                },
                "No se pudo cargar la información."
            ),
        /No se pudo conectar con Supabase\. Revisa tu conexión a internet\./
    );
});

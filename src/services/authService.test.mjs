import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const rawAuthCode = fs.readFileSync(
    path.resolve("src/services/authService.js"),
    "utf8"
);

function createMemoryStorage() {
    const store = new Map();
    return {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k),
        clear: () => store.clear(),
    };
}

function makeFakeJwt(payloadObj) {
    const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
    const payload = Buffer.from(JSON.stringify(payloadObj)).toString("base64url");
    return `${header}.${payload}.sig`;
}

function setAxiosMock(handler) {
    globalThis.__MOCK_AXIOS_HANDLER__ = handler;
}

const mockAxiosCode = `
export default {
  get: (...args) => globalThis.__MOCK_AXIOS_HANDLER__.get(...args),
  post: (...args) => globalThis.__MOCK_AXIOS_HANDLER__.post(...args),
};
`;

const mockAxiosUrl = `data:text/javascript,${encodeURIComponent(mockAxiosCode)}`;
const patchedAuthCode = rawAuthCode
    .replace(/import axios from "axios";/, `import axios from "${mockAxiosUrl}";`)
    .replaceAll("import.meta.env", "globalThis.__IMPORT_META_ENV__");

let counter = 0;
async function loadAuthService() {
    globalThis.localStorage = createMemoryStorage();
    globalThis.__IMPORT_META_ENV__ = {
        VITE_SUPABASE_URL: "https://example.supabase.co",
        VITE_SUPABASE_ANON_KEY: "anon-test-key",
    };
    counter += 1;
    const authUrl = `data:text/javascript,${encodeURIComponent(
        `${patchedAuthCode}\nexport const __testId = ${counter};`
    )}`;
    return import(authUrl);
}

test("parseJwtPayload e isTokenExpired respetan margen de seguridad (skewSeconds)", async () => {
    const { parseJwtPayload, isTokenExpired } = await loadAuthService();
    const nowSec = Math.floor(Date.now() / 1000);

    const expiringSoon = makeFakeJwt({ sub: "u-1", exp: nowSec + 45 });
    assert.equal(parseJwtPayload(expiringSoon)?.sub, "u-1");
    assert.equal(isTokenExpired(expiringSoon, 60), true);
    assert.equal(isTokenExpired(expiringSoon, 10), false);
    assert.equal(parseJwtPayload("token-invalido"), null);
});

test("refreshAccessToken deduplica llamadas concurrentes y actualiza tokens", async () => {
    const { refreshAccessToken, REFRESH_TOKEN_KEY, TOKEN_KEY } = await loadAuthService();
    localStorage.setItem(REFRESH_TOKEN_KEY, "ref-old");

    let postCalls = 0;
    setAxiosMock({
        async post() {
            postCalls += 1;
            await new Promise((r) => setTimeout(r, 20));
            return {
                data: {
                    access_token: "acc-fresh",
                    refresh_token: "ref-fresh",
                },
            };
        },
    });

    const [t1, t2] = await Promise.all([refreshAccessToken(), refreshAccessToken()]);
    assert.equal(postCalls, 1);
    assert.equal(t1, "acc-fresh");
    assert.equal(t2, "acc-fresh");
    assert.equal(localStorage.getItem(TOKEN_KEY), "acc-fresh");
    assert.equal(localStorage.getItem(REFRESH_TOKEN_KEY), "ref-fresh");
});

test("loginWithEmail guarda sesión si perfil está activo y limpia si está inactivo", async () => {
    const { loginWithEmail, isAuthenticated, TOKEN_KEY, USER_KEY } = await loadAuthService();

    setAxiosMock({
        async post() {
            return {
                data: {
                    access_token: "acc-123",
                    refresh_token: "ref-123",
                    user: { id: "user-1", email: "camilo@tracystore.com" },
                },
            };
        },
        async get() {
            return {
                data: [{ id: "user-1", full_name: "Camilo", role: "admin", active: true }],
            };
        },
    });

    const sessionRes = await loginWithEmail("camilo@tracystore.com", "123456");
    assert.equal(sessionRes.profile.role, "admin");
    assert.equal(isAuthenticated(), true);
    assert.equal(localStorage.getItem(TOKEN_KEY), "acc-123");
    assert.ok(localStorage.getItem(USER_KEY));

    // Caso perfil inactivo -> debe limpiar storage y lanzar error
    setAxiosMock({
        async post() {
            return {
                data: {
                    access_token: "acc-456",
                    refresh_token: "ref-456",
                    user: { id: "user-2", email: "inactivo@tracystore.com" },
                },
            };
        },
        async get() {
            return {
                data: [{ id: "user-2", full_name: "Inactivo", role: "staff", active: false }],
            };
        },
    });

    await assert.rejects(
        () => loginWithEmail("inactivo@tracystore.com", "123456"),
        /Tu perfil está inactivo/
    );
    assert.equal(isAuthenticated(), false);
    assert.equal(localStorage.getItem(TOKEN_KEY), null);
});

test("formatAuthError traduce credenciales incorrectas para HTTP 400 y 401", async () => {
    const { formatAuthError } = await loadAuthService();
    const credentialsMessage = "Correo o contraseña incorrectos.";

    assert.equal(
        formatAuthError({
            response: {
                status: 400,
                data: { error_code: "invalid_credentials" },
            },
        }),
        credentialsMessage
    );
    assert.equal(
        formatAuthError({
            response: {
                status: 401,
                data: { msg: "Invalid login credentials" },
            },
        }),
        credentialsMessage
    );
    assert.equal(
        formatAuthError(
            new Error("Tu perfil está inactivo. Contacta al administrador.")
        ),
        "Tu perfil está inactivo. Contacta al administrador."
    );
});

test("formatAuthError traduce acceso denegado y límite de intentos", async () => {
    const { formatAuthError } = await loadAuthService();

    assert.equal(
        formatAuthError({ response: { status: 403, data: {} } }),
        "Acceso denegado (403). Verifica que tu perfil esté activo y tenga permisos de administrador."
    );
    assert.equal(
        formatAuthError({ response: { status: 429, data: {} } }),
        "Demasiados intentos. Espera un momento e inténtalo de nuevo."
    );
});

test("formatAuthError traduce errores de red y no expone errores HTTP crudos", async () => {
    const { formatAuthError } = await loadAuthService();

    assert.equal(
        formatAuthError(Object.assign(new Error("Network Error"), { code: "ERR_NETWORK" })),
        "No se pudo conectar con el servidor. Revisa tu conexión a internet."
    );
    assert.equal(
        formatAuthError(
            new Error("No se pudo conectar con el servidor. Revisa tu conexión a internet.")
        ),
        "No se pudo conectar con el servidor. Revisa tu conexión a internet."
    );
    assert.equal(
        formatAuthError({
            response: {
                status: 500,
                data: { message: "Request failed with status code 500" },
            },
            message: "Request failed with status code 500",
        }),
        "No se pudo completar la autenticación (error HTTP 500). Inténtalo de nuevo."
    );
});

test("loginWithEmail devuelve errores HTTP traducidos en español", async () => {
    const { formatAuthError, loginWithEmail } = await loadAuthService();
    setAxiosMock({
        async post() {
            throw Object.assign(new Error("Request failed with status code 401"), {
                response: {
                    status: 401,
                    data: { error_code: "invalid_credentials" },
                },
            });
        },
    });

    let capturedError;
    await assert.rejects(
        () => loginWithEmail("incorrecto@example.com", "clave"),
        (error) => {
            capturedError = error;
            return true;
        }
    );
    assert.match(capturedError.message, /Correo o contraseña incorrectos\./);
    assert.equal(
        formatAuthError(capturedError),
        "Correo o contraseña incorrectos."
    );
});
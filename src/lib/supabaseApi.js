import axios from "axios";
import {
  getValidAccessToken,
  notifySessionExpired,
  refreshAccessToken,
  TOKEN_KEY,
} from "../services/authService";

export const ACCESS_TOKEN_KEY = TOKEN_KEY;
export const REFRESH_TOKEN_KEY = "sb_refresh_token";
export const USER_PROFILE_KEY = "sb_user_profile";

function resolveEnvConfig() {
  const env = import.meta.env || {};
  const globalRuntimeEnv =
    typeof globalThis !== "undefined" &&
      globalThis.__GLOW_ENV__ &&
      typeof globalThis.__GLOW_ENV__ === "object"
      ? globalThis.__GLOW_ENV__
      : {};

  const rawUrl =
    env.VITE_SUPABASE_URL ||
    env.SUPABASE_URL ||
    globalRuntimeEnv.VITE_SUPABASE_URL ||
    globalRuntimeEnv.SUPABASE_URL ||
    "";

  const rawAnonKey =
    env.VITE_SUPABASE_ANON_KEY ||
    env.SUPABASE_ANON_KEY ||
    globalRuntimeEnv.VITE_SUPABASE_ANON_KEY ||
    globalRuntimeEnv.SUPABASE_ANON_KEY ||
    "";

  return {
    url: String(rawUrl).trim().replace(/\/+$/, ""),
    anonKey: String(rawAnonKey).trim(),
  };
}

const { url: SUPABASE_URL, anonKey: SUPABASE_ANON_KEY } = resolveEnvConfig();

export class SupabaseApiError extends Error {
  constructor(
    message,
    {
      code = "SUPABASE_API_ERROR",
      status = null,
      hint = null,
      endpoint = "",
      method = "GET",
      details = null,
      cause = null,
    } = {},
  ) {
    super(message);
    this.name = "SupabaseApiError";
    this.code = code;
    this.status = status;
    this.hint = hint;
    this.endpoint = endpoint;
    this.method = method;
    this.details = details;
    this.cause = cause;
  }
}

export function getSupabaseConfigDiagnostics() {
  return {
    hasUrl: Boolean(SUPABASE_URL),
    hasAnonKey: Boolean(SUPABASE_ANON_KEY),
    restBaseUrl: SUPABASE_URL ? `${SUPABASE_URL}/rest/v1` : "",
  };
}

function setHeaderIfMissing(headers, key, value) {
  if (!value) return;
  const hasKey = Object.keys(headers).some(
    (k) => k.toLowerCase() === key.toLowerCase(),
  );
  if (!hasKey || !headers[key]) {
    headers[key] = value;
  }
}

function extractErrorPayload(data) {
  if (!data) return { message: "", hint: "", code: "", details: null };
  if (typeof data === "string") {
    return { message: data, hint: "", code: "", details: data };
  }
  return {
    message: data.message || data.error_description || data.msg || data.error || "",
    hint: data.hint || "",
    code: data.code || "",
    details: data.details ?? null,
  };
}

export const supabaseRest = axios.create({
  baseURL: SUPABASE_URL ? `${SUPABASE_URL}/rest/v1` : "/rest/v1",
  timeout: 20000,
  headers: {
    ...(SUPABASE_ANON_KEY ? { apikey: SUPABASE_ANON_KEY } : {}),
    "Content-Type": "application/json",
  },
});

export const supabaseApi = supabaseRest;

let refreshPromise = null;

async function refreshTokenOnce() {
  if (!refreshPromise) {
    refreshPromise = Promise.resolve()
      .then(() => refreshAccessToken())
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

supabaseRest.interceptors.request.use(async (config) => {
  const method = String(config.method || "GET").toUpperCase();
  const endpoint = `${config.baseURL || ""}${config.url || ""}`;

  if (!SUPABASE_URL) {
    throw new SupabaseApiError(
      "Falta configurar la URL de Supabase (VITE_SUPABASE_URL o SUPABASE_URL).",
      {
        code: "MISSING_SUPABASE_URL",
        endpoint,
        method,
        hint: "Revisa tu archivo .env y la configuración de variables en tu despliegue.",
      },
    );
  }

  if (!SUPABASE_ANON_KEY) {
    throw new SupabaseApiError(
      "Falta la API key pública de Supabase (VITE_SUPABASE_ANON_KEY o SUPABASE_ANON_KEY). La petición fue bloqueada antes de enviarse.",
      {
        code: "MISSING_SUPABASE_ANON_KEY",
        endpoint,
        method,
        hint: "Expón VITE_SUPABASE_ANON_KEY o agrega SUPABASE_ en envPrefix de vite.config.js y reinicia/redeploy.",
      },
    );
  }

  const headers = { ...(config.headers || {}) };
  setHeaderIfMissing(headers, "apikey", SUPABASE_ANON_KEY);
  setHeaderIfMissing(headers, "Content-Type", "application/json");

  let bearerToken = SUPABASE_ANON_KEY;
  try {
    const sessionToken = await getValidAccessToken();
    if (sessionToken) {
      bearerToken = sessionToken;
    }
  } catch {
    // Mantiene la anon key si no se puede resolver el token de sesión.
  }

  const hasExplicitAuth = Object.keys(headers).some(
    (k) => k.toLowerCase() === "authorization" && Boolean(headers[k]),
  );
  if (!hasExplicitAuth && bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }

  config.headers = headers;
  return config;
});

supabaseRest.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config;
    const status = error?.response?.status ?? null;
    const method = String(originalRequest?.method || "GET").toUpperCase();
    const endpoint = `${originalRequest?.baseURL || ""}${originalRequest?.url || ""}`;
    const parsed = extractErrorPayload(error?.response?.data);

    if (status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const newToken = await refreshTokenOnce();
        if (newToken) {
          originalRequest.headers = {
            ...(originalRequest.headers || {}),
            apikey: originalRequest.headers?.apikey || SUPABASE_ANON_KEY,
            Authorization: `Bearer ${newToken}`,
          };
          return supabaseRest(originalRequest);
        }
      } catch {
        // Cae al manejo de sesión expirada.
      }

      notifySessionExpired(
        "Tu sesión venció y no se pudo renovar automáticamente. Inicia sesión de nuevo.",
      );
    }

    const isMissingApiKey =
      status === 400 && /no api key found in request/i.test(parsed.message || "");

    const friendlyMessage = isMissingApiKey
      ? "Supabase rechazó la petición por falta de apikey. Verifica VITE_SUPABASE_ANON_KEY en el build y haz redeploy."
      : parsed.message ||
      (status
        ? `Error HTTP ${status} al consultar Supabase (${method} ${originalRequest?.url || ""}).`
        : "No se pudo conectar con Supabase. Revisa tu conexión de red.");

    const apiError = new SupabaseApiError(friendlyMessage, {
      code: isMissingApiKey
        ? "SUPABASE_MISSING_APIKEY"
        : parsed.code || `HTTP_${status || "NETWORK"}`,
      status,
      hint: parsed.hint || null,
      endpoint,
      method,
      details: parsed.details,
      cause: error,
    });

    apiError.response = error?.response;
    return Promise.reject(apiError);
  },
);
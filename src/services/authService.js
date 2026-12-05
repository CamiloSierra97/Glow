import axios from "axios";

const SUPABASE_URL =
  import.meta.env.SUPABASE_URL ||
  import.meta.env.VITE_SUPABASE_URL ||
  "https://cxznyiscxyvovvhgdtak.supabase.co";

const SUPABASE_ANON_KEY =
  import.meta.env.SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  "";

export const TOKEN_KEY = "sb_access_token";
export const REFRESH_TOKEN_KEY = "sb_refresh_token";
export const USER_KEY = "sb_user_profile";
export const SESSION_EXPIRED_EVENT = "glow:session-expired";

let refreshPromise = null;

function getAuthHeaders(includeBearer = true, customToken = null) {
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    "Content-Type": "application/json",
  };

  if (includeBearer) {
    const token = customToken || localStorage.getItem(TOKEN_KEY);
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  return headers;
}

export function parseJwtPayload(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const json = atob(padded);
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export function isTokenExpired(token, skewSeconds = 60) {
  const payload = parseJwtPayload(token);
  if (!payload?.exp) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  return Number(payload.exp) <= nowSec + skewSeconds;
}

export function getCurrentProfile() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function isAuthenticated() {
  const token = localStorage.getItem(TOKEN_KEY);
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
  const profile = getCurrentProfile();
  if (!profile || profile.active === false) return false;
  return Boolean(token || refreshToken);
}

export function clearSessionStorage() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function notifySessionExpired(reason = "Tu sesión ha expirado. Vuelve a iniciar sesión para continuar.") {
  clearSessionStorage();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT, { detail: { reason } }));
  }
}

export function logout() {
  clearSessionStorage();
}

export async function refreshAccessToken() {
  if (refreshPromise) return refreshPromise;

  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) {
    return null;
  }

  refreshPromise = (async () => {
    try {
      const response = await axios.post(
        `${SUPABASE_URL}/auth/v1/token`,
        { refresh_token: refreshToken },
        {
          params: { grant_type: "refresh_token" },
          headers: getAuthHeaders(false),
        }
      );

      const data = response.data;
      if (!data?.access_token) {
        return null;
      }

      localStorage.setItem(TOKEN_KEY, data.access_token);
      if (data.refresh_token) {
        localStorage.setItem(REFRESH_TOKEN_KEY, data.refresh_token);
      }

      return data.access_token;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function getValidAccessToken() {
  const currentToken = localStorage.getItem(TOKEN_KEY);
  if (currentToken && !isTokenExpired(currentToken, 90)) {
    return currentToken;
  }

  const refreshed = await refreshAccessToken();
  if (refreshed) {
    return refreshed;
  }

  if (currentToken && !isTokenExpired(currentToken, 0)) {
    return currentToken;
  }

  return null;
}

export async function fetchUserProfile(userId, fallbackEmail = "", customToken = null) {
  const response = await axios.get(`${SUPABASE_URL}/rest/v1/profiles`, {
    params: {
      id: `eq.${userId}`,
      select: "id,full_name,role,active,created_at",
      limit: 1,
    },
    headers: getAuthHeaders(true, customToken),
  });

  const profile = response.data?.[0];

  if (!profile) {
    throw new Error(
      "Tu usuario está autenticado, pero no tiene un perfil creado en profiles."
    );
  }

  if (!profile.active) {
    throw new Error("Tu perfil está inactivo. Contacta al administrador.");
  }

  return {
    id: profile.id,
    email: fallbackEmail,
    full_name: profile.full_name || fallbackEmail.split("@")[0],
    role: profile.role || "staff",
    active: profile.active,
  };
}

export async function loginWithEmail(email, password) {
  clearSessionStorage();

  const response = await axios.post(
    `${SUPABASE_URL}/auth/v1/token`,
    { email, password },
    {
      params: { grant_type: "password" },
      headers: getAuthHeaders(false),
    }
  );

  const data = response.data;
  const userId = data?.user?.id;
  const userEmail = data?.user?.email || email;

  if (!data?.access_token || !userId) {
    throw new Error("No se recibió una sesión válida desde Supabase.");
  }

  localStorage.setItem(TOKEN_KEY, data.access_token);
  if (data.refresh_token) {
    localStorage.setItem(REFRESH_TOKEN_KEY, data.refresh_token);
  }

  try {
    const profile = await fetchUserProfile(userId, userEmail, data.access_token);
    localStorage.setItem(USER_KEY, JSON.stringify(profile));
    return { session: data, profile };
  } catch (profileError) {
    clearSessionStorage();
    throw profileError;
  }
}
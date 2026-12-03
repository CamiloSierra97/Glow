import axios from "axios";

const SUPABASE_URL = import.meta.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.SUPABASE_ANON_KEY;

const TOKEN_KEY = "sb_access_token";
const REFRESH_TOKEN_KEY = "sb_refresh_token";
const USER_KEY = "sb_user_profile";

function getAuthHeaders(includeBearer = true) {
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    "Content-Type": "application/json",
  };

  if (includeBearer) {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  return headers;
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
  const profile = getCurrentProfile();
  return Boolean(token && profile && profile.active !== false);
}

export function logout() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function fetchUserProfile(userId, fallbackEmail = "") {
  const response = await axios.get(`${SUPABASE_URL}/rest/v1/profiles`, {
    params: {
      id: `eq.${userId}`,
      select: "id,full_name,role,active,created_at",
      limit: 1,
    },
    headers: getAuthHeaders(true),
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
  logout();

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
    const profile = await fetchUserProfile(userId, userEmail);
    localStorage.setItem(USER_KEY, JSON.stringify(profile));
    return { session: data, profile };
  } catch (profileError) {
    logout();
    throw profileError;
  }
}
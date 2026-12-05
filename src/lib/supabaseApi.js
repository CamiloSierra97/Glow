import axios from "axios";
import {
  getValidAccessToken,
  notifySessionExpired,
  refreshAccessToken,
  TOKEN_KEY,
} from "../services/authService";

const SUPABASE_URL =
  import.meta.env.SUPABASE_URL ||
  import.meta.env.VITE_SUPABASE_URL ||
  "https://cxznyiscxyvovvhgdtak.supabase.co";

const SUPABASE_ANON_KEY =
  import.meta.env.SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  "";

export const ACCESS_TOKEN_KEY = TOKEN_KEY;
export const REFRESH_TOKEN_KEY = "sb_refresh_token";
export const USER_PROFILE_KEY = "sb_user_profile";

export const supabaseRest = axios.create({
  baseURL: `${SUPABASE_URL}/rest/v1`,
  headers: {
    apikey: SUPABASE_ANON_KEY,
    "Content-Type": "application/json",
  },
});

export const supabaseApi = supabaseRest;

supabaseRest.interceptors.request.use(async (config) => {
  const token = await getValidAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

supabaseRest.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config;
    const status = error?.response?.status;

    if (status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;
      const newToken = await refreshAccessToken();

      if (newToken) {
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return supabaseRest(originalRequest);
      }

      notifySessionExpired(
        "Tu sesión venció y no se pudo renovar automáticamente. Inicia sesión de nuevo."
      );
    }

    return Promise.reject(error);
  }
);
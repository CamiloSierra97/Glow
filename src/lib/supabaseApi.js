import axios from "axios";

const SUPABASE_URL =
  import.meta.env.SUPABASE_URL ||
  import.meta.env.VITE_SUPABASE_URL ||
  "https://cxznyiscxyvovvhgdtak.supabase.co";

const SUPABASE_ANON_KEY =
  import.meta.env.SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  "";

export const ACCESS_TOKEN_KEY = "sb_access_token";
export const REFRESH_TOKEN_KEY = "sb_refresh_token";
export const USER_PROFILE_KEY = "sb_user_profile";

export const supabaseRest = axios.create({
  baseURL: `${SUPABASE_URL}/rest/v1`,
  headers: {
    apikey: SUPABASE_ANON_KEY,
    "Content-Type": "application/json",
  },
});

// Alias por si algún archivo importa supabaseApi en lugar de supabaseRest
export const supabaseApi = supabaseRest;

supabaseRest.interceptors.request.use((config) => {
  const token = localStorage.getItem(ACCESS_TOKEN_KEY);

  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

supabaseRest.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(error)
);
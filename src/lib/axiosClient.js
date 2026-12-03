import axios from "axios";
import { supabase } from "./supabaseClient"; // Ajusta a tu ruta real

const SUPABASE_URL = "https://cxznyiscxyvovvhgdtak.supabase.co";
const ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabaseRest = axios.create({
  baseURL: `${SUPABASE_URL}/rest/v1`,
  headers: {
    apikey: ANON_KEY,
    "Content-Type": "application/json",
  },
});

supabaseRest.interceptors.request.use(async (config) => {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error) {
    throw error;
  }

  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`;
  }

  return config;
});
import axios from "axios";
import { getValidAccessToken } from "./authService";

const SUPABASE_URL =
    import.meta.env.VITE_SUPABASE_URL ||
    import.meta.env.SUPABASE_URL ||
    "https://cxznyiscxyvovvhgdtak.supabase.co";

const SUPABASE_ANON_KEY =
    import.meta.env.VITE_SUPABASE_ANON_KEY ||
    import.meta.env.SUPABASE_ANON_KEY ||
    "";

export async function askGlowAssistant({ prompt, history = [] }) {
    const token = await getValidAccessToken();

    const { data } = await axios.post(
        `${SUPABASE_URL}/functions/v1/glow-assistant`,
        { prompt, history },
        {
            headers: {
                apikey: SUPABASE_ANON_KEY,
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
                "Content-Type": "application/json",
            },
        }
    );

    return data?.reply || "Sin respuesta.";
}
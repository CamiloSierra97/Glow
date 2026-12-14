import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  const supabaseUrl = (
    env.SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    "https://cxznyiscxyvovvhgdtak.supabase.co"
  ).replace(/\/+$/, "");

  const supabaseAnonKey =
    env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    "sb_publishable_y4z3sHMpemAklV4V-91rTg_98MgWTsv";

  const googleMapsApiKey =
    env.GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || "";

  return {
    plugins: [react(), tailwindcss()],
    define: {
      "import.meta.env.SUPABASE_URL": JSON.stringify(supabaseUrl),
      "import.meta.env.SUPABASE_ANON_KEY": JSON.stringify(supabaseAnonKey),
      "import.meta.env.GOOGLE_MAPS_API_KEY": JSON.stringify(googleMapsApiKey),
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
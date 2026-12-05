import axios from "axios";
import { supabaseRest, ACCESS_TOKEN_KEY } from "../lib/supabaseApi";

const SUPABASE_URL =
    import.meta.env.SUPABASE_URL ||
    import.meta.env.VITE_SUPABASE_URL ||
    "https://cxznyiscxyvovvhgdtak.supabase.co";

const SUPABASE_ANON_KEY =
    import.meta.env.SUPABASE_ANON_KEY ||
    import.meta.env.VITE_SUPABASE_ANON_KEY ||
    "";

function getAuthHeaders(extra = {}) {
    const token = localStorage.getItem(ACCESS_TOKEN_KEY);
    return {
        apikey: SUPABASE_ANON_KEY,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        "Content-Type": "application/json",
        ...extra,
    };
}

export async function getOrders() {
    const { data } = await supabaseRest.get("/orders", {
        params: {
            select: "*,customers(id,full_name,phone,city)",
            order: "order_date.desc,created_at.desc",
        },
    });

    return Array.isArray(data) ? data : [];
}

export async function createOrder(payload) {
    const hasWcNumber = Boolean(payload.wc_order_number);

    const { data } = await axios.post(`${SUPABASE_URL}/rest/v1/orders`, payload, {
        params: hasWcNumber ? { on_conflict: "wc_order_number" } : undefined,
        headers: getAuthHeaders({
            Prefer: hasWcNumber
                ? "resolution=ignore-duplicates,return=representation"
                : "return=representation",
        }),
    });

    return Array.isArray(data) ? data[0] : data;
}

export async function updateOrderStatus(id, status) {
    const { data } = await axios.patch(
        `${SUPABASE_URL}/rest/v1/orders`,
        { status },
        {
            params: { id: `eq.${id}` },
            headers: getAuthHeaders({
                Prefer: "return=representation",
            }),
        }
    );

    return Array.isArray(data) ? data[0] : data;
}
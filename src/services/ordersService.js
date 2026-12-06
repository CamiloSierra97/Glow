import axios from "axios";
import { supabaseRest, ACCESS_TOKEN_KEY } from "../lib/supabaseApi";
import { calculateOrderFinancials } from "../lib/paymentRules";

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
            deleted: "eq.false",
            order: "order_date.desc,created_at.desc",
        },
    });

    return Array.isArray(data) ? data : [];
}

export async function deleteOrder(id) {
    const { data } = await supabaseRest.patch(
        "/orders",
        { deleted: true },
        {
            params: {
                id: `eq.${id}`,
            },
            headers: {
                Prefer: "return=representation",
            },
        }
    );

    return Array.isArray(data) ? data[0] : data;
}

export async function createOrder(payload) {
    const hasWcNumber = Boolean(payload.wc_order_number);
    const financials = calculateOrderFinancials({
        totalAmount: payload.total_amount,
        paymentMethod: payload.payment_method,
        orderDate: payload.order_date,
        status: payload.status,
    });

    const body = {
        ...payload,
        gateway_fee: payload.gateway_fee ?? financials.gateway_fee,
        net_amount: payload.net_amount ?? financials.net_amount,
        payout_status: payload.payout_status ?? financials.payout_status,
        expected_payout_date:
            payload.expected_payout_date !== undefined
                ? payload.expected_payout_date
                : financials.expected_payout_date,
        payout_date:
            payload.payout_date !== undefined
                ? payload.payout_date
                : financials.payout_date,
    };

    const { data } = await axios.post(`${SUPABASE_URL}/rest/v1/orders`, body, {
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
    const patchBody =
        status === "Cancelado"
            ? { status, payout_status: "No aplica" }
            : { status };

    const { data } = await axios.patch(
        `${SUPABASE_URL}/rest/v1/orders`,
        patchBody,
        {
            params: { id: `eq.${id}` },
            headers: getAuthHeaders({
                Prefer: "return=representation",
            }),
        }
    );

    return Array.isArray(data) ? data[0] : data;
}
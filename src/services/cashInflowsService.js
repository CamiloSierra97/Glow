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

export async function getCashInflows() {
    const { data } = await supabaseRest.get("/cash_inflows", {
        params: {
            select: "id,inflow_date,amount,source_reason,created_at",
            order: "inflow_date.desc,created_at.desc",
        },
    });

    return Array.isArray(data) ? data : [];
}

export async function createCashInflow({ inflow_date, amount, source_reason }) {
    const { data } = await axios.post(
        `${SUPABASE_URL}/rest/v1/cash_inflows`,
        {
            inflow_date,
            amount: Number(amount),
            source_reason: String(source_reason || "").trim() || "Ingreso en caja",
        },
        {
            headers: getAuthHeaders({
                Prefer: "return=representation",
            }),
        }
    );

    return Array.isArray(data) ? data[0] : data;
}

export async function settleOrdersPayout({
    orderIds = [],
    inflow_date,
    amount,
    source_reason,
}) {
    const inflow = await createCashInflow({
        inflow_date,
        amount,
        source_reason,
    });

    if (!inflow?.id) {
        throw new Error("No se pudo registrar el abono en entradas de efectivo.");
    }

    if (Array.isArray(orderIds) && orderIds.length > 0) {
        const formattedIds = orderIds.map((id) => `"${id}"`).join(",");
        await axios.patch(
            `${SUPABASE_URL}/rest/v1/orders`,
            {
                payout_status: "Recibido",
                payout_date: inflow_date,
                cash_inflow_id: inflow.id,
            },
            {
                params: { id: `in.(${formattedIds})` },
                headers: getAuthHeaders({
                    Prefer: "return=representation",
                }),
            }
        );
    }

    return inflow;
}
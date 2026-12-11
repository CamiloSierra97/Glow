import { supabaseRest } from "../lib/supabaseApi";
import { calculateOrderFinancials } from "../lib/paymentRules";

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

    const { data } = await supabaseRest.post("/orders", body, {
        params: hasWcNumber ? { on_conflict: "wc_order_number" } : undefined,
        headers: {
            Prefer: hasWcNumber
                ? "resolution=ignore-duplicates,return=representation"
                : "return=representation",
        },
    });

    return Array.isArray(data) ? data[0] : data;
}

export async function updateOrderStatus(id, status) {
    const patchBody =
        status === "Cancelado"
            ? { status, payout_status: "No aplica" }
            : { status };

    const { data } = await supabaseRest.patch("/orders", patchBody, {
        params: { id: `eq.${id}` },
        headers: {
            Prefer: "return=representation",
        },
    });

    return Array.isArray(data) ? data[0] : data;
}

export async function createOrderWithItems(payload, items = []) {
    const financials = calculateOrderFinancials({
        totalAmount: payload.total_amount,
        paymentMethod: payload.payment_method,
        orderDate: payload.order_date,
        status: payload.status,
    });

    const orderPayload = {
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

    const { data } = await supabaseRest.post(
        "/rpc/create_order_atomic",
        {
            p_order: orderPayload,
            p_items: items,
        },
        {
            headers: {
                Prefer: "return=representation",
            },
        }
    );

    return Array.isArray(data) ? data[0] : data;
}
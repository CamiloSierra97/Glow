import { supabaseRest } from "../lib/supabaseApi";
import { calculateOrderFinancials } from "../lib/paymentRules";
import { toFiniteNumber, toIsoDateOrNull } from "./dataValidation";
import { requestSupabase } from "./serviceErrors";

function prepareOrderPayload(payload) {
    const totalAmount = toFiniteNumber(payload.total_amount, 0, {
        min: 0,
        field: "El total del pedido",
    });
    const orderDate =
        toIsoDateOrNull(payload.order_date) || new Date().toISOString().slice(0, 10);
    const financials = calculateOrderFinancials({
        totalAmount,
        paymentMethod: payload.payment_method,
        orderDate,
        status: payload.status,
    });
    const gatewayFeeValue =
        payload.gateway_fee === undefined ||
        payload.gateway_fee === null ||
        payload.gateway_fee === ""
            ? financials.gateway_fee
            : payload.gateway_fee;
    const netAmountValue =
        payload.net_amount === undefined ||
        payload.net_amount === null ||
        payload.net_amount === ""
            ? financials.net_amount
            : payload.net_amount;

    return {
        ...payload,
        total_amount: totalAmount,
        order_date: orderDate,
        gateway_fee: toFiniteNumber(gatewayFeeValue, 0, {
            min: 0,
            field: "La comisión de pasarela",
        }),
        net_amount: toFiniteNumber(netAmountValue, 0, {
            min: 0,
            field: "El valor neto del pedido",
        }),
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
}

export async function getOrders() {
    const { data } = await requestSupabase(
        () =>
            supabaseRest.get("/orders", {
                params: {
                    select: "*,customers(id,full_name,phone,city)",
                    deleted: "eq.false",
                    order: "order_date.desc,created_at.desc",
                },
            }),
        "No se pudieron cargar los pedidos."
    );

    return Array.isArray(data) ? data : [];
}

export async function deleteOrder(id) {
    const { data } = await requestSupabase(
        () =>
            supabaseRest.patch(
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
            ),
        "No se pudo eliminar el pedido."
    );

    return Array.isArray(data) ? data[0] : data;
}

export async function createOrder(payload) {
    const body = prepareOrderPayload(payload);
    const hasWcNumber = Boolean(body.wc_order_number);

    const { data } = await requestSupabase(
        () =>
            supabaseRest.post("/orders", body, {
                params: hasWcNumber ? { on_conflict: "wc_order_number" } : undefined,
                headers: {
                    Prefer: hasWcNumber
                        ? "resolution=ignore-duplicates,return=representation"
                        : "return=representation",
                },
            }),
        "No se pudo crear el pedido."
    );

    return Array.isArray(data) ? data[0] : data;
}

export async function updateOrderStatus(id, status) {
    const patchBody =
        status === "Cancelado"
            ? { status, payout_status: "No aplica" }
            : { status };

    const { data } = await requestSupabase(
        () =>
            supabaseRest.patch("/orders", patchBody, {
                params: { id: `eq.${id}` },
                headers: {
                    Prefer: "return=representation",
                },
            }),
        "No se pudo actualizar el estado del pedido."
    );

    return Array.isArray(data) ? data[0] : data;
}

export async function createOrderWithItems(payload, items = []) {
    if (!Array.isArray(items)) {
        throw new TypeError("Los productos del pedido deben ser una lista.");
    }
    const orderPayload = prepareOrderPayload(payload);
    const normalizedItems = items.map((item, index) => ({
        ...item,
        quantity: toFiniteNumber(item.quantity, 0, {
            min: 0,
            field: `La cantidad del producto ${index + 1}`,
        }),
        unit_price: toFiniteNumber(item.unit_price, 0, {
            min: 0,
            field: `El precio del producto ${index + 1}`,
        }),
        unit_cost: toFiniteNumber(item.unit_cost, 0, {
            min: 0,
            field: `El costo del producto ${index + 1}`,
        }),
    }));

    const { data } = await requestSupabase(
        () =>
            supabaseRest.post(
                "/rpc/create_order_atomic",
                {
                    p_order: orderPayload,
                    p_items: normalizedItems,
                },
                {
                    headers: {
                        Prefer: "return=representation",
                    },
                }
            ),
        "No se pudo crear el pedido con sus productos."
    );

    return Array.isArray(data) ? data[0] : data;
}
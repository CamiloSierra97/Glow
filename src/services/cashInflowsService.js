import { supabaseRest } from "../lib/supabaseApi";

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
    const { data } = await supabaseRest.post(
        "/cash_inflows",
        {
            inflow_date,
            amount: Number(amount),
            source_reason: String(source_reason || "").trim() || "Ingreso en caja",
        },
        {
            headers: {
                Prefer: "return=representation",
            },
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
        await supabaseRest.patch(
            "/orders",
            {
                payout_status: "Recibido",
                payout_date: inflow_date,
                cash_inflow_id: inflow.id,
            },
            {
                params: { id: `in.(${formattedIds})` },
                headers: {
                    Prefer: "return=representation",
                },
            }
        );
    }

    return inflow;
}
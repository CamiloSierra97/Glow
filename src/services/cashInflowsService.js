import { supabaseRest } from "../lib/supabaseApi";
import {
    requireIsoDate,
    toCleanText,
    toPositiveNumber,
    toRequiredUuid,
} from "./dataValidation";
import { requestSupabase } from "./serviceErrors";

export async function getCashInflows() {
    const { data } = await requestSupabase(
        () =>
            supabaseRest.get("/cash_inflows", {
                params: {
                    select: "id,inflow_date,amount,source_reason,created_at",
                    order: "inflow_date.desc,created_at.desc",
                },
            }),
        "No se pudieron cargar las entradas de caja."
    );

    return Array.isArray(data) ? data : [];
}

export async function createCashInflow({ inflow_date, amount, source_reason }) {
    const normalizedDate = requireIsoDate(inflow_date, "La fecha del ingreso");
    const normalizedReason = toCleanText(source_reason) || "Ingreso en caja";
    const { data } = await requestSupabase(
        () =>
            supabaseRest.post(
                "/cash_inflows",
                {
                    inflow_date: normalizedDate,
                    amount: toPositiveNumber(amount, { field: "El monto del ingreso" }),
                    source_reason: normalizedReason,
                },
                {
                    headers: {
                        Prefer: "return=representation",
                    },
                }
            ),
        "No se pudo registrar la entrada en caja."
    );

    return Array.isArray(data) ? data[0] : data;
}

export async function settleOrdersPayout({
    orderIds = [],
    inflow_date,
    amount,
    source_reason,
}) {
    const normalizedDate = requireIsoDate(inflow_date, "La fecha del ingreso");
    const inflow = await createCashInflow({
        inflow_date: normalizedDate,
        amount,
        source_reason,
    });

    if (!inflow?.id) {
        throw new Error("No se pudo registrar el abono en entradas de efectivo.");
    }

    if (Array.isArray(orderIds) && orderIds.length > 0) {
        const normalizedOrderIds = orderIds.map((id, index) =>
            toRequiredUuid(id, `El pedido ${index + 1}`)
        );
        const formattedIds = normalizedOrderIds.map((id) => `"${id}"`).join(",");
        await requestSupabase(
            () =>
                supabaseRest.patch(
                    "/orders",
                    {
                        payout_status: "Recibido",
                        payout_date: normalizedDate,
                        cash_inflow_id: toRequiredUuid(inflow.id, "La entrada de caja"),
                    },
                    {
                        params: { id: `in.(${formattedIds})` },
                        headers: {
                            Prefer: "return=representation",
                        },
                    }
                ),
            "No se pudieron actualizar los pedidos liquidados."
        );
    }

    return inflow;
}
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
    "No se pudieron cargar las entradas de caja.",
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
        },
      ),
    "No se pudo registrar la entrada en caja.",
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
  const normalizedAmount = toPositiveNumber(amount, {
    field: "El monto del ingreso",
  });
  const normalizedReason = toCleanText(source_reason) || "Ingreso en caja";

  if (!Array.isArray(orderIds) || orderIds.length === 0) {
    throw new Error("Debes seleccionar al menos un pedido por cobrar.");
  }

  const normalizedOrderIds = orderIds.map((id, index) =>
    toRequiredUuid(id, `El pedido ${index + 1}`),
  );

  const { data } = await requestSupabase(
    () =>
      supabaseRest.post("/rpc/settle_orders_payout_atomic", {
        p_order_ids: normalizedOrderIds,
        p_inflow_date: normalizedDate,
        p_amount: normalizedAmount,
        p_source_reason: normalizedReason,
      }),
    "No se pudo conciliar el abono en caja.",
  );

  const inflow = Array.isArray(data) ? data[0] : data;
  if (!inflow?.id) {
    throw new Error("No se pudo registrar el abono en entradas de efectivo.");
  }

  return inflow;
}

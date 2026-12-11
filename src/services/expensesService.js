import { supabaseRest } from "../lib/supabaseApi";
import { getCurrentProfile } from "./authService";
import {
  requireIsoDate,
  toCleanText,
  toNullableUuid,
  toPositiveNumber,
} from "./dataValidation";
import { requestSupabase } from "./serviceErrors";

export async function getExpenses() {
  const { data } = await requestSupabase(
    () =>
      supabaseRest.get("/expenses", {
        params: {
          select: "id,expense_date,category,reason,description,amount,created_at,created_by",
          deleted: "eq.false",
          order: "expense_date.desc,created_at.desc",
        },
      }),
    "No se pudieron cargar los gastos."
  );

  return Array.isArray(data) ? data : [];
}

export async function createExpense(payload) {
  const profile = getCurrentProfile();

  const body = {
    expense_date: requireIsoDate(payload.expense_date, "La fecha del gasto"),
    category: toCleanText(payload.category),
    reason: toCleanText(payload.reason),
    description: toCleanText(payload.description),
    amount: toPositiveNumber(payload.amount, { field: "El monto del gasto" }),
    ...(profile?.id
      ? { created_by: toNullableUuid(profile.id, "El creador del gasto") }
      : {}),
  };

  const { data } = await requestSupabase(
    () =>
      supabaseRest.post("/expenses", body, {
        headers: {
          Prefer: "return=representation",
        },
      }),
    "No se pudo registrar el gasto."
  );

  return Array.isArray(data) ? data[0] : data;
}

export async function updateExpense(id, payload) {
  const body = {
    expense_date: requireIsoDate(payload.expense_date, "La fecha del gasto"),
    category: toCleanText(payload.category),
    reason: toCleanText(payload.reason),
    description: toCleanText(payload.description),
    amount: toPositiveNumber(payload.amount, { field: "El monto del gasto" }),
  };

  const { data } = await requestSupabase(
    () =>
      supabaseRest.patch("/expenses", body, {
        params: {
          id: `eq.${id}`,
        },
        headers: {
          Prefer: "return=representation",
        },
      }),
    "No se pudo actualizar el gasto."
  );

  return Array.isArray(data) ? data[0] : data;
}

export async function deleteExpense(id) {
  const { data } = await requestSupabase(
    () =>
      supabaseRest.patch(
        "/expenses",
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
    "No se pudo eliminar el gasto."
  );

  return Array.isArray(data) ? data[0] : data;
}
import axios from "axios";
import { supabaseRest, ACCESS_TOKEN_KEY } from "../lib/supabaseApi";
import { getCurrentProfile } from "./authService";

const SUPABASE_URL = import.meta.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.SUPABASE_ANON_KEY;

function getAuthHeaders(extra = {}) {
  const token = localStorage.getItem(ACCESS_TOKEN_KEY);
  return {
    apikey: SUPABASE_ANON_KEY,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    "Content-Type": "application/json",
    ...extra,
  };
}

export async function getExpenses() {
  const { data } = await supabaseRest.get("/expenses", {
    params: {
      select: "id,expense_date,category,reason,description,amount,created_at,created_by",
      deleted: "eq.false",
      order: "expense_date.desc,created_at.desc",
    },
  });

  return Array.isArray(data) ? data : [];
}

export async function createExpense(payload) {
  const profile = getCurrentProfile();

  const body = {
    expense_date: payload.expense_date,
    category: payload.category,
    reason: payload.reason,
    description: payload.description,
    amount: Number(payload.amount),
    ...(profile?.id ? { created_by: profile.id } : {}),
  };

  const { data } = await axios.post(`${SUPABASE_URL}/rest/v1/expenses`, body, {
    headers: getAuthHeaders({
      Prefer: "return=representation",
    }),
  });

  return Array.isArray(data) ? data[0] : data;
}

export async function updateExpense(id, payload) {
  const body = {
    expense_date: payload.expense_date,
    category: payload.category,
    reason: payload.reason,
    description: payload.description,
    amount: Number(payload.amount),
  };

  const { data } = await axios.patch(`${SUPABASE_URL}/rest/v1/expenses`, body, {
    params: {
      id: `eq.${id}`,
    },
    headers: getAuthHeaders({
      Prefer: "return=representation",
    }),
  });

  return Array.isArray(data) ? data[0] : data;
}

export async function deleteExpense(id) {
  const { data } = await supabaseRest.patch(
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
  );

  return Array.isArray(data) ? data[0] : data;
}
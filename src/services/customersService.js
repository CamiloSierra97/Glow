import { supabaseRest } from "../lib/supabaseApi";
import { toCleanText } from "./dataValidation";
import { requestSupabase } from "./serviceErrors";

export async function getCustomersForOrders() {
  const { data } = await requestSupabase(
    () =>
      supabaseRest.get("/customers", {
        params: {
          select: "id,full_name,document_id,phone,city,address",
          deleted: "eq.false",
          order: "full_name.asc",
        },
      }),
    "No se pudieron cargar los clientes.",
  );

  return Array.isArray(data) ? data : [];
}

export async function createCustomer(payload) {
  const fullName = toCleanText(payload?.full_name);
  if (!fullName) {
    throw new Error("El nombre completo del cliente es obligatorio.");
  }

  const body = {
    full_name: fullName,
    document_id: toCleanText(payload?.document_id) || null,
    phone: toCleanText(payload?.phone) || null,
    email: toCleanText(payload?.email) || null,
    city: toCleanText(payload?.city) || null,
    address: toCleanText(payload?.address) || null,
    deleted: false,
  };

  const { data } = await requestSupabase(
    () =>
      supabaseRest.post("/customers", body, {
        headers: {
          Prefer: "return=representation",
        },
      }),
    "No se pudo crear el cliente.",
  );

  const created = Array.isArray(data) ? data[0] : data;
  if (!created?.id) {
    throw new Error("Supabase no confirmó la creación del cliente.");
  }

  return created;
}
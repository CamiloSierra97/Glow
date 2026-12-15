import { supabaseRest } from "../lib/supabaseApi";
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

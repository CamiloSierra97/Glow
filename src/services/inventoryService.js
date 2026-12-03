import axios from "axios";

const SUPABASE_URL = import.meta.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.SUPABASE_ANON_KEY;
const TOKEN_KEY = "sb_access_token";

function getHeaders() {
  const token = localStorage.getItem(TOKEN_KEY);
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

export async function getProducts() {
  const response = await axios.get(`${SUPABASE_URL}/rest/v1/products`, {
    params: {
      select:
        "id,brand_id,name,variant_name,sku,stock_qty,unit_cost,unit_price,active,created_at,brands(name,active)",
      order: "name.asc",
    },
    headers: getHeaders(),
  });

  return response.data ?? [];
}

export async function updateProductStock(id, stock_qty) {
  const response = await axios.patch(
    `${SUPABASE_URL}/rest/v1/products`,
    { stock_qty },
    {
      params: { id: `eq.${id}` },
      headers: {
        ...getHeaders(),
        Prefer: "return=representation",
      },
    }
  );

  return Array.isArray(response.data) ? response.data[0] : response.data;
}
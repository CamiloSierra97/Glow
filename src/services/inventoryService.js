import { supabaseRest } from "../lib/supabaseApi";
import axios from "axios";

const SUPABASE_URL =
  import.meta.env.SUPABASE_URL ||
  import.meta.env.VITE_SUPABASE_URL ||
  "https://cxznyiscxyvovvhgdtak.supabase.co";

const SUPABASE_ANON_KEY =
  import.meta.env.SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  "";

const TOKEN_KEY = "sb_access_token";

function getHeaders(extra = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  return {
    apikey: SUPABASE_ANON_KEY,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    "Content-Type": "application/json",
    ...extra,
  };
}

export async function getProducts() {
  const { data } = await supabaseRest.get("/products", {
    params: {
      select:
        "id,name,variant_name,sku,stock_qty,unit_cost,unit_price,active,deleted,brand_id,brands(id,name)",
      deleted: "eq.false",
      order: "name.asc",
    },
  });

  return Array.isArray(data) ? data : [];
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

async function getOrCreateBrandId(brandName) {
  const cleanName = (brandName || "Sin marca").trim();

  const { data: existing } = await axios.get(`${SUPABASE_URL}/rest/v1/brands`, {
    params: {
      select: "id,name",
      name: `ilike.${cleanName}`,
      limit: 1,
    },
    headers: getHeaders(),
  });

  if (Array.isArray(existing) && existing.length > 0) {
    return existing[0].id;
  }

  const { data: createdBrand } = await axios.post(
    `${SUPABASE_URL}/rest/v1/brands`,
    { name: cleanName, active: true },
    {
      headers: getHeaders({
        Prefer: "return=representation",
      }),
    }
  );

  const brandObj = Array.isArray(createdBrand) ? createdBrand[0] : createdBrand;
  return brandObj?.id;
}

export async function createProduct(payload) {
  const brandId = await getOrCreateBrandId(payload.brand_name);
  if (!brandId) {
    throw new Error("No se pudo resolver la marca del producto.");
  }

  const body = {
    brand_id: brandId,
    name: payload.name.trim(),
    variant_name: payload.variant_name?.trim() || null,
    sku: payload.sku?.trim() || null,
    stock_qty: Number(payload.stock_qty ?? 0),
    unit_cost: Number(payload.unit_cost ?? 0),
    unit_price: Number(payload.unit_price ?? 0),
    active: true,
  };

  const { data } = await axios.post(`${SUPABASE_URL}/rest/v1/products`, body, {
    headers: getHeaders({
      Prefer: "return=representation",
    }),
  });

  const created = Array.isArray(data) ? data[0] : data;

  return {
    ...created,
    brands: created?.brands ?? { name: (payload.brand_name || "Sin marca").trim(), active: true },
  };
}

export async function deleteProduct(id) {
  const { data } = await supabaseRest.patch(
    "/products",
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
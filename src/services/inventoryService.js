import { supabaseRest } from "../lib/supabaseApi";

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
  const response = await supabaseRest.patch(
    "/products",
    { stock_qty: Math.max(0, Number(stock_qty ?? 0)) },
    {
      params: { id: `eq.${id}` },
      headers: {
        Prefer: "return=representation",
      },
    }
  );

  return Array.isArray(response.data) ? response.data[0] : response.data;
}

async function getOrCreateBrandId(brandName) {
  const cleanName = String(brandName || "Sin marca")
    .trim()
    .replace(/\s+/g, " ");

  const { data: existing } = await supabaseRest.get("/brands", {
    params: {
      select: "id,name",
      name: `ilike.${cleanName}`,
      limit: 1,
    },
  });

  if (Array.isArray(existing) && existing.length > 0) {
    return { id: existing[0].id, name: existing[0].name || cleanName };
  }

  const { data: createdBrand } = await supabaseRest.post(
    "/brands",
    { name: cleanName, active: true },
    {
      headers: {
        Prefer: "return=representation",
      },
    }
  );

  const brandObj = Array.isArray(createdBrand) ? createdBrand[0] : createdBrand;
  if (!brandObj?.id) {
    throw new Error("No se pudo resolver la marca del producto.");
  }

  return { id: brandObj.id, name: brandObj.name || cleanName };
}

export async function createProduct(payload) {
  const brand = await getOrCreateBrandId(payload.brand_name);

  const body = {
    brand_id: brand.id,
    name: String(payload.name || "").trim().replace(/\s+/g, " "),
    variant_name: payload.variant_name?.trim() || null,
    sku: payload.sku?.trim() || null,
    stock_qty: Math.max(0, Number(payload.stock_qty ?? 0)),
    unit_cost: Math.max(0, Number(payload.unit_cost ?? 0)),
    unit_price: Math.max(0, Number(payload.unit_price ?? 0)),
    active: true,
  };

  const { data } = await supabaseRest.post("/products", body, {
    headers: {
      Prefer: "return=representation",
    },
  });

  const created = Array.isArray(data) ? data[0] : data;

  return {
    ...created,
    brands: created?.brands ?? { id: brand.id, name: brand.name, active: true },
  };
}

export async function updateProduct(id, payload) {
  const brand = await getOrCreateBrandId(payload.brand_name);

  const body = {
    brand_id: brand.id,
    name: String(payload.name || "").trim().replace(/\s+/g, " "),
    variant_name: payload.variant_name?.trim() || null,
    sku: payload.sku?.trim() || null,
    stock_qty: Math.max(0, Number(payload.stock_qty ?? 0)),
    unit_cost: Math.max(0, Number(payload.unit_cost ?? 0)),
    unit_price: Math.max(0, Number(payload.unit_price ?? 0)),
  };

  const { data } = await supabaseRest.patch("/products", body, {
    params: { id: `eq.${id}` },
    headers: {
      Prefer: "return=representation",
    },
  });

  const updated = Array.isArray(data) ? data[0] : data;

  return {
    ...updated,
    brands: updated?.brands ?? { id: brand.id, name: brand.name, active: true },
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
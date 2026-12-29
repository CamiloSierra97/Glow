import { supabaseRest } from "../lib/supabaseApi";
import {
  toCleanText,
  toFiniteInteger,
  toFiniteNumber,
  toRequiredUuid,
} from "./dataValidation";
import { requestSupabase } from "./serviceErrors";

export function buildDuplicateProductDraft(product) {
  return {
    brand_name: product?.brands?.name || product?.brand_name || "Sin marca",
    name: product?.name || "",
    variant_name: "",
    sku: "",
    stock_qty: 0,
    unit_cost: product?.unit_cost ?? 0,
    unit_price: product?.unit_price ?? 0,
  };
}

export async function getProducts({ activeOnly = false } = {}) {
  const { data } = await requestSupabase(
    () =>
      supabaseRest.get("/products", {
        params: {
          select:
            "id,name,variant_name,sku,stock_qty,unit_cost,unit_price,active,deleted,brand_id,brands(id,name)",
          active: activeOnly ? "eq.true" : undefined,
          deleted: "eq.false",
          order: "name.asc",
        },
      }),
    "No se pudieron cargar los productos.",
  );

  return Array.isArray(data)
    ? data.map((product) => ({
        ...product,
        stock_qty: toFiniteInteger(product.stock_qty, 0, {
          min: 0,
          field: "El inventario",
        }),
        unit_cost: toFiniteNumber(product.unit_cost, 0, {
          min: 0,
          field: "El costo unitario",
        }),
        unit_price: toFiniteNumber(product.unit_price, 0, {
          min: 0,
          field: "El precio unitario",
        }),
      }))
    : [];
}

export async function updateProductStock(id, stock_qty) {
  const productId = toRequiredUuid(id, "El identificador del producto");
  const normalizedStock = toFiniteInteger(stock_qty, 0, {
    min: 0,
    field: "El inventario",
  });

  const response = await requestSupabase(
    () =>
      supabaseRest.patch(
        "/products",
        { stock_qty: normalizedStock },
        {
          params: { id: `eq.${productId}` },
          headers: {
            Prefer: "return=representation",
          },
        },
      ),
    "No se pudo actualizar el inventario.",
  );

  const updatedProduct = Array.isArray(response.data)
    ? response.data[0]
    : response.data;
  if (!updatedProduct?.id) {
    throw new Error(
      "Supabase no confirmó la actualización del inventario. Verifica los permisos y que el producto exista.",
    );
  }

  return {
    ...updatedProduct,
    stock_qty: toFiniteInteger(updatedProduct.stock_qty, normalizedStock, {
      min: 0,
      field: "El inventario",
    }),
  };
}

async function getOrCreateBrandId(brandName) {
  const cleanName = toCleanText(brandName) || "Sin marca";

  const { data: existing } = await requestSupabase(
    () =>
      supabaseRest.get("/brands", {
        params: {
          select: "id,name",
          name: `ilike.${cleanName}`,
          limit: 1,
        },
      }),
    "No se pudo consultar la marca del producto.",
  );

  if (Array.isArray(existing) && existing.length > 0) {
    const id = toRequiredUuid(existing[0].id, "El identificador de la marca");
    return { id, name: toCleanText(existing[0].name) || cleanName };
  }

  const { data: createdBrand } = await requestSupabase(
    () =>
      supabaseRest.post(
        "/brands",
        { name: cleanName, active: true },
        {
          headers: {
            Prefer: "return=representation",
          },
        },
      ),
    "No se pudo crear la marca del producto.",
  );

  const brandObj = Array.isArray(createdBrand) ? createdBrand[0] : createdBrand;
  if (!brandObj?.id) {
    throw new Error("No se pudo resolver la marca del producto.");
  }

  const id = toRequiredUuid(brandObj.id, "El identificador de la marca");
  return { id, name: toCleanText(brandObj.name) || cleanName };
}

function normalizeProductPayload(payload) {
  const name = toCleanText(payload.name);
  if (!name) {
    throw new Error("El nombre del producto es obligatorio.");
  }

  return {
    brandName: toCleanText(payload.brand_name) || "Sin marca",
    name,
    variant_name: toCleanText(payload.variant_name) || null,
    sku: toCleanText(payload.sku) || null,
    stock_qty: toFiniteInteger(payload.stock_qty, 0, {
      min: 0,
      field: "El inventario",
    }),
    unit_cost: toFiniteNumber(payload.unit_cost, 0, {
      min: 0,
      field: "El costo unitario",
    }),
    unit_price: toFiniteNumber(payload.unit_price, 0, {
      min: 0,
      field: "El precio unitario",
    }),
  };
}

function createProductBody(product, brand) {
  return {
    brand_id: toRequiredUuid(brand.id, "El identificador de la marca"),
    name: product.name,
    variant_name: product.variant_name,
    sku: product.sku,
    stock_qty: product.stock_qty,
    unit_cost: product.unit_cost,
    unit_price: product.unit_price,
  };
}

export async function createProduct(payload) {
  const product = normalizeProductPayload(payload);
  const brand = await getOrCreateBrandId(product.brandName);
  const body = {
    ...createProductBody(product, brand),
    active: true,
  };

  const { data } = await requestSupabase(
    () =>
      supabaseRest.post("/products", body, {
        headers: {
          Prefer: "return=representation",
        },
      }),
    "No se pudo crear el producto.",
  );

  const created = Array.isArray(data) ? data[0] : data;

  return {
    ...created,
    brands: created?.brands ?? { id: brand.id, name: brand.name, active: true },
  };
}

export async function updateProduct(id, payload) {
  const productId = toRequiredUuid(id, "El identificador del producto");
  const product = normalizeProductPayload(payload);
  const brand = await getOrCreateBrandId(product.brandName);
  const body = createProductBody(product, brand);

  const { data } = await requestSupabase(
    () =>
      supabaseRest.patch("/products", body, {
        params: { id: `eq.${productId}` },
        headers: {
          Prefer: "return=representation",
        },
      }),
    "No se pudo actualizar el producto.",
  );

  const updated = Array.isArray(data) ? data[0] : data;

  return {
    ...updated,
    brands: updated?.brands ?? { id: brand.id, name: brand.name, active: true },
  };
}

export async function deleteProduct(id) {
  const productId = toRequiredUuid(id, "El identificador del producto");
  const { data } = await requestSupabase(
    () =>
      supabaseRest.patch(
        "/products",
        { deleted: true },
        {
          params: {
            id: `eq.${productId}`,
          },
          headers: {
            Prefer: "return=representation",
          },
        },
      ),
    "No se pudo eliminar el producto.",
  );

  return Array.isArray(data) ? data[0] : data;
}

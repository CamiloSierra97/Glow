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

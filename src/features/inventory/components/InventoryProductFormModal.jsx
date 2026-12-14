export default function InventoryProductFormModal({ form }) {
  const {
    isProductModalOpen,
    setIsProductModalOpen,
    editingProduct,
    setEditingProduct,
    handleSaveProduct,
    productForm,
    setProductForm,
    preview,
    formatCOP,
    formatPct,
    savingProduct,
  } = form;

  return (
      <>
      {isProductModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" data-component="product-form-modal">
          <div className="w-full max-w-md rounded-2xl border border-[#e2c6bc] bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#a86d43]">
                  {editingProduct ? "Edición rápida" : "Nuevo registro"}
                </span>
                <h3 className="text-base font-bold text-[#222222]">
                  {editingProduct ? "Editar producto" : "Agregar producto"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsProductModalOpen(false);
                  setEditingProduct(null);
                }}
                className="text-xs font-medium text-[#733a22] hover:underline cursor-pointer"
              >
                Cerrar
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-3.5" data-role="product-form">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#733a22] mb-1">
                    Marca
                  </label>
                  <input
                    type="text"
                    required
                    value={productForm.brand_name}
                    onChange={(e) =>
                      setProductForm({
                        ...productForm,
                        brand_name: e.target.value,
                      })
                    }
                    placeholder="Ej. Girly, The Ordinary..."
                    className="w-full border border-[#e2c6bc] rounded-xl px-3.5 py-2 text-sm text-[#222222]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#733a22] mb-1">
                    SKU (opcional)
                  </label>
                  <input
                    type="text"
                    value={productForm.sku}
                    onChange={(e) =>
                      setProductForm({ ...productForm, sku: e.target.value })
                    }
                    placeholder="Ej. GLW-001"
                    className="w-full border border-[#e2c6bc] rounded-xl px-3.5 py-2 text-sm text-[#222222]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#733a22] mb-1">
                    Producto
                  </label>
                  <input
                    type="text"
                    required
                    value={productForm.name}
                    onChange={(e) =>
                      setProductForm({ ...productForm, name: e.target.value })
                    }
                    placeholder="Ej. Ácido Glicólico"
                    className="w-full border border-[#e2c6bc] rounded-xl px-3.5 py-2 text-sm text-[#222222]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#733a22] mb-1">
                    Variante
                  </label>
                  <input
                    type="text"
                    value={productForm.variant_name}
                    onChange={(e) =>
                      setProductForm({
                        ...productForm,
                        variant_name: e.target.value,
                      })
                    }
                    placeholder="Ej. 100 ml, Tónico..."
                    className="w-full border border-[#e2c6bc] rounded-xl px-3.5 py-2 text-sm text-[#222222]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#733a22] mb-1">
                    Stock
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={productForm.stock_qty}
                    onChange={(e) =>
                      setProductForm({
                        ...productForm,
                        stock_qty: e.target.value,
                      })
                    }
                    className="w-full border border-[#e2c6bc] rounded-xl px-3 py-2 text-sm text-[#222222]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#733a22] mb-1">
                    Costo Unit.
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={productForm.unit_cost}
                    onChange={(e) =>
                      setProductForm({
                        ...productForm,
                        unit_cost: e.target.value,
                      })
                    }
                    className="w-full border border-[#e2c6bc] rounded-xl px-3 py-2 text-sm text-[#222222]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#733a22] mb-1">
                    P. Venta
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={productForm.unit_price}
                    onChange={(e) =>
                      setProductForm({
                        ...productForm,
                        unit_price: e.target.value,
                      })
                    }
                    className="w-full border border-[#e2c6bc] rounded-xl px-3 py-2 text-sm text-[#222222]"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-[#e2c6bc] bg-[#e2c6bc]/20 p-3 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <span className="text-[#733a22]/80 block">Ganancia Unit.</span>
                  <strong
                    className={
                      preview.unitProfit < 0
                        ? "text-rose-700"
                        : "text-[#222222]"
                    }
                  >
                    {formatCOP(preview.unitProfit)}
                  </strong>
                </div>
                <div>
                  <span className="text-[#733a22]/80 block">% sobre costo</span>
                  <strong className="text-[#733a22]">
                    {formatPct(preview.unitMarkupPct)}
                  </strong>
                </div>
                <div>
                  <span className="text-[#733a22]/80 block">Gan. Total Stock</span>
                  <strong
                    className={
                      preview.totalProfit < 0
                        ? "text-rose-700"
                        : "text-emerald-700"
                    }
                  >
                    {formatCOP(preview.totalProfit)}
                  </strong>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsProductModalOpen(false);
                    setEditingProduct(null);
                  }}
                  className="px-4 py-2 rounded-xl border border-[#e2c6bc] text-xs font-semibold text-[#733a22] hover:bg-[#e2c6bc]/20 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-4 py-2 rounded-xl bg-[#733a22] hover:bg-[#5c2d19] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {savingProduct
                    ? "Guardando..."
                    : editingProduct
                      ? "Guardar cambios"
                      : "Guardar producto"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </>
  );
}

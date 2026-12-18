import { GlowSpinner } from "../../../components/ui/GlowLoader";

export default function InventoryProductFormModal({ form }) {
  const {
    isProductModalOpen,
    setIsProductModalOpen,
    editingProduct,
    setEditingProduct,
    isDuplicatingProduct = false,
    setIsDuplicatingProduct,
    handleSaveProduct,
    productForm,
    setProductForm,
    preview,
    formatCOP,
    formatPct,
    savingProduct,
  } = form;

  const closeModal = () => {
    setIsProductModalOpen(false);
    setEditingProduct(null);
    setIsDuplicatingProduct?.(false);
  };

  const badgeText = editingProduct
    ? "Edición rápida"
    : isDuplicatingProduct
      ? "Duplicar variante"
      : "Nuevo registro";

  const titleText = editingProduct
    ? "Editar producto"
    : isDuplicatingProduct
      ? "Duplicar producto"
      : "Agregar producto";

  return (
    <>
      {isProductModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          data-component="product-form-modal"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[#e2c6bc] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#a86d43]">
                  {badgeText}
                </span>
                <h3 className="text-base font-bold text-[#222222]">{titleText}</h3>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="cursor-pointer text-xs font-medium text-[#733a22] hover:underline"
              >
                Cerrar
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-3.5" data-role="product-form">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#733a22]">Marca</label>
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
                    className="w-full rounded-xl border border-[#e2c6bc] px-3.5 py-2 text-sm text-[#222222]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#733a22]">
                    SKU (opcional)
                  </label>
                  <input
                    type="text"
                    value={productForm.sku}
                    onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })}
                    placeholder="Ej. GLW-001"
                    className="w-full rounded-xl border border-[#e2c6bc] px-3.5 py-2 text-sm text-[#222222]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#733a22]">
                    Producto
                  </label>
                  <input
                    type="text"
                    required
                    value={productForm.name}
                    onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                    placeholder="Ej. Ácido Glicólico"
                    className="w-full rounded-xl border border-[#e2c6bc] px-3.5 py-2 text-sm text-[#222222]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#733a22]">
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
                    className="w-full rounded-xl border border-[#e2c6bc] px-3.5 py-2 text-sm text-[#222222]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#733a22]">Stock</label>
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
                    className="w-full rounded-xl border border-[#e2c6bc] px-3 py-2 text-sm text-[#222222]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#733a22]">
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
                    className="w-full rounded-xl border border-[#e2c6bc] px-3 py-2 text-sm text-[#222222]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#733a22]">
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
                    className="w-full rounded-xl border border-[#e2c6bc] px-3 py-2 text-sm text-[#222222]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#e2c6bc] bg-[#e2c6bc]/20 p-3 text-xs">
                <div>
                  <span className="block text-[#733a22]/80">Ganancia Unit.</span>
                  <strong className={preview.unitProfit < 0 ? "text-rose-700" : "text-[#222222]"}>
                    {formatCOP(preview.unitProfit)}
                  </strong>
                </div>
                <div>
                  <span className="block text-[#733a22]/80">% sobre costo</span>
                  <strong className="text-[#733a22]">{formatPct(preview.unitMarkupPct)}</strong>
                </div>
                <div>
                  <span className="block text-[#733a22]/80">Gan. Total Stock</span>
                  <strong
                    className={preview.totalProfit < 0 ? "text-rose-700" : "text-emerald-700"}
                  >
                    {formatCOP(preview.totalProfit)}
                  </strong>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="cursor-pointer rounded-xl border border-[#e2c6bc] px-4 py-2 text-xs font-semibold text-[#733a22] hover:bg-[#e2c6bc]/20"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="cursor-pointer rounded-xl bg-[#733a22] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5c2d19] disabled:opacity-50"
                >
                  {savingProduct ? (
                    <span className="inline-flex items-center gap-2">
                      <GlowSpinner size="xs" />
                      Guardando...
                    </span>
                  ) : editingProduct ? (
                    "Guardar cambios"
                  ) : isDuplicatingProduct ? (
                    "Crear variante"
                  ) : (
                    "Guardar producto"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
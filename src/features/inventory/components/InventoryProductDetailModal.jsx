export default function InventoryProductDetailModal({ detail }) {
  const {
    displayedProduct,
    closeProductDetail,
    getBrandLabel,
    formatCOP,
    setProductToView,
    initialProductId,
    onInitialProductHandled,
    handleOpenEditProduct,
    handleDuplicateProduct,
  } = detail;

  return (
    <>
      {displayedProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          data-component="product-detail-modal"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeProductDetail();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-detail-title"
            className="w-full max-w-lg space-y-5 rounded-2xl border border-[#e2c6bc] bg-white p-6 shadow-xl"
          >
            <header className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#a86d43]">
                  Detalle del producto
                </p>
                <h2 id="product-detail-title" className="text-lg font-bold text-[#222222]">
                  {displayedProduct.name ?? "Producto"}
                </h2>
                <p className="text-xs text-[#733a22]/75">
                  {getBrandLabel(displayedProduct)}
                  {displayedProduct.variant_name ? ` · ${displayedProduct.variant_name}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={closeProductDetail}
                className="cursor-pointer text-xs font-medium text-[#733a22] hover:underline"
              >
                Cerrar
              </button>
            </header>

            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl border border-[#e2c6bc]/70 bg-[#f8f6f5] p-3">
                <dt className="text-xs text-[#733a22]/75">SKU</dt>
                <dd className="mt-1 font-semibold text-[#222222]">{displayedProduct.sku || "—"}</dd>
              </div>
              <div className="rounded-xl border border-[#e2c6bc]/70 bg-[#f8f6f5] p-3">
                <dt className="text-xs text-[#733a22]/75">Stock disponible</dt>
                <dd className="mt-1 font-semibold text-[#222222]">
                  {Number(displayedProduct.stock_qty ?? 0)}
                </dd>
              </div>
              <div className="rounded-xl border border-[#e2c6bc]/70 bg-[#f8f6f5] p-3">
                <dt className="text-xs text-[#733a22]/75">Costo unitario</dt>
                <dd className="mt-1 font-semibold text-[#222222]">
                  {formatCOP(Number(displayedProduct.unit_cost ?? 0))}
                </dd>
              </div>
              <div className="rounded-xl border border-[#e2c6bc]/70 bg-[#f8f6f5] p-3">
                <dt className="text-xs text-[#733a22]/75">Precio de venta</dt>
                <dd className="mt-1 font-semibold text-[#222222]">
                  {formatCOP(Number(displayedProduct.unit_price ?? 0))}
                </dd>
              </div>
            </dl>

            <footer className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeProductDetail}
                className="cursor-pointer rounded-xl border border-[#e2c6bc] px-4 py-2 text-xs font-semibold text-[#733a22] hover:bg-[#e2c6bc]/20"
              >
                Cerrar
              </button>
              {handleDuplicateProduct && (
                <button
                  type="button"
                  onClick={() => {
                    const product = displayedProduct;
                    setProductToView(null);
                    if (initialProductId) onInitialProductHandled?.();
                    handleDuplicateProduct(product);
                  }}
                  className="cursor-pointer rounded-xl border border-[#e2c6bc] px-4 py-2 text-xs font-semibold text-[#733a22] hover:bg-[#e2c6bc]/20"
                >
                  Duplicar
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const product = displayedProduct;
                  setProductToView(null);
                  if (initialProductId) onInitialProductHandled?.();
                  handleOpenEditProduct(product);
                }}
                className="cursor-pointer rounded-xl bg-[#733a22] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5c2d19]"
              >
                Editar producto
              </button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}
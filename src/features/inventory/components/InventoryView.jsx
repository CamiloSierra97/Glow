import { useMemo, useState } from "react";
import { Copy, Trash2 } from "lucide-react";
import ConfirmDeleteModal from "../../../components/ConfirmDeleteModal";
import { GlowSpinner } from "../../../components/ui/GlowLoader";
import PaginationBar from "../../../components/ui/PaginationBar";
import { DEFAULT_PAGE_SIZE_OPTIONS, usePagination } from "@/components/ui/hooks/usePagination";
import { buildDuplicateProductDraft } from "../../../services/inventoryService";

const calcProductMetrics = (product) => {
  const stock = Number(product?.stock_qty ?? 0);
  const cost = Number(product?.unit_cost ?? 0);
  const price = Number(product?.unit_price ?? 0);

  const unitProfit = price - cost;
  const totalInvestment = cost * stock;
  const totalPotentialSale = price * stock;
  const totalProfit = unitProfit * stock;

  const unitIncreasePct = cost > 0 ? (unitProfit / cost) * 100 : 0;
  const totalIncreasePct = totalInvestment > 0 ? (totalProfit / totalInvestment) * 100 : 0;

  return {
    stock,
    cost,
    price,
    unitProfit,
    totalInvestment,
    totalPotentialSale,
    totalProfit,
    unitIncreasePct,
    totalIncreasePct,
  };
};

const EMPTY_FORM = {
  brand_name: "",
  name: "",
  variant_name: "",
  sku: "",
  stock_qty: 0,
  unit_cost: "",
  unit_price: "",
};

export default function InventoryView({
  products = [],
  onUpdateStock,
  onAddProduct,
  onCreateProduct,
  onDeleteProduct,
}) {
  const [selectedBrand, setSelectedBrand] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [onlyOutOfStock, setOnlyOutOfStock] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState("Agregar producto");
  const [saving, setSaving] = useState(false);

  const [productToDelete, setProductToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const brands = useMemo(() => {
    const map = new Map();
    for (const p of products) {
      const brandName = p.brands?.name || p.brand_name || "Sin marca";
      const key = p.brand_id ?? brandName;
      if (!map.has(key)) {
        map.set(key, { key, label: brandName, count: 0 });
      }
      map.get(key).count += 1;
    }
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label, "es"));
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    return products.filter((p) => {
      const brandKey = String(p.brand_id ?? p.brands?.name ?? p.brand_name ?? "Sin marca");
      if (selectedBrand !== "ALL" && brandKey !== String(selectedBrand)) {
        return false;
      }

      if (onlyOutOfStock && Number(p.stock_qty ?? 0) > 0) {
        return false;
      }

      if (!q) return true;

      const haystack = [p.name, p.variant_name, p.sku, p.brands?.name, p.brand_name]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [products, selectedBrand, onlyOutOfStock, searchTerm]);

  const {
    pageSize,
    totalPages,
    safePage,
    paginatedItems: paginatedProducts,
    setPage,
    setPageSize,
  } = usePagination(filteredProducts, { initialPageSize: 20 });

  const handlePageSizeChange = (nextSize) => {
    const parsed = Number(nextSize);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    setPageSize(Math.floor(parsed));
    setPage(1);
  };

  const summary = useMemo(() => {
    return filteredProducts.reduce(
      (acc, p) => {
        const m = calcProductMetrics(p);
        acc.investment += m.totalInvestment;
        acc.potentialSale += m.totalPotentialSale;
        acc.profit += m.totalProfit;
        acc.units += m.stock;
        return acc;
      },
      { investment: 0, potentialSale: 0, profit: 0, units: 0 },
    );
  }, [filteredProducts]);

  const summaryIncreasePct =
    summary.investment > 0 ? (summary.profit / summary.investment) * 100 : 0;

  const previewMetrics = useMemo(() => {
    return calcProductMetrics({
      stock_qty: Number(form.stock_qty || 0),
      unit_cost: Number(form.unit_cost || 0),
      unit_price: Number(form.unit_price || 0),
    });
  }, [form.stock_qty, form.unit_cost, form.unit_price]);

  const handleOpenAdd = () => {
    if (typeof onAddProduct === "function") {
      onAddProduct();
      return;
    }
    setForm(EMPTY_FORM);
    setModalTitle("Agregar producto");
    setIsModalOpen(true);
  };

  const handleDuplicateProduct = (product) => {
    setForm(buildDuplicateProductDraft(product));
    setModalTitle("Duplicar producto");
    setIsModalOpen(true);
  };

  const handleStepStock = (product, delta) => {
    if (!onUpdateStock) return;
    const nextQty = Math.max(0, Number(product.stock_qty ?? 0) + delta);
    onUpdateStock(product.id, nextQty, product);
  };

  const handleConfirmDelete = async () => {
    if (!productToDelete?.id || deleting) return;
    try {
      setDeleting(true);
      if (typeof onDeleteProduct === "function") {
        await onDeleteProduct(productToDelete.id, productToDelete);
      }
      setProductToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleSubmitNewProduct = async (e) => {
    e.preventDefault();
    const cleanName = form.name.trim().replace(/\s+/g, " ");
    if (!cleanName) return;

    const payload = {
      brand_name: (form.brand_name || "Sin marca").trim().replace(/\s+/g, " "),
      name: cleanName,
      variant_name: form.variant_name.trim() || null,
      sku: form.sku.trim() || null,
      stock_qty: Math.max(0, Number(form.stock_qty || 0)),
      unit_cost: Math.max(0, Number(form.unit_cost || 0)),
      unit_price: Math.max(0, Number(form.unit_price || 0)),
    };

    try {
      setSaving(true);
      if (typeof onCreateProduct === "function") {
        await onCreateProduct(payload);
      }
      setForm(EMPTY_FORM);
      setModalTitle("Agregar producto");
      setIsModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5" data-component="inventory-view">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-stone-900">Inventario por marca</h2>
          <p className="text-xs text-stone-500">
            Consulta existencias, ganancia unitaria, ganancia total en stock y % sobre costo.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-900 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-amber-950"
        >
          <span>+ Agregar producto</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-stone-200 pb-3">
        <button
          type="button"
          onClick={() => {
            setSelectedBrand("ALL");
            setPage(1);
          }}
          className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${selectedBrand === "ALL"
            ? "bg-amber-900 text-white"
            : "bg-stone-100 text-stone-700 hover:bg-stone-200"
            }`}
        >
          Todas las marcas ({products.length})
        </button>

        {brands.map((b) => {
          const active = String(selectedBrand) === String(b.key);
          return (
            <button
              key={b.key}
              type="button"
              onClick={() => {
                setSelectedBrand(b.key);
                setPage(1);
              }}
              className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${active
                ? "bg-amber-900 text-white"
                : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                }`}
            >
              {b.label} ({b.count})
            </button>
          );
        })}
      </div>

      <div
        className="flex flex-col items-stretch justify-between gap-3 rounded-xl border border-stone-200 bg-white p-3 sm:flex-row sm:items-center"
        data-role="inventory-filters"
      >
        <input
          type="text"
          data-field="product-search"
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setPage(1);
          }}
          placeholder="Buscar producto, variante, SKU o marca..."
          className="flex-1 rounded-lg border border-stone-200 px-3.5 py-2 text-sm focus:border-amber-800 focus:outline-none"
        />

        <label className="inline-flex cursor-pointer select-none items-center gap-2 px-1 text-sm text-stone-700">
          <input
            type="checkbox"
            data-filter="out-of-stock"
            checked={onlyOutOfStock}
            onChange={(e) => {
              setOnlyOutOfStock(e.target.checked);
              setPage(1);
            }}
            className="rounded border-stone-300 text-amber-900 focus:ring-amber-800"
          />
          <span>Solo agotados</span>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-stone-200 bg-white p-3.5">
          <div className="text-xs text-stone-500">Inversión en stock</div>
          <div className="text-lg font-semibold text-stone-900">
            ${summary.investment.toLocaleString("es-CO")}
          </div>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-3.5">
          <div className="text-xs text-stone-500">Venta potencial</div>
          <div className="text-lg font-semibold text-stone-900">
            ${summary.potentialSale.toLocaleString("es-CO")}
          </div>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-3.5">
          <div className="text-xs text-stone-500">Ganancia total en stock</div>
          <div className="text-lg font-semibold text-emerald-700">
            ${summary.profit.toLocaleString("es-CO")}
          </div>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-3.5">
          <div className="text-xs text-stone-500">% Ganancia sobre costo</div>
          <div className="text-lg font-semibold text-stone-900">
            {summaryIncreasePct.toFixed(1)}%
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm" data-table="inventory-by-brand">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-600">
              <tr>
                <th className="px-3 py-3">Marca</th>
                <th className="px-3 py-3">Producto</th>
                <th className="px-3 py-3">Variante</th>
                <th className="px-3 py-3 text-center">Stock</th>
                <th className="px-3 py-3 text-right">Costo Unit.</th>
                <th className="px-3 py-3 text-right">P. Venta</th>
                <th className="px-3 py-3 text-right">Ganancia Unit.</th>
                <th className="px-3 py-3 text-right">% Gan. Unit.</th>
                <th className="px-3 py-3 text-right">Total Inv.</th>
                <th className="px-3 py-3 text-right">Ganancia Total Stock</th>
                <th className="px-3 py-3 text-right">% Gan. Total</th>
                <th className="px-3 py-3 text-center">Acción</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-stone-100">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-4 py-8 text-center text-sm text-stone-500">
                    No hay productos que coincidan con este filtro.
                  </td>
                </tr>
              ) : (
                paginatedProducts.map((p) => {
                  const m = calcProductMetrics(p);
                  const stockBadgeClass =
                    m.stock === 0
                      ? "bg-rose-100 text-rose-800"
                      : m.stock === 1
                        ? "bg-amber-100 text-amber-800"
                        : "bg-emerald-100 text-emerald-800";

                  return (
                    <tr key={p.id} className="hover:bg-stone-50/70">
                      <td className="px-3 py-2.5">
                        <span className="inline-block rounded-full bg-stone-100 px-2.5 py-0.5 text-xs text-stone-700">
                          {p.brands?.name || p.brand_name || "Sin marca"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-medium text-stone-900">{p.name}</td>
                      <td className="px-3 py-2.5 text-stone-500">{p.variant_name || "—"}</td>
                      <td className="px-3 py-2.5">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleStepStock(p, -1)}
                            disabled={!onUpdateStock || m.stock <= 0}
                            className="h-6 w-6 cursor-pointer rounded-full border border-stone-300 text-stone-600 hover:bg-stone-100 disabled:opacity-40"
                          >
                            -
                          </button>
                          <span
                            className={`min-w-8 rounded-full px-2 py-0.5 text-center text-xs font-semibold ${stockBadgeClass}`}
                          >
                            {m.stock}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleStepStock(p, 1)}
                            disabled={!onUpdateStock}
                            className="h-6 w-6 cursor-pointer rounded-full border border-stone-300 text-stone-600 hover:bg-stone-100 disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right">${m.cost.toLocaleString("es-CO")}</td>
                      <td className="px-3 py-2.5 text-right font-medium">
                        ${m.price.toLocaleString("es-CO")}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        ${m.unitProfit.toLocaleString("es-CO")}
                      </td>
                      <td className="px-3 py-2.5 text-right text-stone-700">
                        {m.unitIncreasePct.toFixed(1)}%
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        ${m.totalInvestment.toLocaleString("es-CO")}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-emerald-700">
                        ${m.totalProfit.toLocaleString("es-CO")}
                      </td>
                      <td className="px-3 py-2.5 text-right font-medium text-emerald-700">
                        {m.totalIncreasePct.toFixed(1)}%
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDuplicateProduct(p)}
                            title="Duplicar producto"
                            aria-label={`Duplicar ${p.name}`}
                            className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-stone-200 p-1.5 text-stone-700 transition hover:bg-stone-100"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                          {onDeleteProduct && (
                            <button
                              type="button"
                              onClick={() => setProductToDelete(p)}
                              title="Eliminar producto"
                              aria-label={`Eliminar ${p.name}`}
                              className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-rose-200 p-1.5 text-rose-700 transition hover:bg-rose-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={filteredProducts.length}
          pageSize={pageSize}
          pageSizeOptions={DEFAULT_PAGE_SIZE_OPTIONS}
          onPageChange={setPage}
          onPageSizeChange={handlePageSizeChange}
          itemLabel="productos"
        />
      </div>

      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          data-component="product-form-modal"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-stone-900">{modalTitle}</h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="cursor-pointer text-sm text-stone-400 hover:text-stone-700"
              >
                Cerrar
              </button>
            </div>

            <form onSubmit={handleSubmitNewProduct} className="space-y-3" data-role="product-form">
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-600">Marca</label>
                <input
                  type="text"
                  required
                  value={form.brand_name}
                  onChange={(e) => setForm({ ...form, brand_name: e.target.value })}
                  placeholder="Ej. Girly, The Ordinary..."
                  className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-600">Producto</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ej. Ácido Glicólico"
                    className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-600">Variante</label>
                  <input
                    type="text"
                    value={form.variant_name}
                    onChange={(e) => setForm({ ...form, variant_name: e.target.value })}
                    placeholder="Ej. 100 ml, Tono 02..."
                    className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-600">
                    Stock inicial
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.stock_qty}
                    onChange={(e) => setForm({ ...form, stock_qty: e.target.value })}
                    className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-600">
                    Costo Unit.
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.unit_cost}
                    onChange={(e) => setForm({ ...form, unit_cost: e.target.value })}
                    className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-600">P. Venta</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.unit_price}
                    onChange={(e) => setForm({ ...form, unit_price: e.target.value })}
                    className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-stone-600">
                  SKU (opcional)
                </label>
                <input
                  type="text"
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  placeholder="Déjalo vacío o escribe un SKU nuevo"
                  className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs">
                <div>
                  <span className="block text-stone-500">Ganancia Unit.</span>
                  <strong className="text-stone-900">
                    ${previewMetrics.unitProfit.toLocaleString("es-CO")}
                  </strong>
                </div>
                <div>
                  <span className="block text-stone-500">% sobre costo</span>
                  <strong className="text-emerald-700">
                    {previewMetrics.unitIncreasePct.toFixed(1)}%
                  </strong>
                </div>
                <div>
                  <span className="block text-stone-500">Gan. Total Stock</span>
                  <strong className="text-emerald-700">
                    ${previewMetrics.totalProfit.toLocaleString("es-CO")}
                  </strong>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="cursor-pointer rounded-lg border border-stone-200 px-3.5 py-2 text-sm text-stone-600 hover:bg-stone-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="cursor-pointer rounded-lg bg-amber-900 px-4 py-2 text-sm font-medium text-white hover:bg-amber-950 disabled:opacity-50"
                >
                  {saving ? (
                    <span className="inline-flex items-center gap-2">
                      <GlowSpinner size="xs" />
                      Guardando...
                    </span>
                  ) : (
                    "Guardar producto"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(productToDelete)}
        title="Eliminar producto"
        description="El producto se marcará como eliminado y dejará de mostrarse en el inventario activo."
        itemLabel={
          productToDelete
            ? `${productToDelete.name}${productToDelete.variant_name ? ` (${productToDelete.variant_name})` : ""
            }`
            : ""
        }
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!deleting) setProductToDelete(null);
        }}
      />
    </div>
  );
}
import { useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import ConfirmDeleteModal from "../../../components/ConfirmDeleteModal";

const calcProductMetrics = (product) => {
  const stock = Number(product?.stock_qty ?? 0);
  const cost = Number(product?.unit_cost ?? 0);
  const price = Number(product?.unit_price ?? 0);

  const unitProfit = price - cost;
  const totalInvestment = cost * stock;
  const totalPotentialSale = price * stock;
  const totalProfit = unitProfit * stock;

  // Cuánto más en % es el precio de venta (y) frente al costo (x)
  const unitIncreasePct = cost > 0 ? (unitProfit / cost) * 100 : 0;

  // Para el total de unidades en stock: cuánto más es la venta total frente a la inversión total
  const totalIncreasePct =
    totalInvestment > 0 ? (totalProfit / totalInvestment) * 100 : 0;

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
}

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
  const [saving, setSaving] = useState(false);

  // Estado para eliminación lógica con confirmación
  const [productToDelete, setProductToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [form, setForm] = useState({
    brand_name: "",
    name: "",
    variant_name: "",
    sku: "",
    stock_qty: 0,
    unit_cost: "",
    unit_price: "",
  });

  const brands = useMemo(() => {
    const map = new Map();
    for (const p of products) {
      const brandName = p.brands?.name || "Sin marca";
      const key = p.brand_id ?? brandName;
      if (!map.has(key)) {
        map.set(key, { key, label: brandName, count: 0 });
      }
      map.get(key).count += 1;
    }
    return Array.from(map.values()).sort((a, b) =>
      a.label.localeCompare(b.label, "es")
    );
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    return products.filter((p) => {
      const brandKey = String(p.brand_id ?? p.brands?.name ?? "Sin marca");
      if (selectedBrand !== "ALL" && brandKey !== String(selectedBrand)) {
        return false;
      }

      if (onlyOutOfStock && Number(p.stock_qty ?? 0) > 0) {
        return false;
      }

      if (!q) return true;

      const haystack = [p.name, p.variant_name, p.sku, p.brands?.name]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [products, selectedBrand, onlyOutOfStock, searchTerm]);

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
      { investment: 0, potentialSale: 0, profit: 0, units: 0 }
    );
  }, [filteredProducts]);

  // % global de incremento sobre la inversión total de la vista activa
  const summaryIncreasePct =
    summary.investment > 0 ? (summary.profit / summary.investment) * 100 : 0;

  // Vista previa en vivo dentro del modal de crear producto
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
    if (!form.name.trim()) return;

    const payload = {
      brand_name: form.brand_name.trim(),
      name: form.name.trim(),
      variant_name: form.variant_name.trim() || null,
      sku: form.sku.trim() || null,
      stock_qty: Number(form.stock_qty || 0),
      unit_cost: Number(form.unit_cost || 0),
      unit_price: Number(form.unit_price || 0),
    };

    try {
      setSaving(true);
      if (typeof onCreateProduct === "function") {
        await onCreateProduct(payload);
      }
      setForm({
        brand_name: "",
        name: "",
        variant_name: "",
        sku: "",
        stock_qty: 0,
        unit_cost: "",
        unit_price: "",
      });
      setIsModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5" data-component="inventory-view">
      {/* Encabezado de sección con botón Agregar producto */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-stone-900">
            Inventario por marca
          </h2>
          <p className="text-xs text-stone-500">
            Consulta existencias, ganancia unitaria, ganancia total en stock y % sobre costo.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-amber-900 text-white text-sm font-medium hover:bg-amber-950 transition shadow-sm cursor-pointer"
        >
          <span>+ Agregar producto</span>
        </button>
      </div>

      {/* Pestañas tipo "hojas" por marca */}
      <div className="flex flex-wrap gap-2 border-b border-stone-200 pb-3">
        <button
          type="button"
          onClick={() => setSelectedBrand("ALL")}
          className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition cursor-pointer ${selectedBrand === "ALL"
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
              onClick={() => setSelectedBrand(b.key)}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition cursor-pointer ${active
                  ? "bg-amber-900 text-white"
                  : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                }`}
            >
              {b.label} ({b.count})
            </button>
          );
        })}
      </div>

      {/* Buscador y filtro de agotados */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-white p-3 rounded-xl border border-stone-200" data-role="inventory-filters">
        <input
          type="text"
          data-field="product-search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Buscar producto, variante, SKU o marca..."
          className="flex-1 px-3.5 py-2 text-sm rounded-lg border border-stone-200 focus:outline-none focus:border-amber-800"
        />

        <label className="inline-flex items-center gap-2 text-sm text-stone-700 cursor-pointer select-none px-1">
          <input
            type="checkbox"
            data-filter="out-of-stock"
            checked={onlyOutOfStock}
            onChange={(e) => setOnlyOutOfStock(e.target.checked)}
            className="rounded border-stone-300 text-amber-900 focus:ring-amber-800"
          />
          <span>Solo agotados</span>
        </label>
      </div>

      {/* Resumen de la "hoja" activa */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-white border border-stone-200">
          <div className="text-xs text-stone-500">Inversión en stock</div>
          <div className="text-lg font-semibold text-stone-900">
            ${summary.investment.toLocaleString("es-CO")}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white border border-stone-200">
          <div className="text-xs text-stone-500">Venta potencial</div>
          <div className="text-lg font-semibold text-stone-900">
            ${summary.potentialSale.toLocaleString("es-CO")}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white border border-stone-200">
          <div className="text-xs text-stone-500">Ganancia total en stock</div>
          <div className="text-lg font-semibold text-emerald-700">
            ${summary.profit.toLocaleString("es-CO")}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white border border-stone-200">
          <div className="text-xs text-stone-500">% Ganancia sobre costo</div>
          <div className="text-lg font-semibold text-stone-900">
            {summaryIncreasePct.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Tabla de inventario */}
      <div className="bg-white rounded-xl border border-stone-200 overflow-x-auto">
        <table className="w-full text-sm text-left" data-table="inventory-by-brand">
          <thead className="bg-stone-50 text-stone-600 border-b border-stone-200 text-xs uppercase">
            <tr>
              <th className="py-3 px-3">Marca</th>
              <th className="py-3 px-3">Producto</th>
              <th className="py-3 px-3">Variante</th>
              <th className="py-3 px-3 text-center">Stock</th>
              <th className="py-3 px-3 text-right">Costo Unit.</th>
              <th className="py-3 px-3 text-right">P. Venta</th>
              <th className="py-3 px-3 text-right">Ganancia Unit.</th>
              <th className="py-3 px-3 text-right">% Gan. Unit.</th>
              <th className="py-3 px-3 text-right">Total Inv.</th>
              <th className="py-3 px-3 text-right">Ganancia Total Stock</th>
              <th className="py-3 px-3 text-right">% Gan. Total</th>
              {onDeleteProduct && (
                <th className="py-3 px-3 text-center">Acción</th>
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-stone-100">
            {filteredProducts.length === 0 ? (
              <tr>
                <td
                  colSpan={onDeleteProduct ? 12 : 11}
                  className="py-8 px-4 text-center text-sm text-stone-500"
                >
                  No hay productos que coincidan con este filtro.
                </td>
              </tr>
            ) : (
              filteredProducts.map((p) => {
                const m = calcProductMetrics(p);
                const stockBadgeClass =
                  m.stock === 0
                    ? "bg-rose-100 text-rose-800"
                    : m.stock === 1
                      ? "bg-amber-100 text-amber-800"
                      : "bg-emerald-100 text-emerald-800";

                return (
                  <tr key={p.id} className="hover:bg-stone-50/70">
                    <td className="py-2.5 px-3">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-xs bg-stone-100 text-stone-700">
                        {p.brands?.name || "Sin marca"}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-medium text-stone-900">
                      {p.name}
                    </td>
                    <td className="py-2.5 px-3 text-stone-500">
                      {p.variant_name || "—"}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStepStock(p, -1)}
                          disabled={!onUpdateStock || m.stock <= 0}
                          className="w-6 h-6 rounded-full border border-stone-300 text-stone-600 hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
                        >
                          -
                        </button>
                        <span
                          className={`min-w-8 text-center px-2 py-0.5 rounded-full text-xs font-semibold ${stockBadgeClass}`}
                        >
                          {m.stock}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleStepStock(p, 1)}
                          disabled={!onUpdateStock}
                          className="w-6 h-6 rounded-full border border-stone-300 text-stone-600 hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      ${m.cost.toLocaleString("es-CO")}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium">
                      ${m.price.toLocaleString("es-CO")}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      ${m.unitProfit.toLocaleString("es-CO")}
                    </td>
                    <td className="py-2.5 px-3 text-right text-stone-700">
                      {m.unitIncreasePct.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      ${m.totalInvestment.toLocaleString("es-CO")}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-emerald-700">
                      ${m.totalProfit.toLocaleString("es-CO")}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-emerald-700">
                      {m.totalIncreasePct.toFixed(1)}%
                    </td>
                    {onDeleteProduct && (
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => setProductToDelete(p)}
                          title="Eliminar producto"
                          aria-label={`Eliminar ${p.name}`}
                          className="inline-flex items-center justify-center rounded-lg border border-rose-200 p-1.5 text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Modal integrado para agregar producto (si no se maneja desde el padre) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" data-component="product-form-modal">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl border border-stone-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-stone-900">
                Agregar producto
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-stone-400 hover:text-stone-700 text-sm cursor-pointer"
              >
                Cerrar
              </button>
            </div>

            <form onSubmit={handleSubmitNewProduct} className="space-y-3" data-role="product-form">
              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1">
                  Marca
                </label>
                <input
                  type="text"
                  required
                  value={form.brand_name}
                  onChange={(e) =>
                    setForm({ ...form, brand_name: e.target.value })
                  }
                  placeholder="Ej. Girly, The Ordinary..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-stone-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">
                    Producto
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ej. Ácido Glicólico"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">
                    Variante
                  </label>
                  <input
                    type="text"
                    value={form.variant_name}
                    onChange={(e) =>
                      setForm({ ...form, variant_name: e.target.value })
                    }
                    placeholder="Ej. 100 ml, Tónico..."
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">
                    Stock inicial
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.stock_qty}
                    onChange={(e) =>
                      setForm({ ...form, stock_qty: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">
                    Costo Unit.
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.unit_cost}
                    onChange={(e) =>
                      setForm({ ...form, unit_cost: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-600 mb-1">
                    P. Venta
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.unit_price}
                    onChange={(e) =>
                      setForm({ ...form, unit_price: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-200"
                  />
                </div>
              </div>

              {/* Cálculo en vivo antes de guardar */}
              <div className="rounded-xl bg-stone-50 border border-stone-200 p-3 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <span className="text-stone-500 block">Ganancia Unit.</span>
                  <strong className="text-stone-900">
                    ${previewMetrics.unitProfit.toLocaleString("es-CO")}
                  </strong>
                </div>
                <div>
                  <span className="text-stone-500 block">% sobre costo</span>
                  <strong className="text-emerald-700">
                    {previewMetrics.unitIncreasePct.toFixed(1)}%
                  </strong>
                </div>
                <div>
                  <span className="text-stone-500 block">Gan. Total Stock</span>
                  <strong className="text-emerald-700">
                    ${previewMetrics.totalProfit.toLocaleString("es-CO")}
                  </strong>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-2 text-sm rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm rounded-lg bg-amber-900 text-white font-medium hover:bg-amber-950 disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "Guardando..." : "Guardar producto"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de confirmación para marcar como eliminado (deleted = true) */}
      <ConfirmDeleteModal
        isOpen={Boolean(productToDelete)}
        title="Eliminar producto"
        description="El producto se marcará como eliminado y dejará de mostrarse en el inventario activo."
        itemLabel={
          productToDelete
            ? `${productToDelete.name}${productToDelete.variant_name
              ? ` (${productToDelete.variant_name})`
              : ""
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
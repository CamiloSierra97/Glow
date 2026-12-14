import { useEffect, useMemo, useState } from "react";
import {
  Search,
  AlertTriangle,
  DollarSign,
  TrendingUp,
  Plus,
  Minus,
  Layers,
  Trash2,
  Pencil,
} from "lucide-react";
import {
  getProducts,
  updateProductStock,
  createProduct,
  updateProduct,
  deleteProduct,
} from "../services/inventoryService";
import ConfirmDeleteModal from "./ConfirmDeleteModal";

const formatCOP = (value) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(Number(value)) ? Number(value) : 0);

const formatPct = (value) =>
  `${(Number.isFinite(Number(value)) ? Number(value) : 0).toFixed(1)}%`;

const getBrandLabel = (product) =>
  product?.brands?.name ?? product?.brand_name ?? product?.brand ?? "Sin marca";

const EMPTY_PRODUCT_FORM = {
  brand_name: "",
  name: "",
  variant_name: "",
  sku: "",
  stock_qty: 0,
  unit_cost: "",
  unit_price: "",
};

export default function InventoryPage({ onAddProduct, onCreateProduct, initialIssueFilter = "ALL",
  onClearIssueFilter, initialProductId = null, initialProductSearch = "",
  onInitialProductHandled }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState("");
  const [search, setSearch] = useState(initialProductSearch);
  const [selectedBrand, setSelectedBrand] = useState("TODAS");
  const [onlyOutOfStock, setOnlyOutOfStock] = useState(false);

  // Eliminación lógica con confirmación
  const [productToDelete, setProductToDelete] = useState(null);
  const [deletingProduct, setDeletingProduct] = useState(false);

  // Modal de crear / editar producto
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [savingProduct, setSavingProduct] = useState(false);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT_FORM);
  const [issueFilter, setIssueFilter] = useState(initialIssueFilter || "ALL");
  const [productToView, setProductToView] = useState(null);

  const loadInventory = async () => {
    setLoading(true);
    setActionError("");
    try {
      const data = await getProducts();
      setProducts(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Error cargando inventario:", error);
      setActionError(
        error?.response?.data?.message ||
        error?.message ||
        "No se pudo cargar el inventario."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    getProducts()
      .then((data) => {
        if (cancelled) return;
        setProducts(Array.isArray(data) ? data : []);
        setActionError("");
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("Error cargando inventario:", err);
        setActionError(
          err?.response?.data?.message ||
          err?.message ||
          "No se pudo cargar el inventario."
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleStockChange = async (product, delta) => {
    const currentQty = Number(product.stock_qty ?? 0);
    const nextQty = Math.max(0, currentQty + delta);
    if (nextQty === currentQty) return;

    setActionError("");
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, stock_qty: nextQty } : p))
    );

    try {
      await updateProductStock(product.id, nextQty);
    } catch (error) {
      console.error("Error actualizando stock:", error);
      setActionError(
        error?.response?.data?.message ||
        error?.message ||
        "No se pudo actualizar el stock."
      );
      await loadInventory();
    }
  };

  const handleConfirmDeleteProduct = async () => {
    if (!productToDelete?.id || deletingProduct) return;
    setDeletingProduct(true);
    setActionError("");
    try {
      await deleteProduct(productToDelete.id);
      setProducts((prev) => prev.filter((p) => p.id !== productToDelete.id));
      setProductToDelete(null);
    } catch (error) {
      console.error("Error eliminando producto:", error);
      setActionError(
        error?.response?.data?.message ||
        error?.message ||
        "No se pudo eliminar el producto."
      );
    } finally {
      setDeletingProduct(false);
    }
  };

  const brandTabs = useMemo(() => {
    const counts = new Map();
    for (const p of products) {
      const label = getBrandLabel(p);
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }

    const sorted = Array.from(counts.entries())
      .sort(([a], [b]) => a.localeCompare(b, "es"))
      .map(([name, count]) => ({ name, count }));

    return [{ name: "TODAS", count: products.length }, ...sorted];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();

    const nameCounts = new Map();
    for (const item of products) {
      const k = String(item.name ?? "").trim().toLowerCase();
      if (!k) continue;
      nameCounts.set(k, (nameCounts.get(k) ?? 0) + 1);
    }

    return products.filter((p) => {
      const brandLabel = getBrandLabel(p);
      const name = (p.name ?? "").toLowerCase();
      const variant = (p.variant_name ?? "").toLowerCase();
      const sku = (p.sku ?? "").toLowerCase();
      const cost = Number(p.unit_cost ?? 0);
      const price = Number(p.unit_price ?? 0);

      const matchesBrand =
        selectedBrand === "TODAS" || brandLabel === selectedBrand;
      const matchesSearch =
        !q ||
        name.includes(q) ||
        variant.includes(q) ||
        sku.includes(q) ||
        brandLabel.toLowerCase().includes(q);
      const matchesStock = !onlyOutOfStock || Number(p.stock_qty ?? 0) === 0;

      let matchesIssue = true;
      if (issueFilter === "missing_price") matchesIssue = price <= 0;
      else if (issueFilter === "missing_cost") matchesIssue = cost <= 0;
      else if (issueFilter === "duplicate_name") {
        const k = String(p.name ?? "").trim().toLowerCase();
        matchesIssue = Boolean(k) && (nameCounts.get(k) ?? 0) > 1;
      } else if (issueFilter === "bad_margin") {
        matchesIssue = price > 0 && cost >= price;
      }

      return matchesBrand && matchesSearch && matchesStock && matchesIssue;
    });
  }, [products, selectedBrand, search, onlyOutOfStock, issueFilter]);

  const kpis = useMemo(() => {
    return filteredProducts.reduce(
      (acc, p) => {
        const qty = Number(p.stock_qty ?? 0);
        const cost = Number(p.unit_cost ?? 0);
        const price = Number(p.unit_price ?? 0);
        const inv = qty * cost;
        const sale = qty * price;

        acc.units += qty;
        acc.investment += inv;
        acc.potentialSale += sale;
        acc.profit += sale - inv;
        if (qty === 0) acc.outOfStock += 1;
        return acc;
      },
      { units: 0, investment: 0, potentialSale: 0, profit: 0, outOfStock: 0 }
    );
  }, [filteredProducts]);

  const kpiCostMarkupPct =
    kpis.investment > 0 ? (kpis.profit / kpis.investment) * 100 : 0;
  const requestedProduct = initialProductId
    ? products.find((item) => item.id === initialProductId) ?? null
    : null;
  const displayedProduct = productToView || requestedProduct;
  const visibleActionError =
    actionError ||
    (initialProductId && !loading && !requestedProduct
      ? "No se encontró el producto seleccionado en el inventario."
      : "");

  const closeProductDetail = () => {
    setProductToView(null);
    if (initialProductId) onInitialProductHandled?.();
  };

  const preview = useMemo(() => {
    const qty = Number(productForm.stock_qty || 0);
    const cost = Number(productForm.unit_cost || 0);
    const price = Number(productForm.unit_price || 0);
    const unitProfit = price - cost;
    const totalInv = qty * cost;
    const totalProfit = unitProfit * qty;
    const unitMarkupPct = cost > 0 ? (unitProfit / cost) * 100 : 0;

    return { unitProfit, totalInv, totalProfit, unitMarkupPct };
  }, [productForm.stock_qty, productForm.unit_cost, productForm.unit_price]);

  const handleOpenAddProduct = () => {
    if (typeof onAddProduct === "function") {
      onAddProduct();
      return;
    }
    setActionError("");
    setEditingProduct(null);
    setProductForm({
      ...EMPTY_PRODUCT_FORM,
      brand_name: selectedBrand !== "TODAS" ? selectedBrand : "",
    });
    setIsProductModalOpen(true);
  };

  const handleOpenEditProduct = (product) => {
    setActionError("");
    setEditingProduct(product);
    setProductForm({
      brand_name: getBrandLabel(product) === "Sin marca" ? "" : getBrandLabel(product),
      name: product.name ?? "",
      variant_name: product.variant_name ?? "",
      sku: product.sku ?? "",
      stock_qty: Number(product.stock_qty ?? 0),
      unit_cost: product.unit_cost ?? "",
      unit_price: product.unit_price ?? "",
    });
    setIsProductModalOpen(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    const cleanName = productForm.name.trim().replace(/\s+/g, " ");
    if (!cleanName) {
      setActionError("El nombre del producto es obligatorio.");
      return;
    }

    const payload = {
      brand_name: (productForm.brand_name || "Sin marca")
        .trim()
        .replace(/\s+/g, " "),
      name: cleanName,
      variant_name: productForm.variant_name.trim() || null,
      sku: productForm.sku.trim() || null,
      stock_qty: Math.max(0, Number(productForm.stock_qty || 0)),
      unit_cost: Math.max(0, Number(productForm.unit_cost || 0)),
      unit_price: Math.max(0, Number(productForm.unit_price || 0)),
    };

    try {
      setSavingProduct(true);
      setActionError("");

      if (editingProduct?.id) {
        const updated = await updateProduct(editingProduct.id, payload);
        setProducts((prev) =>
          prev.map((p) =>
            p.id === editingProduct.id ? { ...p, ...updated } : p
          )
        );
      } else if (typeof onCreateProduct === "function") {
        await onCreateProduct(payload);
        await loadInventory();
      } else {
        await createProduct(payload);
        await loadInventory();
      }

      setIsProductModalOpen(false);
      setEditingProduct(null);
      setProductForm(EMPTY_PRODUCT_FORM);
    } catch (error) {
      console.error("Error guardando producto:", error);
      setActionError(
        error?.response?.data?.message ||
        error?.message ||
        "No se pudo guardar el producto."
      );
    } finally {
      setSavingProduct(false);
    }
  };

  return (
    <div className="space-y-6" data-component="inventory-page">
      {/* Barra de contexto y acción */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm text-[#733a22]/85">
            Vista por marca, cálculo de ganancia y % de incremento sobre el costo.
          </p>
          {selectedBrand !== "TODAS" && (
            <span className="rounded-full bg-[#e2c6bc]/45 px-2.5 py-0.5 text-xs font-semibold text-[#733a22]">
              {selectedBrand}
            </span>
          )}
          {issueFilter !== "ALL" && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
              Filtro: {issueFilter}
              <button
                type="button"
                onClick={() => {
                  setIssueFilter("ALL");
                  onClearIssueFilter?.();
                }}
                className="underline cursor-pointer"
              >
                Quitar
              </button>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleOpenAddProduct}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#733a22] hover:bg-[#5c2d19] text-white text-sm font-medium transition shadow-xs cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Agregar producto
        </button>
      </div>

      {visibleActionError && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          <span>{visibleActionError}</span>
          <button
            type="button"
            onClick={() => {
              setActionError("");
              if (initialProductId && !requestedProduct) {
                onInitialProductHandled?.();
              }
            }}
            className="font-semibold underline cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#733a22]">
            <span className="text-xs font-semibold uppercase tracking-wide">
              Inversión en Stock
            </span>
            <div className="p-2 rounded-lg bg-[#e2c6bc]/35 text-[#a86d43]">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-[#222222] mt-3">
            {formatCOP(kpis.investment)}
          </p>
          <p className="text-xs text-[#733a22]/80 mt-1">
            {kpis.units} unidades físicas
          </p>
        </div>

        <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#733a22]">
            <span className="text-xs font-semibold uppercase tracking-wide">
              Venta Potencial
            </span>
            <div className="p-2 rounded-lg bg-[#e2c6bc]/35 text-[#a86d43]">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-[#222222] mt-3">
            {formatCOP(kpis.potentialSale)}
          </p>
          <p className="text-xs text-[#733a22]/80 mt-1">
            {filteredProducts.length} de {products.length} referencias
          </p>
        </div>

        <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#733a22]">
            <span className="text-xs font-semibold uppercase tracking-wide">
              Ganancia Bruta Est.
            </span>
            <div className="p-2 rounded-lg bg-[#e2c6bc]/35 text-[#a86d43]">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-[#733a22] mt-3">
            {formatCOP(kpis.profit)}
          </p>
          <p className="text-xs text-[#733a22]/80 mt-1">
            +{formatPct(kpiCostMarkupPct)} sobre costo
          </p>
        </div>

        <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#733a22]">
            <span className="text-xs font-semibold uppercase tracking-wide">
              Agotados
            </span>
            <div className="p-2 rounded-lg bg-rose-100 text-rose-700">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-rose-700 mt-3">
            {kpis.outOfStock}
          </p>
          <p className="text-xs text-[#733a22]/80 mt-1">
            Referencias con 0 unidades
          </p>
        </div>
      </div>

      {/* Pestañas tipo "hojas" por marca */}
      <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 pb-1 gap-x-4 gap-y-3">
          {brandTabs.map((tab) => {
            const isActive = selectedBrand === tab.name;
            return (
              <button
                key={tab.name}
                type="button"
                onClick={() => setSelectedBrand(tab.name)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${isActive
                  ? "bg-[#733a22] text-white shadow-2xs"
                  : "bg-[#e2c6bc]/25 text-[#733a22] hover:bg-[#d1a798]/80"
                  }`}
              >
                {tab.name === "TODAS" ? "Todas las marcas" : tab.name}{" "}
                <span
                  className={`ml-1 px-1.5 py-0.2 rounded-full text-[11px] ${isActive
                    ? "bg-white/20 text-white"
                    : "bg-white/80 text-[#733a22]"
                    }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filtros */}
      <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-4 shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between" data-role="inventory-filters">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#733a22]/70 absolute left-3.5 top-2.5" />
          <input
            type="text"
            data-field="product-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar producto, variante, SKU o marca..."
            className="w-full border border-[#e2c6bc] rounded-xl pl-10 pr-4 py-2 text-sm text-[#222222] placeholder-[#733a22]/60 focus:outline-none focus:border-[#a86d43] bg-white"
          />
        </div>

        <div className="flex flex-wrap gap-3 items-center">
          <select
            data-filter="product-brand"
            value={selectedBrand}
            onChange={(e) => setSelectedBrand(e.target.value)}
            className="bg-white border border-[#e2c6bc] rounded-xl px-3 py-2 text-sm text-[#222222] focus:outline-none focus:border-[#a86d43]"
          >
            {brandTabs.map((tab) => (
              <option key={tab.name} value={tab.name}>
                {tab.name === "TODAS" ? "Todas las marcas" : tab.name}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-2 text-sm text-[#733a22] font-medium cursor-pointer select-none px-2">
            <input
              type="checkbox"
              data-filter="out-of-stock"
              checked={onlyOutOfStock}
              onChange={(e) => setOnlyOutOfStock(e.target.checked)}
              className="rounded border-[#e2c6bc] accent-[#a86d43]"
            />
            Solo agotados
          </label>
        </div>
      </div>

      {/* Tabla */}
      <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse table-fixed min-w-255" data-table="inventory">
            <thead>
              <tr className="border-b border-[#e2c6bc] text-xs uppercase text-[#733a22] bg-[#e2c6bc]/25">
                <th className="py-3.5 px-4">Marca</th>
                <th className="py-3.5 px-4">Producto</th>
                <th className="py-3.5 px-4">Variante / SKU</th>
                <th className="py-3.5 px-4 text-center">Stock</th>
                <th className="py-3.5 px-4 text-right">Costo Unit.</th>
                <th className="py-3.5 px-4 text-right">P. Venta</th>
                <th className="py-3.5 px-4 text-right">Ganancia Unit.</th>
                <th className="py-3.5 px-4 text-right">% Gan. Unit.</th>
                <th className="py-3.5 px-4 text-right">Total Inv.</th>
                <th className="py-3.5 px-4 text-right">Gan. Total Stock</th>
                <th className="py-3.5 px-4 text-right">% Gan. Total</th>
                <th className="py-3.5 px-3 text-center w-24">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2c6bc]/40 text-sm">
              {loading ? (
                <tr>
                  <td colSpan="12" className="py-10 text-center text-[#733a22]/80">
                    Cargando inventario...
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan="12" className="py-10 text-center text-[#733a22]/80">
                    No hay productos que coincidan con el filtro.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => {
                  const qty = Number(p.stock_qty ?? 0);
                  const cost = Number(p.unit_cost ?? 0);
                  const price = Number(p.unit_price ?? 0);
                  const unitProfit = price - cost;
                  const totalInv = qty * cost;
                  const totalStockProfit = unitProfit * qty;

                  const unitMarkupPct = cost > 0 ? (unitProfit / cost) * 100 : 0;
                  const totalMarkupPct =
                    totalInv > 0 ? (totalStockProfit / totalInv) * 100 : 0;

                  return (
                    <tr key={p.id} className="hover:bg-[#d1c9c9]/60 transition">
                      <td className="py-3 px-4">
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#e2c6bc]/45 text-[#733a22]">
                          {getBrandLabel(p)}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-medium text-[#222222] wrap-break-word">
                        <button
                          type="button"
                          onClick={() => setProductToView(p)}
                          aria-label={`Ver detalle de ${p.name ?? "producto"}`}
                          className="text-left hover:text-[#733a22] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a86d43] cursor-pointer"
                        >
                          {p.name ?? "—"}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-[#733a22]/80 wrap-break-word text-xs">
                        <div>{p.variant_name ?? "—"}</div>
                        {p.sku && (
                          <div className="text-[11px] text-[#733a22]/60">
                            SKU: {p.sku}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleStockChange(p, -1)}
                            disabled={qty <= 0}
                            className="p-1 rounded-lg border border-[#e2c6bc] bg-white hover:bg-[#e2c6bc]/30 disabled:opacity-40 text-[#733a22] cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span
                            className={`min-w-[2.2rem] text-center font-semibold px-2 py-0.5 rounded-md text-xs ${qty === 0
                              ? "bg-rose-100 text-rose-700"
                              : qty <= 2
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-100 text-emerald-800"
                              }`}
                          >
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleStockChange(p, 1)}
                            className="p-1 rounded-lg border border-[#e2c6bc] bg-white hover:bg-[#e2c6bc]/30 text-[#733a22] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right text-[#222222]/80">
                        {formatCOP(cost)}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-[#222222]">
                        {formatCOP(price)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-medium ${unitProfit < 0 ? "text-rose-700" : "text-[#733a22]"
                          }`}
                      >
                        {formatCOP(unitProfit)}
                      </td>
                      <td className="py-3 px-4 text-right font-medium text-[#222222]">
                        {formatPct(unitMarkupPct)}
                      </td>
                      <td className="py-3 px-4 text-right text-[#222222]">
                        {formatCOP(totalInv)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-semibold ${totalStockProfit < 0
                          ? "text-rose-700"
                          : "text-emerald-700"
                          }`}
                      >
                        {formatCOP(totalStockProfit)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-semibold ${totalMarkupPct < 0
                          ? "text-rose-700"
                          : "text-emerald-700"
                          }`}
                      >
                        {formatPct(totalMarkupPct)}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <div className="inline-flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditProduct(p)}
                            title="Editar producto"
                            aria-label={`Editar ${p.name ?? "producto"}`}
                            className="inline-flex items-center justify-center rounded-lg border border-[#e2c6bc] p-1.5 text-[#733a22] hover:bg-[#e2c6bc]/35 transition cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setProductToDelete(p)}
                            title="Eliminar producto"
                            aria-label={`Eliminar ${p.name ?? "producto"}`}
                            className="inline-flex items-center justify-center rounded-lg border border-rose-200 p-1.5 text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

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
            className="w-full max-w-lg rounded-2xl border border-[#e2c6bc] bg-white p-6 shadow-xl space-y-5"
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
                className="text-xs font-medium text-[#733a22] hover:underline cursor-pointer"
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
                <dd className="mt-1 font-semibold text-[#222222]">{Number(displayedProduct.stock_qty ?? 0)}</dd>
              </div>
              <div className="rounded-xl border border-[#e2c6bc]/70 bg-[#f8f6f5] p-3">
                <dt className="text-xs text-[#733a22]/75">Costo unitario</dt>
                <dd className="mt-1 font-semibold text-[#222222]">{formatCOP(Number(displayedProduct.unit_cost ?? 0))}</dd>
              </div>
              <div className="rounded-xl border border-[#e2c6bc]/70 bg-[#f8f6f5] p-3">
                <dt className="text-xs text-[#733a22]/75">Precio de venta</dt>
                <dd className="mt-1 font-semibold text-[#222222]">{formatCOP(Number(displayedProduct.unit_price ?? 0))}</dd>
              </div>
            </dl>

            <footer className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeProductDetail}
                className="rounded-xl border border-[#e2c6bc] px-4 py-2 text-xs font-semibold text-[#733a22] hover:bg-[#e2c6bc]/20 cursor-pointer"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={() => {
                  const product = displayedProduct;
                  setProductToView(null);
                  if (initialProductId) onInitialProductHandled?.();
                  handleOpenEditProduct(product);
                }}
                className="rounded-xl bg-[#733a22] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5c2d19] cursor-pointer"
              >
                Editar producto
              </button>
            </footer>
          </section>
        </div>
      )}

      {/* Modal para agregar o editar producto */}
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

      {/* Modal de confirmación para eliminación lógica */}
      <ConfirmDeleteModal
        isOpen={Boolean(productToDelete)}
        title="Eliminar producto"
        description="El producto se marcará como eliminado y dejará de mostrarse en el inventario activo."
        itemLabel={
          productToDelete
            ? `${productToDelete.name ?? "Producto"}${productToDelete.variant_name
              ? ` (${productToDelete.variant_name})`
              : ""
            }`
            : ""
        }
        loading={deletingProduct}
        onConfirm={handleConfirmDeleteProduct}
        onCancel={() => {
          if (!deletingProduct) setProductToDelete(null);
        }}
      />
    </div>
  );
}
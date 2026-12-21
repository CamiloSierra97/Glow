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
  RotateCcw,
} from "lucide-react";
import {
  getProducts,
  updateProductStock,
  createProduct,
  updateProduct,
  deleteProduct,
  buildDuplicateProductDraft,
} from "../../../services/inventoryService";
import ConfirmDeleteModal from "../../../components/ConfirmDeleteModal";
import PaginationBar from "../../../components/ui/PaginationBar";
import { DEFAULT_PAGE_SIZE_OPTIONS, usePagination } from "@/components/ui/hooks/usePagination";
import InventoryProductDetailModal from "../components/InventoryProductDetailModal";
import InventoryProductFormModal from "../components/InventoryProductFormModal";
import GlowLoader from "../../../components/ui/GlowLoader";
import {
  buildInventoryBrandTabs,
  calculateInventoryKpis,
  calculateInventoryProductMetrics,
  calculateInventoryProductPreview,
  filterInventoryProducts,
  getBrandLabel,
} from "../../../features/inventory/inventoryHelpers";

const formatCOP = (value) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(Number(value)) ? Number(value) : 0);

const formatPct = (value) => `${(Number.isFinite(Number(value)) ? Number(value) : 0).toFixed(1)}%`;

const ISSUE_FILTER_LABELS = {
  missing_price: "Sin precio de venta",
  missing_cost: "Sin costo unitario",
  duplicate_name: "Nombre repetido",
  bad_margin: "Costo igual o mayor al precio",
};

const EMPTY_PRODUCT_FORM = {
  brand_name: "",
  name: "",
  variant_name: "",
  sku: "",
  stock_qty: 0,
  unit_cost: "",
  unit_price: "",
};

export default function InventoryPage({
  onAddProduct,
  onCreateProduct,
  initialIssueFilter = "ALL",
  onClearIssueFilter,
  initialProductId = null,
  initialProductSearch = "",
  onInitialProductHandled,
}) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [resultsVisible, setResultsVisible] = useState(false);
  const [actionError, setActionError] = useState("");
  const [search, setSearch] = useState(initialProductSearch);
  const [selectedBrand, setSelectedBrand] = useState("TODAS");
  const [stockFilter, setStockFilter] = useState("ALL");
  const [lowStockThreshold, setLowStockThreshold] = useState("5");
  const [sortBy, setSortBy] = useState("name_asc");

  // Eliminación lógica con confirmación
  const [productToDelete, setProductToDelete] = useState(null);
  const [deletingProduct, setDeletingProduct] = useState(false);

  // Modal de crear / editar / duplicar producto
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [isDuplicatingProduct, setIsDuplicatingProduct] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT_FORM);
  const [issueFilter, setIssueFilter] = useState(initialIssueFilter || "ALL");
  const [productToView, setProductToView] = useState(null);

  const loadInventory = async () => {
    setResultsVisible(false);
    setLoading(true);
    setActionError("");
    try {
      const data = await getProducts();
      setProducts(Array.isArray(data) ? data : []);
      setHasLoaded(true);
    } catch (error) {
      console.error("Error cargando inventario:", error);
      setActionError(
        error?.response?.data?.message || error?.message || "No se pudo cargar el inventario.",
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
        setHasLoaded(true);
        setActionError("");
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("Error cargando inventario:", err);
        setActionError(
          err?.response?.data?.message || err?.message || "No se pudo cargar el inventario.",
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

  useEffect(() => {
    if (loading) return undefined;

    const frame = requestAnimationFrame(() => setResultsVisible(true));
    return () => cancelAnimationFrame(frame);
  }, [loading]);

  const handleStockChange = async (product, delta) => {
    const currentQty = Number(product.stock_qty ?? 0);
    const nextQty = Math.max(0, currentQty + delta);
    if (nextQty === currentQty) return;

    setActionError("");
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, stock_qty: nextQty } : p)),
    );

    try {
      await updateProductStock(product.id, nextQty);
    } catch (error) {
      console.error("Error actualizando stock:", error);
      setActionError(
        error?.response?.data?.message || error?.message || "No se pudo actualizar el stock.",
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
        error?.response?.data?.message || error?.message || "No se pudo eliminar el producto.",
      );
    } finally {
      setDeletingProduct(false);
    }
  };

  const brandTabs = useMemo(() => buildInventoryBrandTabs(products), [products]);

  const filteredProducts = useMemo(
    () =>
      filterInventoryProducts(products, {
        search,
        selectedBrand,
        stockFilter,
        lowStockThreshold,
        issueFilter,
        sortBy,
      }),
    [products, selectedBrand, search, stockFilter, lowStockThreshold, issueFilter, sortBy],
  );

  const {
    safePage: safeInventoryPage,
    totalPages: totalInventoryPages,
    pageSize: inventoryPageSize,
    pageSizeOptions: inventoryPageSizeOptions,
    paginatedItems: paginatedProducts,
    setCurrentPage: setInventoryPage,
    changePageSize: handlePageSizeChange,
    resetPage: resetInventoryPage,
  } = usePagination(filteredProducts, 10);

  const kpis = useMemo(() => calculateInventoryKpis(filteredProducts), [filteredProducts]);
  const activeFilterCount = [
    search.trim(),
    selectedBrand !== "TODAS",
    stockFilter !== "ALL",
    issueFilter !== "ALL",
  ].filter(Boolean).length;
  const requestedProduct = initialProductId
    ? (products.find((item) => item.id === initialProductId) ?? null)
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

  const preview = useMemo(
    () =>
      calculateInventoryProductPreview({
        stock_qty: productForm.stock_qty,
        unit_cost: productForm.unit_cost,
        unit_price: productForm.unit_price,
      }),
    [productForm.stock_qty, productForm.unit_cost, productForm.unit_price],
  );

  const handleOpenAddProduct = () => {
    if (typeof onAddProduct === "function") {
      onAddProduct();
      return;
    }
    setActionError("");
    setEditingProduct(null);
    setIsDuplicatingProduct(false);
    setProductForm({
      ...EMPTY_PRODUCT_FORM,
      brand_name: selectedBrand !== "TODAS" ? selectedBrand : "",
    });
    setIsProductModalOpen(true);
  };

  const handleOpenEditProduct = (product) => {
    setActionError("");
    setEditingProduct(product);
    setIsDuplicatingProduct(false);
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

  const handleDuplicateProduct = (product) => {
    setActionError("");
    setEditingProduct(null);
    setIsDuplicatingProduct(true);
    setProductForm(buildDuplicateProductDraft(product));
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
      brand_name: (productForm.brand_name || "Sin marca").trim().replace(/\s+/g, " "),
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
          prev.map((p) => (p.id === editingProduct.id ? { ...p, ...updated } : p)),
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
      setIsDuplicatingProduct(false);
      setProductForm(EMPTY_PRODUCT_FORM);
    } catch (error) {
      console.error("Error guardando producto:", error);
      setActionError(
        error?.response?.data?.message || error?.message || "No se pudo guardar el producto.",
      );
    } finally {
      setSavingProduct(false);
    }
  };

  const productDetailProps = {
    displayedProduct,
    closeProductDetail,
    getBrandLabel,
    formatCOP,
    setProductToView,
    initialProductId,
    onInitialProductHandled,
    handleOpenEditProduct,
    handleDuplicateProduct,
  };
  const productFormProps = {
    isProductModalOpen,
    setIsProductModalOpen,
    editingProduct,
    setEditingProduct,
    isDuplicatingProduct,
    setIsDuplicatingProduct,
    handleSaveProduct,
    productForm,
    setProductForm,
    preview,
    formatCOP,
    formatPct,
    savingProduct,
  };

  return (
    <div className="space-y-6" data-component="inventory-page">
      {/* Barra de contexto y acción */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
              Filtro: {ISSUE_FILTER_LABELS[issueFilter] ?? issueFilter}
              <button
                type="button"
                onClick={() => {
                  setIssueFilter("ALL");
                  resetInventoryPage();
                  onClearIssueFilter?.();
                }}
                className="cursor-pointer underline"
              >
                Quitar
              </button>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleOpenAddProduct}
          className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#733a22] px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-[#5c2d19]"
        >
          <Plus className="h-4 w-4" />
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
            className="cursor-pointer font-semibold underline"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#733a22]">
            <span className="text-xs font-semibold uppercase tracking-wide">
              Inversión en Stock
            </span>
            <div className="rounded-lg bg-[#e2c6bc]/35 p-2 text-[#a86d43]">
              <DollarSign className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-[#222222]">
            {hasLoaded ? formatCOP(kpis.investment) : loading ? "Cargando..." : "—"}
          </p>
          <p className="mt-1 text-xs text-[#733a22]/80">
            {hasLoaded ? `${kpis.units} unidades físicas` : loading ? "Calculando stock..." : "—"}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#733a22]">
            <span className="text-xs font-semibold uppercase tracking-wide">Venta Potencial</span>
            <div className="rounded-lg bg-[#e2c6bc]/35 p-2 text-[#a86d43]">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-[#222222]">
            {hasLoaded ? formatCOP(kpis.potentialSale) : loading ? "Cargando..." : "—"}
          </p>
          <p className="mt-1 text-xs text-[#733a22]/80">
            {hasLoaded
              ? `${filteredProducts.length} de ${products.length} referencias`
              : loading
                ? "Calculando referencias..."
                : "—"}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#733a22]">
            <span className="text-xs font-semibold uppercase tracking-wide">
              Ganancia Bruta Est.
            </span>
            <div className="rounded-lg bg-[#e2c6bc]/35 p-2 text-[#a86d43]">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-[#733a22]">
            {hasLoaded ? formatCOP(kpis.profit) : loading ? "Cargando..." : "—"}
          </p>
          <p className="mt-1 text-xs text-[#733a22]/80">
            {hasLoaded ? `+${formatPct(kpis.costMarkupPct)} sobre costo` : "—"}
          </p>
        </div>

        <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#733a22]">
            <span className="text-xs font-semibold uppercase tracking-wide">Agotados</span>
            <div className="rounded-lg bg-rose-100 p-2 text-rose-700">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-rose-700">
            {hasLoaded ? kpis.outOfStock : loading ? "Cargando..." : "—"}
          </p>
          <p className="mt-1 text-xs text-[#733a22]/80">Referencias con 0 unidades</p>
        </div>
      </div>

      {/* Pestañas tipo "hojas" por marca */}
      <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 gap-x-4 gap-y-3 pb-1">
          {brandTabs.map((tab) => {
            const isActive = selectedBrand === tab.name;
            return (
              <button
                key={tab.name}
                type="button"
                onClick={() => {
                  setSelectedBrand(tab.name);
                  resetInventoryPage();
                }}
                className={`cursor-pointer whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${isActive
                  ? "bg-[#733a22] text-white shadow-2xs"
                  : "bg-[#e2c6bc]/25 text-[#733a22] hover:bg-[#d1a798]/80"
                  }`}
              >
                {tab.name === "TODAS" ? "Todas las marcas" : tab.name}{" "}
                <span
                  className={`ml-1 rounded-full px-1.5 py-0.5 text-[11px] ${isActive ? "bg-white/20 text-white" : "bg-white/80 text-[#733a22]"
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
      <div
        className="space-y-3 rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-4 shadow-xs"
        data-role="inventory-filters"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-56 flex-1">
            <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-[#733a22]/70" />
            <input
              type="search"
              data-field="product-search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                resetInventoryPage();
              }}
              placeholder="Buscar por producto, variante, SKU o marca..."
              aria-label="Buscar productos"
              className="w-full rounded-xl border border-[#e2c6bc] bg-white py-2 pl-10 pr-4 text-sm text-[#222222] placeholder-[#733a22]/60 focus:border-[#a86d43] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              data-filter="product-brand"
              aria-label="Filtrar por marca"
              value={selectedBrand}
              onChange={(e) => {
                setSelectedBrand(e.target.value);
                resetInventoryPage();
              }}
              className="min-w-40 rounded-xl border border-[#e2c6bc] bg-white px-3 py-2 text-sm text-[#222222] focus:border-[#a86d43] focus:outline-none"
            >
              {brandTabs.map((tab) => (
                <option key={tab.name} value={tab.name}>
                  {tab.name === "TODAS" ? "Todas las marcas" : tab.name}
                </option>
              ))}
            </select>

            <select
              data-filter="stock-status"
              aria-label="Filtrar por disponibilidad de stock"
              value={stockFilter}
              onChange={(e) => {
                setStockFilter(e.target.value);
                resetInventoryPage();
              }}
              className="min-w-40 rounded-xl border border-[#e2c6bc] bg-white px-3 py-2 text-sm text-[#222222] focus:border-[#a86d43] focus:outline-none"
            >
              <option value="ALL">Cualquier stock</option>
              <option value="in_stock">Con existencias</option>
              <option value="low_stock">Stock bajo (1–{Number(lowStockThreshold) || 1})</option>
              <option value="out_of_stock">Agotados</option>
            </select>

            <select
              data-filter="product-sort"
              aria-label="Ordenar productos"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                resetInventoryPage();
              }}
              className="min-w-44 rounded-xl border border-[#e2c6bc] bg-white px-3 py-2 text-sm text-[#222222] focus:border-[#a86d43] focus:outline-none"
            >
              <option value="name_asc">Nombre: A–Z</option>
              <option value="name_desc">Nombre: Z–A</option>
              <option value="stock_asc">Menor stock primero</option>
              <option value="stock_desc">Mayor stock primero</option>
              <option value="price_asc">Menor precio primero</option>
              <option value="price_desc">Mayor precio primero</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e2c6bc]/60 pt-3">
          <div className="flex flex-wrap items-center gap-3">
            {stockFilter === "low_stock" && (
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#733a22]">
                Stock bajo hasta
                <input
                  type="number"
                  min="1"
                  step="1"
                  aria-label="Cantidad máxima para considerar stock bajo"
                  value={lowStockThreshold}
                  onChange={(e) => {
                    setLowStockThreshold(e.target.value);
                    resetInventoryPage();
                  }}
                  className="w-20 rounded-lg border border-[#e2c6bc] px-2.5 py-1.5 text-sm text-[#222222] focus:border-[#a86d43] focus:outline-none"
                />
                unidades
              </label>
            )}
            <span className="text-xs text-[#733a22]/75" aria-live="polite">
              {loading
                ? "Cargando referencias..."
                : `${filteredProducts.length} de ${products.length} referencias`}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {activeFilterCount > 0 && (
              <span className="text-xs font-medium text-[#733a22]">
                {activeFilterCount} {activeFilterCount === 1 ? "filtro activo" : "filtros activos"}
              </span>
            )}
            {(activeFilterCount > 0 || sortBy !== "name_asc") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSelectedBrand("TODAS");
                  setStockFilter("ALL");
                  setLowStockThreshold("5");
                  setSortBy("name_asc");
                  setIssueFilter("ALL");
                  resetInventoryPage();
                  onClearIssueFilter?.();
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-[#733a22] transition hover:bg-[#e2c6bc]/30"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Limpiar filtros
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tabla */}
      <div className="overflow-hidden rounded-2xl border border-[#e2c6bc] bg-[#ffffff] shadow-xs">
        <div className="relative overflow-x-auto">
          <GlowLoader
            loading={loading}
            label="Cargando inventario..."
            size="sm"
            className="pointer-events-none absolute inset-x-0 bottom-0 top-12 z-10 min-h-0 justify-start bg-white/90 py-0"
          />
          <table
            className="w-full min-w-255 table-fixed border-collapse text-left"
            data-table="inventory"
          >
            <thead>
              <tr className="border-b border-[#e2c6bc] bg-[#e2c6bc]/25 text-xs uppercase text-[#733a22]">
                <th className="px-4 py-3.5">Marca</th>
                <th className="px-4 py-3.5">Producto</th>
                <th className="px-4 py-3.5">Variante / SKU</th>
                <th className="px-4 py-3.5 text-center">Stock</th>
                <th className="px-4 py-3.5 text-right">Costo Unit.</th>
                <th className="px-4 py-3.5 text-right">P. Venta</th>
                <th className="px-4 py-3.5 text-right">Ganancia Unit.</th>
                <th className="px-4 py-3.5 text-right">% Gan. Unit.</th>
                <th className="px-4 py-3.5 text-right">Total Inv.</th>
                <th className="px-4 py-3.5 text-right">Gan. Total Stock</th>
                <th className="px-4 py-3.5 text-right">% Gan. Total</th>
                <th className="w-24 px-3 py-3.5 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2c6bc]/40 text-sm">
              {loading && products.length === 0 ? (
                <tr>
                  <td colSpan="12" className="h-40" />
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr
                  className={`motion-safe:transition-[opacity,transform] motion-safe:duration-300 motion-safe:ease-out ${resultsVisible ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"
                    }`}
                >
                  <td colSpan="12" className="py-10 text-center text-[#733a22]/80">
                    No hay productos que coincidan con el filtro.
                  </td>
                </tr>
              ) : (
                paginatedProducts.map((p) => {
                  const {
                    quantity: qty,
                    cost,
                    price,
                    unitProfit,
                    totalInvestment: totalInv,
                    totalStockProfit,
                    unitMarkupPct,
                    totalMarkupPct,
                  } = calculateInventoryProductMetrics(p);

                  return (
                    <tr
                      key={p.id}
                      className={`transition hover:bg-[#d1c9c9]/60 motion-safe:transition-[opacity,transform] motion-safe:duration-300 motion-safe:ease-out ${resultsVisible ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"
                        }`}
                    >
                      <td className="px-4 py-3">
                        <span className="inline-block rounded-full bg-[#e2c6bc]/45 px-2.5 py-0.5 text-xs font-medium text-[#733a22]">
                          {getBrandLabel(p)}
                        </span>
                      </td>
                      <td className="wrap-break-word px-4 py-3 font-medium text-[#222222]">
                        <button
                          type="button"
                          onClick={() => setProductToView(p)}
                          aria-label={`Ver detalle de ${p.name ?? "producto"}`}
                          className="cursor-pointer text-left hover:text-[#733a22] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a86d43]"
                        >
                          {p.name ?? "—"}
                        </button>
                      </td>
                      <td className="wrap-break-word px-4 py-3 text-xs text-[#733a22]/80">
                        <div>{p.variant_name ?? "—"}</div>
                        {p.sku && <div className="text-[11px] text-[#733a22]/60">SKU: {p.sku}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleStockChange(p, -1)}
                            disabled={qty <= 0}
                            className="cursor-pointer rounded-lg border border-[#e2c6bc] bg-white p-1 text-[#733a22] hover:bg-[#e2c6bc]/30 disabled:opacity-40"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span
                            className={`min-w-[2.2rem] rounded-md px-2 py-0.5 text-center text-xs font-semibold ${qty === 0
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
                            className="cursor-pointer rounded-lg border border-[#e2c6bc] bg-white p-1 text-[#733a22] hover:bg-[#e2c6bc]/30"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right text-[#222222]/80">{formatCOP(cost)}</td>
                      <td className="px-4 py-3 text-right font-semibold text-[#222222]">
                        {formatCOP(price)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-medium ${unitProfit < 0 ? "text-rose-700" : "text-[#733a22]"
                          }`}
                      >
                        {formatCOP(unitProfit)}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-[#222222]">
                        {formatPct(unitMarkupPct)}
                      </td>
                      <td className="px-4 py-3 text-right text-[#222222]">{formatCOP(totalInv)}</td>
                      <td
                        className={`px-4 py-3 text-right font-semibold ${totalStockProfit < 0 ? "text-rose-700" : "text-emerald-700"
                          }`}
                      >
                        {formatCOP(totalStockProfit)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-semibold ${totalMarkupPct < 0 ? "text-rose-700" : "text-emerald-700"
                          }`}
                      >
                        {formatPct(totalMarkupPct)}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <div className="inline-flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditProduct(p)}
                            title="Editar producto"
                            aria-label={`Editar ${p.name ?? "producto"}`}
                            className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-[#e2c6bc] p-1.5 text-[#733a22] transition hover:bg-[#e2c6bc]/35"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setProductToDelete(p)}
                            title="Eliminar producto"
                            aria-label={`Eliminar ${p.name ?? "producto"}`}
                            className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-rose-200 p-1.5 text-rose-700 transition hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" />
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

        {!loading && filteredProducts.length > 0 && (
          <PaginationBar
            currentPage={safeInventoryPage}
            totalPages={totalInventoryPages}
            totalItems={filteredProducts.length}
            pageSize={inventoryPageSize}
            pageSizeOptions={inventoryPageSizeOptions ?? DEFAULT_PAGE_SIZE_OPTIONS}
            onPageChange={setInventoryPage}
            onPageSizeChange={handlePageSizeChange}
            itemLabel="productos"
          />
        )}
      </div>

      <InventoryProductDetailModal detail={productDetailProps} />

      {/* Modal para agregar, editar o duplicar producto */}
      <InventoryProductFormModal form={productFormProps} />

      {/* Modal de confirmación para eliminación lógica */}
      <ConfirmDeleteModal
        isOpen={Boolean(productToDelete)}
        title="Eliminar producto"
        description="El producto se marcará como eliminado y dejará de mostrarse en el inventario activo."
        itemLabel={
          productToDelete
            ? `${productToDelete.name ?? "Producto"}${productToDelete.variant_name ? ` (${productToDelete.variant_name})` : ""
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
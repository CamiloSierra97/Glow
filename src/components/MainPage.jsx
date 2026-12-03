import { useEffect, useMemo, useState } from "react";
import {
  Search,
  AlertTriangle,
  DollarSign,
  TrendingUp,
  Plus,
  Minus,
  Layers,
} from "lucide-react";
import { getProducts, updateProductStock } from "../services/inventoryService";

const formatCOP = (value) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(Number(value)) ? Number(value) : 0);

const getBrandLabel = (product) =>
  product?.brands?.name ?? product?.brand_name ?? product?.brand ?? "Sin marca";

export default function MainPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedBrand, setSelectedBrand] = useState("TODAS");
  const [onlyOutOfStock, setOnlyOutOfStock] = useState(false);

  useEffect(() => {
    loadInventory();
  }, []);

  const loadInventory = async () => {
    setLoading(true);
    try {
      const data = await getProducts();
      setProducts(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Error cargando inventario:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleStockChange = async (product, delta) => {
    const currentQty = Number(product.stock_qty ?? 0);
    const nextQty = Math.max(0, currentQty + delta);
    if (nextQty === currentQty) return;

    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, stock_qty: nextQty } : p))
    );

    try {
      await updateProductStock(product.id, nextQty);
    } catch (error) {
      console.error("Error actualizando stock:", error);
      loadInventory();
    }
  };

  const brands = useMemo(() => {
    const unique = Array.from(
      new Set(products.map((p) => getBrandLabel(p)).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b, "es"));
    return ["TODAS", ...unique];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();

    return products.filter((p) => {
      const brandLabel = getBrandLabel(p);
      const name = (p.name ?? "").toLowerCase();
      const variant = (p.variant_name ?? "").toLowerCase();
      const sku = (p.sku ?? "").toLowerCase();

      const matchesBrand = selectedBrand === "TODAS" || brandLabel === selectedBrand;
      const matchesSearch =
        !q ||
        name.includes(q) ||
        variant.includes(q) ||
        sku.includes(q) ||
        brandLabel.toLowerCase().includes(q);
      const matchesStock = !onlyOutOfStock || Number(p.stock_qty ?? 0) === 0;

      return matchesBrand && matchesSearch && matchesStock;
    });
  }, [products, selectedBrand, search, onlyOutOfStock]);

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

  return (
    <div className="space-y-6">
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
          <p className="text-xs text-[#733a22]/80 mt-1">{kpis.units} unidades físicas</p>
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
            Margen:{" "}
            {kpis.potentialSale > 0
              ? `${((kpis.profit / kpis.potentialSale) * 100).toFixed(1)}%`
              : "0%"}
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
          <p className="text-2xl font-bold text-rose-700 mt-3">{kpis.outOfStock}</p>
          <p className="text-xs text-[#733a22]/80 mt-1">Referencias con 0 unidades</p>
        </div>
      </div>

      {/* Filtros */}
      <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-4 shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#733a22]/70 absolute left-3.5 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar producto, variante, SKU o marca..."
            className="w-full border border-[#e2c6bc] rounded-xl pl-10 pr-4 py-2 text-sm text-[#222222] placeholder-[#733a22]/60 focus:outline-none focus:border-[#a86d43] bg-white"
          />
        </div>

        <div className="flex flex-wrap gap-3 items-center">
          <select
            value={selectedBrand}
            onChange={(e) => setSelectedBrand(e.target.value)}
            className="bg-white border border-[#e2c6bc] rounded-xl px-3 py-2 text-sm text-[#222222] focus:outline-none focus:border-[#a86d43]"
          >
            {brands.map((brand) => (
              <option key={brand} value={brand}>
                {brand === "TODAS" ? "Todas las marcas" : brand}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-2 text-sm text-[#733a22] font-medium cursor-pointer select-none px-2">
            <input
              type="checkbox"
              checked={onlyOutOfStock}
              onChange={(e) => setOnlyOutOfStock(e.target.checked)}
              className="rounded border-[#e2c6bc] accent-[#a86d43]"
            />
            Solo agotados
          </label>
        </div>
      </div>

      {/* Tabla */}
      <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e2c6bc] text-xs uppercase text-[#733a22] bg-[#e2c6bc]/25">
                <th className="py-3.5 px-4">Marca</th>
                <th className="py-3.5 px-4">Producto</th>
                <th className="py-3.5 px-4">Variante</th>
                <th className="py-3.5 px-4 text-center">Stock</th>
                <th className="py-3.5 px-4 text-right">Costo Unit.</th>
                <th className="py-3.5 px-4 text-right">P. Venta</th>
                <th className="py-3.5 px-4 text-right">Ganancia Unit.</th>
                <th className="py-3.5 px-4 text-right">Total Inv.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2c6bc]/40 text-sm">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-10 text-center text-[#733a22]/80">
                    Cargando inventario...
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-10 text-center text-[#733a22]/80">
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

                  return (
                    <tr key={p.id} className="hover:bg-[#f2f2f2]/70 transition">
                      <td className="py-3 px-4">
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#e2c6bc]/45 text-[#733a22]">
                          {getBrandLabel(p)}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-medium text-[#222222]">
                        {p.name ?? "—"}
                      </td>
                      <td className="py-3 px-4 text-[#733a22]/80">
                        {p.variant_name ?? "—"}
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
                            className={`min-w-[2.2rem] text-center font-semibold px-2 py-0.5 rounded-md text-xs ${
                              qty === 0
                                ? "bg-rose-100 text-rose-700"
                                : qty <= 1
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
                      <td className="py-3 px-4 text-right font-medium text-[#733a22]">
                        {formatCOP(unitProfit)}
                      </td>
                      <td className="py-3 px-4 text-right text-[#222222]">
                        {formatCOP(totalInv)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
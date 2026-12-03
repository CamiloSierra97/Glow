import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabaseClient'; // Ajusta la ruta a tu cliente de Supabase

const formatCOP = (value) => {
  const num = Number(value ?? 0);
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(num) ? num : 0);
};

const emptyToNull = (val) => {
  if (typeof val !== 'string') return val ?? null;
  const trimmed = val.trim();
  return trimmed === '' ? null : trimmed;
};

const INITIAL_FORM = {
  id: null,
  brand_id: '',
  name: '',
  variant_name: '',
  sku: '',
  stock_qty: 0,
  unit_cost: 0,
  unit_price: 0,
  active: true,
};

export default function InventoryView({ onBack }) {
  const [products, setProducts] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);

  // Filtros
  const [search, setSearch] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('ALL');
  const [onlyOutOfStock, setOnlyOutOfStock] = useState(false);

  // Modal crear / editar
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);

  const loadInventoryData = async () => {
    setLoading(true);
    setErrorMsg(null);

    try {
      const [{ data: brandsData, error: brandsError }, { data: productsData, error: productsError }] =
        await Promise.all([
          supabase.from('brands').select('id, name, active').order('name', { ascending: true }),
          supabase
            .from('products')
            .select(`
              id,
              brand_id,
              name,
              variant_name,
              sku,
              stock_qty,
              unit_cost,
              unit_price,
              active,
              created_at,
              brands (
                name,
                active
              )
            `)
            .order('name', { ascending: true }),
        ]);

      if (brandsError) throw brandsError;
      if (productsError) throw productsError;

      setBrands(brandsData ?? []);
      setProducts(productsData ?? []);
    } catch (err) {
      setErrorMsg(err.message || 'Error al cargar el inventario.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInventoryData();
  }, []);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();

    return products.filter((item) => {
      const brandName = item.brands?.name ?? '';
      const variant = item.variant_name ?? '';
      const sku = item.sku ?? '';
      const name = item.name ?? '';

      if (selectedBrand !== 'ALL' && item.brand_id !== selectedBrand) {
        return false;
      }

      if (onlyOutOfStock && Number(item.stock_qty ?? 0) > 0) {
        return false;
      }

      if (!q) return true;

      return (
        name.toLowerCase().includes(q) ||
        variant.toLowerCase().includes(q) ||
        brandName.toLowerCase().includes(q) ||
        sku.toLowerCase().includes(q)
      );
    });
  }, [products, search, selectedBrand, onlyOutOfStock]);

  const summary = useMemo(() => {
    const totalRefs = products.length;
    const totalUnits = products.reduce((acc, p) => acc + Number(p.stock_qty ?? 0), 0);
    const outOfStockCount = products.filter((p) => Number(p.stock_qty ?? 0) === 0).length;
    const stockValueCost = products.reduce(
      (acc, p) => acc + Number(p.stock_qty ?? 0) * Number(p.unit_cost ?? 0),
      0
    );
    return { totalRefs, totalUnits, outOfStockCount, stockValueCost };
  }, [products]);

  const openCreateModal = () => {
    setForm({
      ...INITIAL_FORM,
      brand_id: brands[0]?.id ?? '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (product) => {
    setForm({
      id: product.id,
      brand_id: product.brand_id,
      name: product.name ?? '',
      variant_name: product.variant_name ?? '',
      sku: product.sku ?? '',
      stock_qty: Number(product.stock_qty ?? 0),
      unit_cost: Number(product.unit_cost ?? 0),
      unit_price: Number(product.unit_price ?? 0),
      active: Boolean(product.active),
    });
    setIsModalOpen(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);

    const payload = {
      brand_id: form.brand_id,
      name: form.name.trim(),
      variant_name: emptyToNull(form.variant_name),
      sku: emptyToNull(form.sku),
      stock_qty: Math.max(0, Math.trunc(Number(form.stock_qty) || 0)),
      unit_cost: Math.max(0, Number(form.unit_cost) || 0),
      unit_price: Math.max(0, Number(form.unit_price) || 0),
      active: Boolean(form.active),
    };

    try {
      if (!payload.brand_id || !payload.name) {
        throw new Error('Selecciona una marca y escribe el nombre del producto.');
      }

      if (form.id) {
        const { error } = await supabase.from('products').update(payload).eq('id', form.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('products').insert(payload);
        if (error) throw error;
      }

      setIsModalOpen(false);
      await loadInventoryData();
    } catch (err) {
      setErrorMsg(err.message || 'No se pudo guardar el producto.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStockDelta = async (product, delta) => {
    const nextQty = Math.max(0, Number(product.stock_qty ?? 0) + delta);
    if (nextQty === Number(product.stock_qty ?? 0)) return;

    setErrorMsg(null);
    const { error } = await supabase
      .from('products')
      .update({ stock_qty: nextQty })
      .eq('id', product.id);

    if (error) {
      setErrorMsg(error.message || 'Error al actualizar stock.');
      return;
    }

    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, stock_qty: nextQty } : p))
    );
  };

  return (
    <section className="space-y-5 bg-[#f2f2f2] p-4 md:p-6 rounded-2xl text-[#1f1916]">
      {/* Encabezado */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-[#e2c6bc]/60">
        <div>
          <h2 className="text-xl font-bold text-[#733a22]">Inventario</h2>
          <p className="text-sm text-neutral-600">
            Referencias, variantes, existencias y precios unitarios
          </p>
        </div>

        <div className="flex items-center gap-2">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="px-3.5 py-2 rounded-lg text-sm font-medium border border-[#e2c6bc] bg-white hover:bg-[#f2f2f2] transition"
            >
              Volver al Bento
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#733a22] text-white hover:bg-[#a86d43] transition"
          >
            + Nuevo producto
          </button>
        </div>
      </div>

      {/* Mini métricas */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-xl border border-[#e2c6bc]/60">
          <p className="text-xs uppercase tracking-wide text-neutral-500">Referencias</p>
          <p className="text-2xl font-bold text-[#733a22] mt-1">{summary.totalRefs}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-[#e2c6bc]/60">
          <p className="text-xs uppercase tracking-wide text-neutral-500">Unidades en stock</p>
          <p className="text-2xl font-bold text-[#1f1916] mt-1">{summary.totalUnits}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-[#e2c6bc]/60">
          <p className="text-xs uppercase tracking-wide text-neutral-500">Sin stock (0)</p>
          <p className="text-2xl font-bold text-red-700 mt-1">{summary.outOfStockCount}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-[#e2c6bc]/60">
          <p className="text-xs uppercase tracking-wide text-neutral-500">Valor inventario (coste)</p>
          <p className="text-xl font-bold text-[#a86d43] mt-1">
            {formatCOP(summary.stockValueCost)}
          </p>
        </div>
      </div>

      {/* Barra de búsqueda y filtros */}
      <div className="flex flex-col md:flex-row gap-3 bg-white p-4 rounded-xl border border-[#e2c6bc]/60">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nombre, variante, marca o SKU..."
          className="flex-1 px-3.5 py-2 rounded-lg border border-neutral-300 text-sm focus:outline-none focus:border-[#a86d43]"
        />

        <select
          value={selectedBrand}
          onChange={(e) => setSelectedBrand(e.target.value)}
          className="px-3.5 py-2 rounded-lg border border-neutral-300 text-sm bg-white focus:outline-none focus:border-[#a86d43]"
        >
          <option value="ALL">Todas las marcas</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-neutral-300 text-sm cursor-pointer select-none">
          <input
            type="checkbox"
            checked={onlyOutOfStock}
            onChange={(e) => setOnlyOutOfStock(e.target.checked)}
            className="accent-[#733a22]"
          />
          Solo sin stock
        </label>
      </div>

      {/* Mensajes de error */}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {/* Tabla de productos */}
      <div className="bg-white rounded-xl border border-[#e2c6bc]/60 overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm text-neutral-500">Cargando inventario...</div>
        ) : filteredProducts.length === 0 ? (
          <div className="p-8 text-center text-sm text-neutral-500">
            No hay productos que coincidan con el filtro.
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#e2c6bc] bg-[#e2c6bc]/25 text-[#733a22]">
                <th className="py-3 px-4 font-semibold">Marca</th>
                <th className="py-3 px-4 font-semibold">Producto</th>
                <th className="py-3 px-4 font-semibold">Variante</th>
                <th className="py-3 px-4 font-semibold">Stock</th>
                <th className="py-3 px-4 font-semibold">Coste</th>
                <th className="py-3 px-4 font-semibold">Precio</th>
                <th className="py-3 px-4 font-semibold text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filteredProducts.map((item) => {
                const qty = Number(item.stock_qty ?? 0);
                const isZero = qty === 0;

                return (
                  <tr key={item.id} className="hover:bg-[#f2f2f2]/60 transition">
                    <td className="py-3 px-4 font-medium text-[#733a22]">
                      {item.brands?.name ?? 'Sin marca'}
                    </td>
                    <td className="py-3 px-4 font-medium">{item.name ?? '—'}</td>
                    <td className="py-3 px-4 text-neutral-600">{item.variant_name ?? '—'}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          isZero
                            ? 'bg-red-100 text-red-700'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {qty} und.
                      </span>
                    </td>
                    <td className="py-3 px-4 text-neutral-700">{formatCOP(item.unit_cost)}</td>
                    <td className="py-3 px-4 font-semibold text-[#1f1916]">
                      {formatCOP(item.unit_price)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleQuickStockDelta(item, -1)}
                          disabled={qty <= 0}
                          title="Restar 1"
                          className="w-7 h-7 rounded-md border border-neutral-300 hover:bg-neutral-100 disabled:opacity-40 font-bold"
                        >
                          -
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickStockDelta(item, 1)}
                          title="Sumar 1"
                          className="w-7 h-7 rounded-md border border-neutral-300 hover:bg-neutral-100 font-bold"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="ml-2 px-2.5 py-1 rounded-md text-xs font-medium bg-[#e2c6bc]/50 hover:bg-[#e2c6bc] text-[#733a22] transition"
                        >
                          Editar
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal Crear / Editar */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleSaveProduct}
            className="w-full max-w-lg bg-white rounded-2xl p-6 space-y-4 shadow-xl border border-[#e2c6bc]"
          >
            <h3 className="text-lg font-bold text-[#733a22]">
              {form.id ? 'Editar producto' : 'Nuevo producto'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Marca *</label>
                <select
                  required
                  value={form.brand_id}
                  onChange={(e) => setForm({ ...form, brand_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm bg-white"
                >
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Nombre *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Variante (opcional)</label>
                <input
                  type="text"
                  value={form.variant_name}
                  onChange={(e) => setForm({ ...form, variant_name: e.target.value })}
                  placeholder="Ej. Tono 02, 100 ml..."
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">SKU (opcional)</label>
                <input
                  type="text"
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Stock</label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={form.stock_qty}
                  onChange={(e) => setForm({ ...form, stock_qty: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Coste unitario</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={form.unit_cost}
                  onChange={(e) => setForm({ ...form, unit_cost: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Precio unitario</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={form.unit_price}
                  onChange={(e) => setForm({ ...form, unit_price: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 text-sm"
                />
              </div>

              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(e) => setForm({ ...form, active: e.target.checked })}
                    className="accent-[#733a22]"
                  />
                  Producto activo
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 rounded-lg text-sm border border-neutral-300 hover:bg-neutral-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#733a22] text-white hover:bg-[#a86d43] disabled:opacity-50"
              >
                {saving ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
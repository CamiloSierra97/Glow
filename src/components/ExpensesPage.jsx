import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Receipt,
    DollarSign,
    Calendar,
    Tag,
    Plus,
    Search,
    Pencil,
    Trash2,
    X,
} from "lucide-react";
import {
    getExpenses,
    createExpense,
    updateExpense,
    deleteExpense,
} from "../services/expensesService";

const DEFAULT_CATEGORIES = [
    "Operativo",
    "Logística",
    "Empaque",
    "Suscripciones / IT",
];

const formatCOP = (value) =>
    new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0,
    }).format(Number.isFinite(Number(value)) ? Number(value) : 0);

const getTodayISO = () => new Date().toISOString().slice(0, 10);

export default function ExpensesPage() {
    const [expenses, setExpenses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [search, setSearch] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("TODAS");
    const [selectedMonth, setSelectedMonth] = useState("TODOS");
    const [onlyUnspecifiedDate, setOnlyUnspecifiedDate] = useState(false);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingExpense, setEditingExpense] = useState(null);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({
        expense_date: getTodayISO(),
        category: DEFAULT_CATEGORIES[0],
        reason: "",
        description: "",
        amount: "",
    });

    const loadExpenses = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const data = await getExpenses();
            setExpenses(data);
        } catch (err) {
            console.error("Error cargando gastos:", err);
            setError(
                err?.response?.data?.message ||
                "No se pudieron cargar los gastos desde Supabase."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadExpenses();
    }, [loadExpenses]);

    const categories = useMemo(() => {
        const set = new Set(DEFAULT_CATEGORIES);
        for (const item of expenses) {
            if (item.category) set.add(item.category);
        }
        return Array.from(set);
    }, [expenses]);

    const availableMonths = useMemo(() => {
        const months = new Set();
        for (const item of expenses) {
            const m = String(item.expense_date || "").slice(0, 7);
            if (/^\d{4}-\d{2}$/.test(m)) months.add(m);
        }
        return Array.from(months).sort((a, b) => b.localeCompare(a));
    }, [expenses]);

    const categoryTabs = useMemo(() => {
        const base =
            selectedMonth === "TODOS"
                ? expenses
                : expenses.filter((e) =>
                    String(e.expense_date || "").startsWith(selectedMonth)
                );

        const counts = new Map();
        for (const item of base) {
            const cat = item.category || "Sin categoría";
            counts.set(cat, (counts.get(cat) ?? 0) + 1);
        }

        return [
            { name: "TODAS", count: base.length },
            ...categories.map((cat) => ({
                name: cat,
                count: counts.get(cat) ?? 0,
            })),
        ];
    }, [expenses, categories, selectedMonth]);

    const filteredExpenses = useMemo(() => {
        const q = search.trim().toLowerCase();

        return expenses.filter((item) => {
            const cat = item.category || "Sin categoría";
            const reason = (item.reason || "").toLowerCase();
            const desc = (item.description || "").toLowerCase();
            const dateStr = String(item.expense_date || "");

            const matchesCategory =
                selectedCategory === "TODAS" || cat === selectedCategory;
            const matchesMonth =
                selectedMonth === "TODOS" || dateStr.startsWith(selectedMonth);
            const matchesUnspecified =
                !onlyUnspecifiedDate || desc.includes("sin especificar");
            const matchesSearch =
                !q ||
                reason.includes(q) ||
                desc.includes(q) ||
                cat.toLowerCase().includes(q);

            return (
                matchesCategory &&
                matchesMonth &&
                matchesUnspecified &&
                matchesSearch
            );
        });
    }, [expenses, search, selectedCategory, selectedMonth, onlyUnspecifiedDate]);

    const stats = useMemo(() => {
        const now = new Date();
        const currentMonthKey = `${now.getFullYear()}-${String(
            now.getMonth() + 1
        ).padStart(2, "0")}`;

        let totalFiltered = 0;
        let totalCurrentMonth = 0;
        const byCategory = new Map();

        for (const item of filteredExpenses) {
            const amount = Number(item.amount ?? 0);
            totalFiltered += amount;

            const cat = item.category || "Sin categoría";
            byCategory.set(cat, (byCategory.get(cat) ?? 0) + amount);
        }

        for (const item of expenses) {
            if (String(item.expense_date || "").startsWith(currentMonthKey)) {
                totalCurrentMonth += Number(item.amount ?? 0);
            }
        }

        let topCategory = "—";
        let topAmount = 0;
        for (const [cat, val] of byCategory.entries()) {
            if (val > topAmount) {
                topAmount = val;
                topCategory = cat;
            }
        }

        return {
            totalFiltered,
            totalCurrentMonth,
            topCategory,
            topAmount,
            count: filteredExpenses.length,
        };
    }, [filteredExpenses, expenses]);

    const handleOpenCreateModal = () => {
        setEditingExpense(null);
        setForm({
            expense_date: getTodayISO(),
            category:
                selectedCategory !== "TODAS" ? selectedCategory : DEFAULT_CATEGORIES[0],
            reason: "",
            description: "",
            amount: "",
        });
        setIsModalOpen(true);
    };

    const handleOpenEditModal = (item) => {
        setEditingExpense(item);
        setForm({
            expense_date: item.expense_date || getTodayISO(),
            category: item.category || DEFAULT_CATEGORIES[0],
            reason: item.reason || "",
            description: item.description || "",
            amount: String(item.amount ?? ""),
        });
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setEditingExpense(null);
    };

    const handleSubmitExpense = async (e) => {
        e.preventDefault();
        if (!form.reason.trim() || Number(form.amount) <= 0) return;

        const cleanReason = form.reason.trim();
        const cleanDescription = form.description.trim() || cleanReason;
        const payload = {
            expense_date: form.expense_date || getTodayISO(),
            category: form.category,
            reason: cleanReason,
            description: cleanDescription,
            amount: Number(form.amount),
        };

        try {
            setSaving(true);
            setError("");

            if (editingExpense) {
                const updated = await updateExpense(editingExpense.id, payload);
                if (updated) {
                    setExpenses((prev) =>
                        prev.map((item) => (item.id === editingExpense.id ? updated : item))
                    );
                } else {
                    await loadExpenses();
                }
            } else {
                const created = await createExpense(payload);
                if (created) {
                    setExpenses((prev) => [created, ...prev]);
                } else {
                    await loadExpenses();
                }
            }

            handleCloseModal();
        } catch (err) {
            console.error("Error guardando gasto:", err);
            setError(
                err?.response?.data?.message ||
                (editingExpense
                    ? "No se pudo actualizar el gasto."
                    : "No se pudo registrar el gasto.")
            );
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id) => {
        try {
            setError("");
            await deleteExpense(id);
            setExpenses((prev) => prev.filter((item) => item.id !== id));
        } catch (err) {
            console.error("Error eliminando gasto:", err);
            setError(
                err?.response?.data?.message || "No se pudo eliminar el gasto."
            );
        }
    };

    return (
        <div className="space-y-6">
            {/* Barra de contexto y acción */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm text-[#733a22]/85">
                        Control de egresos operativos, logística, empaque y suscripciones IT.
                    </p>
                    {selectedCategory !== "TODAS" && (
                        <span className="rounded-full bg-[#e2c6bc]/45 px-2.5 py-0.5 text-xs font-semibold text-[#733a22]">
                            {selectedCategory}
                        </span>
                    )}
                </div>

                <button
                    type="button"
                    onClick={handleOpenCreateModal}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#733a22] hover:bg-[#5c2d19] text-white text-sm font-medium transition shadow-xs cursor-pointer shrink-0"
                >
                    <Plus className="w-4 h-4" />
                    Registrar gasto
                </button>
            </div>

            {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
                    {error}
                </div>
            )}

            {/* KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-5 shadow-xs">
                    <div className="flex items-center justify-between text-[#733a22]">
                        <span className="text-xs font-semibold uppercase tracking-wide">
                            Total Filtrado
                        </span>
                        <div className="p-2 rounded-lg bg-[#e2c6bc]/35 text-[#a86d43]">
                            <DollarSign className="w-4 h-4" />
                        </div>
                    </div>
                    <p className="text-2xl font-bold text-[#222222] mt-3">
                        {formatCOP(stats.totalFiltered)}
                    </p>
                    <p className="text-xs text-[#733a22]/80 mt-1">
                        {stats.count} registros mostrados
                    </p>
                </div>

                <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-5 shadow-xs">
                    <div className="flex items-center justify-between text-[#733a22]">
                        <span className="text-xs font-semibold uppercase tracking-wide">
                            Mes Actual
                        </span>
                        <div className="p-2 rounded-lg bg-[#e2c6bc]/35 text-[#a86d43]">
                            <Calendar className="w-4 h-4" />
                        </div>
                    </div>
                    <p className="text-2xl font-bold text-[#733a22] mt-3">
                        {formatCOP(stats.totalCurrentMonth)}
                    </p>
                    <p className="text-xs text-[#733a22]/80 mt-1">
                        Acumulado mes en curso
                    </p>
                </div>

                <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-5 shadow-xs">
                    <div className="flex items-center justify-between text-[#733a22]">
                        <span className="text-xs font-semibold uppercase tracking-wide">
                            Mayor Rubro
                        </span>
                        <div className="p-2 rounded-lg bg-[#e2c6bc]/35 text-[#a86d43]">
                            <Tag className="w-4 h-4" />
                        </div>
                    </div>
                    <p className="text-lg font-bold text-[#222222] mt-3 truncate">
                        {stats.topCategory}
                    </p>
                    <p className="text-xs text-[#733a22]/80 mt-1">
                        {stats.topAmount > 0 ? formatCOP(stats.topAmount) : "Sin datos"}
                    </p>
                </div>

                <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-5 shadow-xs">
                    <div className="flex items-center justify-between text-[#733a22]">
                        <span className="text-xs font-semibold uppercase tracking-wide">
                            Movimientos
                        </span>
                        <div className="p-2 rounded-lg bg-[#e2c6bc]/35 text-[#a86d43]">
                            <Receipt className="w-4 h-4" />
                        </div>
                    </div>
                    <p className="text-2xl font-bold text-[#222222] mt-3">{stats.count}</p>
                    <p className="text-xs text-[#733a22]/80 mt-1">
                        De {expenses.length} totales
                    </p>
                </div>
            </div>

            {/* Pestañas por categoría */}
            <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-3 shadow-xs">
                <div className="flex flex-wrap items-center gap-2">
                    {categoryTabs.map((tab) => {
                        const isActive = selectedCategory === tab.name;
                        return (
                            <button
                                key={tab.name}
                                type="button"
                                onClick={() => setSelectedCategory(tab.name)}
                                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${isActive
                                        ? "bg-[#733a22] text-white shadow-2xs"
                                        : "bg-[#e2c6bc]/25 text-[#733a22] hover:bg-[#d1a798]/80"
                                    }`}
                            >
                                {tab.name === "TODAS" ? "Todas las categorías" : tab.name}{" "}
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

            {/* Filtros de búsqueda, mes y fechas por revisar */}
            <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-4 shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
                <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#733a22]/70 absolute left-3.5 top-2.5" />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Buscar por motivo, descripción o categoría..."
                        className="w-full border border-[#e2c6bc] rounded-xl pl-10 pr-4 py-2 text-sm text-[#222222] placeholder-[#733a22]/60 focus:outline-none focus:border-[#a86d43] bg-white"
                    />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <select
                        value={selectedMonth}
                        onChange={(e) => setSelectedMonth(e.target.value)}
                        className="bg-white border border-[#e2c6bc] rounded-xl px-3 py-2 text-sm text-[#222222] focus:outline-none focus:border-[#a86d43]"
                    >
                        <option value="TODOS">Todos los meses</option>
                        {availableMonths.map((month) => (
                            <option key={month} value={month}>
                                {month}
                            </option>
                        ))}
                    </select>

                    <label className="flex items-center gap-2 text-xs text-[#733a22] font-medium cursor-pointer select-none px-1">
                        <input
                            type="checkbox"
                            checked={onlyUnspecifiedDate}
                            onChange={(e) => setOnlyUnspecifiedDate(e.target.checked)}
                            className="rounded border-[#e2c6bc] accent-[#a86d43]"
                        />
                        Fecha sin especificar
                    </label>
                </div>
            </div>

            {/* Tabla */}
            <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-[#e2c6bc] text-xs uppercase text-[#733a22] bg-[#e2c6bc]/25">
                                <th className="py-3.5 px-4">Fecha</th>
                                <th className="py-3.5 px-4">Categoría</th>
                                <th className="py-3.5 px-4">Motivo</th>
                                <th className="py-3.5 px-4">Descripción</th>
                                <th className="py-3.5 px-4 text-right">Monto</th>
                                <th className="py-3.5 px-4 text-center">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#e2c6bc]/40 text-sm">
                            {loading ? (
                                <tr>
                                    <td colSpan="6" className="py-10 text-center text-[#733a22]/80">
                                        Cargando gastos...
                                    </td>
                                </tr>
                            ) : filteredExpenses.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="py-10 text-center text-[#733a22]/80">
                                        No hay gastos registrados con este filtro.
                                    </td>
                                </tr>
                            ) : (
                                filteredExpenses.map((item) => (
                                    <tr key={item.id} className="hover:bg-[#d1c9c9]/40 transition">
                                        <td className="py-3 px-4 text-xs text-[#733a22] whitespace-nowrap">
                                            {item.expense_date || "—"}
                                        </td>
                                        <td className="py-3 px-4 whitespace-nowrap">
                                            <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#e2c6bc]/45 text-[#733a22]">
                                                {item.category || "Sin categoría"}
                                            </span>
                                        </td>
                                        <td className="py-3 px-4 font-semibold text-[#222222] whitespace-nowrap">
                                            {item.reason || "—"}
                                        </td>
                                        <td className="py-3 px-4 text-xs text-[#222222]/85">
                                            {item.description || "—"}
                                        </td>
                                        <td className="py-3 px-4 text-right font-semibold text-[#222222] whitespace-nowrap">
                                            {formatCOP(item.amount)}
                                        </td>
                                        <td className="py-3 px-4">
                                            <div className="flex items-center justify-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenEditModal(item)}
                                                    title="Editar gasto"
                                                    className="p-1.5 rounded-lg border border-[#e2c6bc] text-[#733a22] hover:bg-[#e2c6bc]/35 transition cursor-pointer"
                                                >
                                                    <Pencil className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(item.id)}
                                                    title="Eliminar gasto"
                                                    className="p-1.5 rounded-lg border border-[#e2c6bc] text-[#733a22] hover:bg-rose-50 hover:text-rose-700 transition cursor-pointer"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal crear / editar gasto */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
                    <div className="w-full max-w-md rounded-2xl border border-[#e2c6bc] bg-white p-6 shadow-xl space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-bold text-[#222222]">
                                {editingExpense ? "Editar gasto" : "Registrar gasto"}
                            </h3>
                            <button
                                type="button"
                                onClick={handleCloseModal}
                                className="p-1 rounded-lg text-[#733a22] hover:bg-[#e2c6bc]/30 cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmitExpense} className="space-y-3.5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-[#733a22] mb-1">
                                        Categoría
                                    </label>
                                    <select
                                        value={form.category}
                                        onChange={(e) =>
                                            setForm({ ...form, category: e.target.value })
                                        }
                                        className="w-full border border-[#e2c6bc] rounded-xl px-3 py-2 text-sm text-[#222222] bg-white"
                                    >
                                        {categories.map((cat) => (
                                            <option key={cat} value={cat}>
                                                {cat}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-[#733a22] mb-1">
                                        Fecha
                                    </label>
                                    <input
                                        type="date"
                                        required
                                        value={form.expense_date}
                                        onChange={(e) =>
                                            setForm({ ...form, expense_date: e.target.value })
                                        }
                                        className="w-full border border-[#e2c6bc] rounded-xl px-3 py-2 text-sm text-[#222222]"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-[#733a22] mb-1">
                                    Motivo / Proveedor
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={form.reason}
                                    onChange={(e) => setForm({ ...form, reason: e.target.value })}
                                    placeholder="Ej. Domicilio, Sitio Web, Girly, Capcut..."
                                    className="w-full border border-[#e2c6bc] rounded-xl px-3.5 py-2 text-sm text-[#222222]"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-[#733a22] mb-1">
                                    Descripción detallada
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={form.description}
                                    onChange={(e) =>
                                        setForm({ ...form, description: e.target.value })
                                    }
                                    placeholder="Ej. Domicilio - Diciembre 2026"
                                    className="w-full border border-[#e2c6bc] rounded-xl px-3.5 py-2 text-sm text-[#222222]"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-[#733a22] mb-1">
                                    Monto (COP)
                                </label>
                                <input
                                    type="number"
                                    min="1"
                                    required
                                    value={form.amount}
                                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                                    placeholder="Ej. 25000"
                                    className="w-full border border-[#e2c6bc] rounded-xl px-3.5 py-2 text-sm text-[#222222]"
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={handleCloseModal}
                                    className="px-4 py-2 rounded-xl border border-[#e2c6bc] text-xs font-semibold text-[#733a22] hover:bg-[#e2c6bc]/20 cursor-pointer"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="px-4 py-2 rounded-xl bg-[#733a22] hover:bg-[#5c2d19] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                                >
                                    {saving
                                        ? "Guardando..."
                                        : editingExpense
                                            ? "Guardar cambios"
                                            : "Guardar gasto"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
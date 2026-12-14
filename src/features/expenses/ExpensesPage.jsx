import {
    getExpenses,
    createExpense,
    updateExpense,
    deleteExpense,
} from "../../services/expensesService";
import {
    getCashInflows,
    createCashInflow,
} from "../../services/cashInflowsService";
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal";
import ExpensesToolbar from "./ExpensesToolbar";
import ExpensesTable from "./ExpensesTable";
import ExpenseFormModal from "./ExpenseFormModal";
import CashInflowsPanel, { CashInflowModal } from "./CashInflowsPanel";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DollarSign, Tag, ArrowDownLeft, Scale } from "lucide-react";

const DEFAULT_CATEGORIES = [
    "Operativo",
    "Logística",
    "Empaque",
    "Publicidad",
    "Suscripciones / IT",
    "Inventario / Mercancía",
];

const formatCOP = (value) =>
    new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0,
    }).format(Number.isFinite(Number(value)) ? Number(value) : 0);

const getTodayISO = () => new Date().toISOString().slice(0, 10);

export default function ExpensesPage() {
    const [activeSection, setActiveSection] = useState("expenses");
    const [expenses, setExpenses] = useState([]);
    const [cashInflows, setCashInflows] = useState([]);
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

    const [isInflowModalOpen, setIsInflowModalOpen] = useState(false);
    const [savingInflow, setSavingInflow] = useState(false);
    const [inflowForm, setInflowForm] = useState({
        inflow_date: getTodayISO(),
        source_reason: "",
        amount: "",
    });

    const [expenseToDelete, setExpenseToDelete] = useState(null);
    const [deletingExpense, setDeletingExpense] = useState(false);

    const loadFinanceData = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const [expensesData, inflowsData] = await Promise.all([
                getExpenses(),
                getCashInflows(),
            ]);
            setExpenses(Array.isArray(expensesData) ? expensesData : []);
            setCashInflows(Array.isArray(inflowsData) ? inflowsData : []);
        } catch (err) {
            console.error("Error cargando datos financieros:", err);
            setError(
                err?.response?.data?.message ||
                err?.message ||
                "No se pudieron cargar los gastos y entradas de caja desde Supabase."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let active = true;

        (async () => {
            try {
                const [expensesData, inflowsData] = await Promise.all([
                    getExpenses(),
                    getCashInflows(),
                ]);
                if (!active) return;
                setExpenses(Array.isArray(expensesData) ? expensesData : []);
                setCashInflows(Array.isArray(inflowsData) ? inflowsData : []);
                setError("");
            } catch (err) {
                if (!active) return;
                console.error("Error cargando datos financieros:", err);
                setError(
                    err?.response?.data?.message ||
                    err?.message ||
                    "No se pudieron cargar los gastos y entradas de caja desde Supabase."
                );
            } finally {
                if (active) setLoading(false);
            }
        })();

        return () => {
            active = false;
        };
    }, []);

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
        for (const inflow of cashInflows) {
            const m = String(inflow.inflow_date || inflow.created_at || "").slice(0, 7);
            if (/^\d{4}-\d{2}$/.test(m)) months.add(m);
        }
        return Array.from(months).sort((a, b) => b.localeCompare(a));
    }, [expenses, cashInflows]);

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

    const filteredInflows = useMemo(() => {
        const q = search.trim().toLowerCase();

        return cashInflows.filter((item) => {
            const reason = (item.source_reason || "").toLowerCase();
            const dateStr = String(item.inflow_date || item.created_at || "");

            const matchesMonth =
                selectedMonth === "TODOS" || dateStr.startsWith(selectedMonth);
            const matchesSearch = !q || reason.includes(q);

            return matchesMonth && matchesSearch;
        });
    }, [cashInflows, search, selectedMonth]);

    const stats = useMemo(() => {
        const now = new Date();
        const currentMonthKey = `${now.getFullYear()}-${String(
            now.getMonth() + 1
        ).padStart(2, "0")}`;

        let totalFilteredExpenses = 0;
        let totalCurrentMonthExpenses = 0;
        const byCategory = new Map();

        for (const item of filteredExpenses) {
            const amount = Number(item.amount ?? 0);
            totalFilteredExpenses += amount;

            const cat = item.category || "Sin categoría";
            byCategory.set(cat, (byCategory.get(cat) ?? 0) + amount);
        }

        for (const item of expenses) {
            if (String(item.expense_date || "").startsWith(currentMonthKey)) {
                totalCurrentMonthExpenses += Number(item.amount ?? 0);
            }
        }

        let totalFilteredInflows = 0;
        for (const inflow of filteredInflows) {
            totalFilteredInflows += Number(inflow.amount ?? 0);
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
            totalFiltered: totalFilteredExpenses,
            totalCurrentMonth: totalCurrentMonthExpenses,
            totalFilteredInflows,
            netCashFlow: totalFilteredInflows - totalFilteredExpenses,
            topCategory,
            topAmount,
            count: filteredExpenses.length,
            inflowsCount: filteredInflows.length,
        };
    }, [filteredExpenses, filteredInflows, expenses]);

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
                    await loadFinanceData();
                }
            } else {
                const created = await createExpense(payload);
                if (created) {
                    setExpenses((prev) => [created, ...prev]);
                } else {
                    await loadFinanceData();
                }
            }

            handleCloseModal();
        } catch (err) {
            console.error("Error guardando gasto:", err);
            setError(
                err?.response?.data?.message ||
                err?.message ||
                (editingExpense
                    ? "No se pudo actualizar el gasto."
                    : "No se pudo registrar el gasto.")
            );
        } finally {
            setSaving(false);
        }
    };

    const handleConfirmDeleteExpense = async () => {
        if (!expenseToDelete?.id || deletingExpense) return;
        try {
            setDeletingExpense(true);
            setError("");
            await deleteExpense(expenseToDelete.id);
            setExpenses((prev) => prev.filter((item) => item.id !== expenseToDelete.id));
            setExpenseToDelete(null);
        } catch (err) {
            console.error("Error eliminando gasto:", err);
            setError(
                err?.response?.data?.message || "No se pudo eliminar el gasto."
            );
        } finally {
            setDeletingExpense(false);
        }
    };

    const handleOpenInflowModal = () => {
        setInflowForm({
            inflow_date: getTodayISO(),
            source_reason: "",
            amount: "",
        });
        setIsInflowModalOpen(true);
    };

    const handleSubmitInflow = async (e) => {
        e.preventDefault();
        if (!inflowForm.source_reason.trim() || Number(inflowForm.amount) <= 0) return;

        try {
            setSavingInflow(true);
            setError("");
            const created = await createCashInflow({
                inflow_date: inflowForm.inflow_date || getTodayISO(),
                source_reason: inflowForm.source_reason.trim(),
                amount: Number(inflowForm.amount),
            });
            if (created) {
                setCashInflows((prev) => [created, ...prev]);
            } else {
                await loadFinanceData();
            }
            setIsInflowModalOpen(false);
        } catch (err) {
            console.error("Error registrando entrada en caja:", err);
            setError(
                err?.response?.data?.message ||
                err?.message ||
                "No se pudo registrar la entrada en caja."
            );
        } finally {
            setSavingInflow(false);
        }
    };

    return (
        <div className="space-y-6" data-component="expenses-page">
            <ExpensesToolbar
                activeSection={activeSection}
                onChangeSection={setActiveSection}
                selectedCategory={selectedCategory}
                categoryTabs={categoryTabs}
                onSelectCategory={setSelectedCategory}
                search={search}
                onSearchChange={setSearch}
                selectedMonth={selectedMonth}
                onMonthChange={setSelectedMonth}
                availableMonths={availableMonths}
                onlyUnspecifiedDate={onlyUnspecifiedDate}
                onToggleUnspecifiedDate={setOnlyUnspecifiedDate}
                filteredExpensesCount={filteredExpenses.length}
                filteredInflowsCount={filteredInflows.length}
                onOpenCreateExpense={handleOpenCreateModal}
                onOpenCreateInflow={handleOpenInflowModal}
            />

            {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800" data-role="page-error">
                    {error}
                </div>
            )}

            {/* KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-emerald-200 bg-[#ffffff] p-5 shadow-xs">
                    <div className="flex items-center justify-between text-emerald-800">
                        <span className="text-xs font-semibold uppercase tracking-wide">
                            Entradas Recibidas
                        </span>
                        <div className="p-2 rounded-lg bg-emerald-100 text-emerald-800">
                            <ArrowDownLeft className="w-4 h-4" />
                        </div>
                    </div>
                    <p className="text-2xl font-bold text-emerald-900 mt-3">
                        {formatCOP(stats.totalFilteredInflows)}
                    </p>
                    <p className="text-xs text-emerald-800/80 mt-1">
                        {stats.inflowsCount} abonos en entradas de efectivo
                    </p>
                </div>

                <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-5 shadow-xs">
                    <div className="flex items-center justify-between text-[#733a22]">
                        <span className="text-xs font-semibold uppercase tracking-wide">
                            Gastos Filtrados
                        </span>
                        <div className="p-2 rounded-lg bg-[#e2c6bc]/35 text-[#a86d43]">
                            <DollarSign className="w-4 h-4" />
                        </div>
                    </div>
                    <p className="text-2xl font-bold text-[#222222] mt-3">
                        {formatCOP(stats.totalFiltered)}
                    </p>
                    <p className="text-xs text-[#733a22]/80 mt-1">
                        {stats.count} gastos • Mes actual: {formatCOP(stats.totalCurrentMonth)}
                    </p>
                </div>

                <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-5 shadow-xs">
                    <div className="flex items-center justify-between text-[#733a22]">
                        <span className="text-xs font-semibold uppercase tracking-wide">
                            Balance Neto Caja
                        </span>
                        <div className="p-2 rounded-lg bg-[#e2c6bc]/35 text-[#a86d43]">
                            <Scale className="w-4 h-4" />
                        </div>
                    </div>
                    <p
                        className={`text-2xl font-bold mt-3 ${stats.netCashFlow >= 0 ? "text-emerald-800" : "text-rose-700"
                            }`}
                    >
                        {formatCOP(stats.netCashFlow)}
                    </p>
                    <p className="text-xs text-[#733a22]/80 mt-1">
                        Entradas menos gastos filtrados
                    </p>
                </div>

                <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-5 shadow-xs">
                    <div className="flex items-center justify-between text-[#733a22]">
                        <span className="text-xs font-semibold uppercase tracking-wide">
                            Mayor Rubro Gasto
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
            </div>

            {/* Tabla activa */}
            {activeSection === "expenses" ? (
                <ExpensesTable
                    expenses={filteredExpenses}
                    loading={loading}
                    formatCOP={formatCOP}
                    onEdit={handleOpenEditModal}
                    onDelete={setExpenseToDelete}
                />
            ) : (
                <CashInflowsPanel
                    inflows={filteredInflows}
                    loading={loading}
                    formatCOP={formatCOP}
                    isModalOpen={false}
                    form={inflowForm}
                    saving={savingInflow}
                    onChangeForm={setInflowForm}
                    onCloseModal={() => setIsInflowModalOpen(false)}
                    onSubmitModal={handleSubmitInflow}
                />
            )}

            {/* Modal de entrada de caja disponible en cualquier pestaña */}
            <CashInflowModal
                isOpen={isInflowModalOpen}
                form={inflowForm}
                saving={savingInflow}
                onChangeForm={setInflowForm}
                onClose={() => setIsInflowModalOpen(false)}
                onSubmit={handleSubmitInflow}
            />

            <ExpenseFormModal
                isOpen={isModalOpen}
                editingExpense={editingExpense}
                form={form}
                categories={categories}
                saving={saving}
                onChangeForm={setForm}
                onClose={handleCloseModal}
                onSubmit={handleSubmitExpense}
            />

            <ConfirmDeleteModal
                isOpen={Boolean(expenseToDelete)}
                title="Eliminar gasto"
                description="El gasto se marcará como eliminado (deleted = true) y dejará de mostrarse en el listado activo."
                itemLabel={
                    expenseToDelete
                        ? `${expenseToDelete.reason || "Gasto"} · ${expenseToDelete.category || "Sin categoría"
                        } (${formatCOP(expenseToDelete.amount)})`
                        : ""
                }
                loading={deletingExpense}
                onConfirm={handleConfirmDeleteExpense}
                onCancel={() => {
                    if (!deletingExpense) setExpenseToDelete(null);
                }}
            />
        </div>
    );
}
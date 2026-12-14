import {
    Receipt,
    ArrowDownLeft,
    Plus,
    Search,
} from "lucide-react";

export default function ExpensesToolbar({
    activeSection,
    onChangeSection,
    selectedCategory,
    categoryTabs,
    onSelectCategory,
    search,
    onSearchChange,
    selectedMonth,
    onMonthChange,
    availableMonths,
    onlyUnspecifiedDate,
    onToggleUnspecifiedDate,
    filteredExpensesCount,
    filteredInflowsCount,
    onOpenCreateExpense,
    onOpenCreateInflow,
}) {
    return (
        <div className="space-y-4" data-component="expenses-toolbar">
            {/* Barra de contexto y acciones */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm text-[#733a22]/85">
                        Flujo de caja real (entradas recibidas vs. gastos) y control operativo.
                    </p>
                    {activeSection === "expenses" && selectedCategory !== "TODAS" && (
                        <span className="rounded-full bg-[#e2c6bc]/45 px-2.5 py-0.5 text-xs font-semibold text-[#733a22]">
                            {selectedCategory}
                        </span>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        data-action="create-inflow"
                        type="button"
                        onClick={onOpenCreateInflow}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#733a22] bg-white hover:bg-[#e2c6bc]/25 text-[#733a22] text-sm font-medium transition cursor-pointer shrink-0"
                    >
                        <ArrowDownLeft className="w-4 h-4" />
                        Registrar entrada
                    </button>

                    <button
                        data-action="create-expense"
                        type="button"
                        onClick={onOpenCreateExpense}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#733a22] hover:bg-[#5c2d19] text-white text-sm font-medium transition shadow-xs cursor-pointer shrink-0"
                    >
                        <Plus className="w-4 h-4" />
                        Registrar gasto
                    </button>
                </div>
            </div>

            {/* Selector de subvista: Gastos vs Entradas de caja */}
            <div className="flex flex-wrap items-center gap-2">
                <button
                    type="button"
                    onClick={() => onChangeSection("expenses")}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${activeSection === "expenses"
                            ? "bg-[#733a22] text-white shadow-2xs"
                            : "bg-white border border-[#e2c6bc] text-[#733a22] hover:bg-[#e2c6bc]/25"
                        }`}
                >
                    <Receipt className="w-3.5 h-3.5" />
                    Gastos ({filteredExpensesCount})
                </button>

                <button
                    type="button"
                    onClick={() => onChangeSection("inflows")}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${activeSection === "inflows"
                            ? "bg-[#733a22] text-white shadow-2xs"
                            : "bg-white border border-[#e2c6bc] text-[#733a22] hover:bg-[#e2c6bc]/25"
                        }`}
                >
                    <ArrowDownLeft className="w-3.5 h-3.5" />
                    Entradas de caja ({filteredInflowsCount})
                </button>
            </div>

            {/* Pestañas por categoría (solo en Gastos) */}
            {activeSection === "expenses" && (
                <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-3 shadow-xs">
                    <div className="flex flex-wrap items-center gap-2">
                        {categoryTabs.map((tab) => {
                            const isActive = selectedCategory === tab.name;
                            return (
                                <button
                                    key={tab.name}
                                    type="button"
                                    onClick={() => onSelectCategory(tab.name)}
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
            )}

            {/* Filtros de búsqueda y mes */}
            <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-4 shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between" data-role="expense-filters">
                <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#733a22]/70 absolute left-3.5 top-2.5" />
                    <input
                        data-field="expense-search"
                        type="text"
                        value={search}
                        onChange={(e) => onSearchChange(e.target.value)}
                        placeholder={
                            activeSection === "expenses"
                                ? "Buscar por motivo, descripción o categoría..."
                                : "Buscar entrada por origen o motivo (ej. Sistecredito, Contraentrega)..."
                        }
                        className="w-full border border-[#e2c6bc] rounded-xl pl-10 pr-4 py-2 text-sm text-[#222222] placeholder-[#733a22]/60 focus:outline-none focus:border-[#a86d43] bg-white"
                    />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <select
                        data-filter="expense-month"
                        value={selectedMonth}
                        onChange={(e) => onMonthChange(e.target.value)}
                        className="bg-white border border-[#e2c6bc] rounded-xl px-3 py-2 text-sm text-[#222222] focus:outline-none focus:border-[#a86d43]"
                    >
                        <option value="TODOS">Todos los meses</option>
                        {availableMonths.map((month) => (
                            <option key={month} value={month}>
                                {month}
                            </option>
                        ))}
                    </select>

                    {activeSection === "expenses" && (
                        <label className="flex items-center gap-2 text-xs text-[#733a22] font-medium cursor-pointer select-none px-1">
                            <input
                                type="checkbox"
                                checked={onlyUnspecifiedDate}
                                onChange={(e) => onToggleUnspecifiedDate(e.target.checked)}
                                className="rounded border-[#e2c6bc] accent-[#a86d43]"
                            />
                            Fecha sin especificar
                        </label>
                    )}
                </div>
            </div>
        </div>
    );
}
import { Calendar, RefreshCw, SlidersHorizontal } from "lucide-react";
import { DEFAULT_SECTION_ORDER } from "./dashboardHelpers";

const SHORT_SECTION_LABELS = {
    kpis: "KPIs",
    discounts: "Descuentos/Utilidad",
    alerts: "Alertas",
    charts: "Gráficas",
    rankings: "Top 10 y Clientes",
    joins: "Joins y Utilidades",
};

export default function DashboardFiltersBar({
    periodType,
    setPeriodType,
    dayValue,
    setDayValue,
    weekValue,
    setWeekValue,
    monthValue,
    setMonthValue,
    yearValue,
    setYearValue,
    rangeFrom,
    setRangeFrom,
    rangeTo,
    setRangeTo,
    availableYears,
    selectedBrand,
    setSelectedBrand,
    availableBrands,
    selectedStatus,
    setSelectedStatus,
    editMode,
    setEditMode,
    visibleSections,
    toggleSection,
    resetLayout,
    loading,
    onRefresh,
}) {
    return (
        <div className="rounded-2xl border border-[#e2c6bc] bg-white p-4 shadow-xs space-y-3" data-component="dashboard-filters">
            <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
                {/* Selector de periodo temporal */}
                <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#733a22] mr-1">
                        <Calendar className="w-3.5 h-3.5 text-[#a86d43]" />
                        Periodo:
                    </span>

                    {[
                        ["ALL", "Todo"],
                        ["DAY", "Día"],
                        ["WEEK", "Semana"],
                        ["MONTH", "Mes"],
                        ["YEAR", "Año"],
                        ["RANGE", "Rango"],
                    ].map(([key, label]) => (
                        <button
                            key={key}
                            data-period={key.toLowerCase()}
                            type="button"
                            onClick={() => setPeriodType(key)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${periodType === key
                                    ? "bg-[#733a22] text-white"
                                    : "border border-[#e2c6bc] text-[#733a22] hover:bg-[#e2c6bc]/25"
                                }`}
                        >
                            {label}
                        </button>
                    ))}

                    {periodType === "DAY" && (
                        <input
                            type="date"
                            data-field="filter-day"
                            value={dayValue}
                            onChange={(e) => setDayValue(e.target.value)}
                            className="border border-[#e2c6bc] rounded-xl px-2.5 py-1.5 text-xs text-[#222222]"
                        />
                    )}

                    {periodType === "WEEK" && (
                        <input
                            type="week"
                            data-field="filter-week"
                            value={weekValue}
                            onChange={(e) => setWeekValue(e.target.value)}
                            className="border border-[#e2c6bc] rounded-xl px-2.5 py-1.5 text-xs text-[#222222]"
                        />
                    )}

                    {periodType === "MONTH" && (
                        <input
                            type="month"
                            data-field="filter-month"
                            value={monthValue}
                            onChange={(e) => setMonthValue(e.target.value)}
                            className="border border-[#e2c6bc] rounded-xl px-2.5 py-1.5 text-xs text-[#222222]"
                        />
                    )}

                    {periodType === "YEAR" && (
                        <select
                            value={yearValue}
                            data-field="filter-year"
                            onChange={(e) => setYearValue(e.target.value)}
                            className="border border-[#e2c6bc] rounded-xl px-2.5 py-1.5 text-xs text-[#222222] bg-white"
                        >
                            {availableYears.map((y) => (
                                <option key={y} value={y}>
                                    {y}
                                </option>
                            ))}
                        </select>
                    )}

                    {periodType === "RANGE" && (
                        <div className="flex items-center gap-1.5 text-xs">
                            <input
                                type="date"
                                data-field="filter-range-start"
                                value={rangeFrom}
                                onChange={(e) => setRangeFrom(e.target.value)}
                                className="border border-[#e2c6bc] rounded-xl px-2.5 py-1.5 text-xs text-[#222222]"
                            />
                            <span className="text-[#733a22]">a</span>
                            <input
                                type="date"
                                data-field="filter-range-end"
                                value={rangeTo}
                                onChange={(e) => setRangeTo(e.target.value)}
                                className="border border-[#e2c6bc] rounded-xl px-2.5 py-1.5 text-xs text-[#222222]"
                            />
                        </div>
                    )}
                </div>

                {/* Filtros de marca, estado y acciones */}
                <div className="flex flex-wrap items-center gap-2">
                    <select
                        value={selectedBrand}
                        data-filter="brand"
                        onChange={(e) => setSelectedBrand(e.target.value)}
                        className="border border-[#e2c6bc] rounded-xl px-3 py-1.5 text-xs font-medium text-[#222222] bg-white"
                    >
                        <option value="TODAS">Todas las marcas</option>
                        {availableBrands.map((b) => (
                            <option key={b} value={b}>
                                {b}
                            </option>
                        ))}
                    </select>

                    <select
                        value={selectedStatus}
                        data-filter="order-status"
                        onChange={(e) => setSelectedStatus(e.target.value)}
                        className="border border-[#e2c6bc] rounded-xl px-3 py-1.5 text-xs font-medium text-[#222222] bg-white"
                    >
                        <option value="TODOS">Todos los estados</option>
                        <option value="Pendiente">Pendiente</option>
                        <option value="Pagado">Pagado</option>
                        <option value="Enviado">Enviado</option>
                        <option value="Entregado">Entregado</option>
                        <option value="Cancelado">Cancelado</option>
                        <option value="Devolución">Devolución</option>
                    </select>

                    <button
                        data-role="toggle-dashboard-edit"
                        type="button"
                        onClick={() => setEditMode((v) => !v)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${editMode
                                ? "bg-[#a86d43] text-white"
                                : "border border-[#e2c6bc] text-[#733a22] hover:bg-[#e2c6bc]/25"
                            }`}
                    >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        {editMode ? "Listo (Editar cajas)" : "Editar / Ordenar"}
                    </button>

                    <button
                        data-role="refresh-dashboard"
                        type="button"
                        onClick={onRefresh}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#733a22] hover:bg-[#5c2d19] text-white text-xs font-semibold cursor-pointer"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                        Actualizar
                    </button>
                </div>
            </div>

            {editMode && (
                <div className="pt-3 border-t border-[#e2c6bc]/60 flex flex-wrap items-center justify-between gap-3 text-xs text-[#733a22]">
                    <div className="flex flex-wrap items-center gap-3" data-role="dashboard-section-visibility">
                        <span className="font-semibold">
                            Arrastra cada bloque desde su barra superior para reordenarlo o activa/desactiva:
                        </span>
                        {DEFAULT_SECTION_ORDER.map((key) => (
                            <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={visibleSections[key]}
                                    onChange={() => toggleSection(key)}
                                    className="accent-[#733a22]"
                                />
                                {SHORT_SECTION_LABELS[key]}
                            </label>
                        ))}
                    </div>

                    <button
                        data-role="reset-dashboard-layout"
                        type="button"
                        onClick={resetLayout}
                        className="text-xs font-semibold underline text-[#a86d43] hover:text-[#733a22] cursor-pointer"
                    >
                        Restaurar orden por defecto
                    </button>
                </div>
            )}
        </div>
    );
}
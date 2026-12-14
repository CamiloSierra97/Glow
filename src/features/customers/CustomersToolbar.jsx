export default function CustomersToolbar({
    search,
    onSearchChange,
    selectedCity,
    onCityChange,
    cityOptions,
    segmentFilter = "ALL",
    onSegmentChange,
    onlyIncomplete,
    onToggleIncomplete,
    hasActiveFilters,
    onResetFilters,
}) {
    return (
        <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-4 shadow-xs" data-component="customers-toolbar">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
                {/* Buscador principal */}
                <div className="relative md:col-span-4">
                    <input
                        data-field="customer-search"
                        type="text"
                        value={search}
                        onChange={(e) => onSearchChange(e.target.value)}
                        placeholder="Buscar por nombre, cédula, celular, correo o producto..."
                        className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/65 py-2.5 pr-9 pl-3.5 text-sm text-[#222222] placeholder-[#733a22]/60 transition outline-none focus:border-[#a86d43] focus:bg-[#ffffff]"
                    />
                    {search && (
                        <button
                            type="button"
                            onClick={() => onSearchChange("")}
                            title="Limpiar búsqueda"
                            className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-md px-1.5 py-0.5 text-xs font-semibold text-[#733a22] hover:bg-[#e2c6bc]/40"
                        >
                            ✕
                        </button>
                    )}
                </div>

                {/* Filtro por ciudad */}
                <div className="md:col-span-2">
                    <select
                        data-filter="customer-city"
                        value={selectedCity}
                        onChange={(e) => onCityChange(e.target.value)}
                        aria-label="Filtrar por ciudad"
                        className="w-full cursor-pointer rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/65 px-3 py-2.5 text-sm text-[#222222] transition outline-none focus:border-[#a86d43] focus:bg-[#ffffff]"
                    >
                        <option value="ALL">Todas las ciudades</option>
                        {cityOptions.map((city) => (
                            <option key={city} value={city}>
                                {city}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Segmento CRM */}
                <div className="md:col-span-2">
                    <select
                        data-filter="customer-segment"
                        value={segmentFilter}
                        onChange={(e) => onSegmentChange?.(e.target.value)}
                        aria-label="Filtrar por relación o compras"
                        className="w-full cursor-pointer rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/65 px-3 py-2.5 text-sm text-[#222222] transition outline-none focus:border-[#a86d43] focus:bg-[#ffffff]"
                    >
                        <option value="ALL">Todos los segmentos</option>
                        <option value="RECURRING">Recurrentes (2+ compras)</option>
                        <option value="NO_ORDERS">Sin compras aún</option>
                    </select>
                </div>

                {/* Filtro rápido de datos incompletos */}
                <div className="md:col-span-2">
                    <button
                        data-filter="incomplete-customers"
                        type="button"
                        onClick={onToggleIncomplete}
                        className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition sm:text-sm ${onlyIncomplete
                            ? "border-[#733a22] bg-[#733a22] text-[#ffffff]"
                            : "border-[#e2c6bc] bg-[#f2f2f2]/65 text-[#733a22] hover:bg-[#e2c6bc]/35"
                            }`}
                    >
                        <span
                            className={`h-2 w-2 rounded-full ${onlyIncomplete ? "bg-[#e2c6bc]" : "bg-[#a86d43]"
                                }`}
                        />
                        <span>Incompletos</span>
                    </button>
                </div>

                {/* Reset de filtros */}
                <div className="flex justify-end md:col-span-2">
                    <button
                        data-role="reset-customer-filters"
                        type="button"
                        onClick={onResetFilters}
                        disabled={!hasActiveFilters}
                        className={`w-full cursor-pointer rounded-xl border px-3 py-2.5 text-xs font-semibold transition sm:text-sm ${hasActiveFilters
                            ? "border-[#e2c6bc] bg-[#ffffff] text-[#733a22] hover:bg-[#e2c6bc]/30"
                            : "cursor-not-allowed border-[#e2c6bc]/50 bg-[#f2f2f2]/40 text-[#733a22]/40"
                            }`}
                    >
                        Limpiar filtros
                    </button>
                </div>
            </div>
        </div>
    )
}
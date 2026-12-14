import { useState } from "react"
import { hasIncompleteCustomerData, isMissingValue } from "./customerHelpers";

const REBUY_THRESHOLD_DAYS = 45

const formatCOP = (value) =>
    new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0,
    }).format(Number.isFinite(Number(value)) ? Number(value) : 0)

function FieldText({ value, fallback = "No proporciona", className = "" }) {
    if (isMissingValue(value)) {
        return (
            <span className={`italic text-[#733a22]/50 ${className}`}>
                {fallback}
            </span>
        )
    }
    return <span className={className}>{value}</span>
}

function formatNotesPreview(notes) {
    if (isMissingValue(notes)) return null
    return String(notes).replace(/^Historial\/Productos:\s*/i, "").trim()
}

function getRelationshipBadge(stats) {
    const count = Number(stats?.count ?? 0)
    const lastTs = stats?.lastOrderDate
    const daysSinceLastOrder =
        typeof lastTs === "number"
            ? Math.floor((Date.now() - lastTs) / (1000 * 60 * 60 * 24))
            : null

    if (count >= 2 && daysSinceLastOrder !== null && daysSinceLastOrder > REBUY_THRESHOLD_DAYS) {
        return {
            label: "Pendiente de recompra",
            className: "bg-amber-100 text-amber-900",
        }
    }
    if (count >= 2) {
        return {
            label: "Recurrente",
            className: "bg-emerald-100 text-emerald-800",
        }
    }
    if (count === 1) {
        return {
            label: "Nuevo",
            className: "bg-[#e2c6bc]/65 text-[#733a22]",
        }
    }
    return {
        label: "Prospecto",
        className: "bg-[#f2f2f2] text-[#733a22]/75",
    }
}

export default function CustomersTable({
    customers,
    orderStatsByCustomer = {},
    totalFiltered,
    loading,
    currentPage,
    totalPages,
    pageSize,
    onPageChange,
    onSelectCustomer,
    onEditCustomer,
    onResetFilters,
}) {
    const [copiedId, setCopiedId] = useState(null)

    const handleCopyPhone = async (e, customer) => {
        e.stopPropagation()
        if (isMissingValue(customer.phone)) return

        try {
            await navigator.clipboard.writeText(String(customer.phone).trim())
            setCopiedId(customer.id)
            setTimeout(() => setCopiedId(null), 1600)
        } catch {
            // Silencioso si el navegador bloquea portapapeles
        }
    }

    if (loading) {
        return (
            <div className="overflow-hidden rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-5 shadow-xs" data-component="customers-table" data-state="loading">
                <div className="space-y-3">
                    {Array.from({ length: 6 }).map((_, idx) => (
                        <div
                            key={idx}
                            className="h-14 animate-pulse rounded-xl bg-[#f2f2f2]"
                        />
                    ))}
                </div>
            </div>
        )
    }

    if (totalFiltered === 0) {
        return (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[#e2c6bc] bg-[#ffffff] px-6 py-14 text-center shadow-xs" data-component="customers-table" data-state="empty">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e2c6bc]/45 text-lg font-bold text-[#733a22]">
                    ?
                </div>
                <h3 className="mt-3 text-base font-bold text-[#222222]">
                    No encontramos clientes con esos criterios
                </h3>
                <p className="mt-1 max-w-md text-xs text-[#733a22]/80 sm:text-sm">
                    Prueba cambiando el término de búsqueda, quitando el filtro de ciudad o limpiando los filtros activos.
                </p>
                <button
                    type="button"
                    onClick={onResetFilters}
                    className="mt-4 cursor-pointer rounded-xl bg-[#733a22] px-4 py-2 text-xs font-semibold text-[#ffffff] transition hover:bg-[#a86d43] sm:text-sm"
                >
                    Ver todos los clientes
                </button>
            </div>
        )
    }

    const startItem = (currentPage - 1) * pageSize + 1
    const endItem = Math.min(currentPage * pageSize, totalFiltered)

    return (
        <div className="overflow-hidden rounded-2xl border border-[#e2c6bc] bg-[#ffffff] shadow-xs" data-component="customers-table" data-state="ready">
            {/* Vista Escritorio (Tabla) */}
            <div className="hidden overflow-x-auto lg:block">
                <table className="w-full border-collapse text-left text-sm" data-table="customers-desktop">
                    <thead>
                        <tr className="border-b border-[#e2c6bc] bg-[#f2f2f2]/75 text-xs font-semibold tracking-wide text-[#733a22] uppercase">
                            <th className="px-4 py-3.5">Cliente</th>
                            <th className="px-4 py-3.5">Contacto</th>
                            <th className="px-4 py-3.5">Ubicación</th>
                            <th className="px-4 py-3.5">Compras / Notas</th>
                            <th className="px-4 py-3.5 text-right">Acciones</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e2c6bc]/55">
                        {customers.map((customer) => {
                            const incomplete = hasIncompleteCustomerData(customer)
                            const notesPreview = formatNotesPreview(customer.notes)
                            const stats = orderStatsByCustomer[customer.id] || {
                                count: 0,
                                total: 0,
                                lastOrderDate: null,
                            }
                            const relation = getRelationshipBadge(stats)

                            return (
                                <tr
                                    key={customer.id}
                                    onClick={() => onSelectCustomer(customer)}
                                    className="cursor-pointer transition-colors hover:bg-[#e2c6bc]/18"
                                    data-record="customer"
                                >
                                    {/* Cliente + Documento */}
                                    <td className="px-4 py-3.5 align-top">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="font-semibold text-[#222222]">
                                                <FieldText value={customer.full_name} />
                                            </span>
                                            {incomplete && (
                                                <span
                                                    title="Faltan datos de contacto o documento"
                                                    className="rounded-full bg-[#e2c6bc]/50 px-2 py-0.5 text-[10px] font-semibold text-[#733a22]"
                                                >
                                                    Incompleto
                                                </span>
                                            )}
                                        </div>
                                        <div className="mt-0.5 text-xs text-[#733a22]/85">
                                            CC:{" "}
                                            <FieldText
                                                value={customer.document_id}
                                                className="text-xs"
                                            />
                                        </div>
                                    </td>

                                    {/* Contacto */}
                                    <td className="px-4 py-3.5 align-top">
                                        <div className="flex items-center gap-2">
                                            <FieldText
                                                value={customer.phone}
                                                className="font-medium text-[#222222]"
                                            />
                                            {!isMissingValue(customer.phone) && (
                                                <button
                                                    type="button"
                                                    onClick={(e) => handleCopyPhone(e, customer)}
                                                    title="Copiar celular"
                                                    className="cursor-pointer rounded-md border border-[#e2c6bc] bg-[#f2f2f2]/80 px-1.5 py-0.5 text-[11px] font-medium text-[#733a22] transition hover:bg-[#e2c6bc]/45"
                                                >
                                                    {copiedId === customer.id ? "Copiado" : "Copiar"}
                                                </button>
                                            )}
                                        </div>
                                        <div className="mt-0.5 max-w-55 truncate text-xs text-[#733a22]/85">
                                            <FieldText value={customer.email} className="text-xs" />
                                        </div>
                                    </td>

                                    {/* Ubicación */}
                                    <td className="px-4 py-3.5 align-top">
                                        <div className="font-medium text-[#222222]">
                                            <FieldText value={customer.city} />
                                        </div>
                                        <div
                                            title={customer.address || ""}
                                            className="mt-0.5 max-w-60 truncate text-xs text-[#733a22]/85"
                                        >
                                            <FieldText value={customer.address} className="text-xs" />
                                        </div>
                                    </td>

                                    {/* Compras + Etiqueta + Notas */}
                                    <td className="px-4 py-3.5 align-top">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span
                                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${relation.className}`}
                                            >
                                                {relation.label}
                                            </span>
                                            <span className="rounded-full bg-[#e2c6bc]/45 px-2 py-0.5 text-[11px] font-semibold text-[#733a22]">
                                                {stats.count === 1
                                                    ? "1 compra"
                                                    : `${stats.count} compras`}
                                            </span>
                                            {stats.total > 0 && (
                                                <span className="text-xs font-semibold text-[#222222]">
                                                    {formatCOP(stats.total)}
                                                </span>
                                            )}
                                        </div>

                                        {notesPreview && (
                                            <p
                                                title={notesPreview}
                                                className="mt-1 line-clamp-1 max-w-65 text-xs text-[#222222]/80"
                                            >
                                                {notesPreview}
                                            </p>
                                        )}
                                    </td>

                                    {/* Acciones */}
                                    <td
                                        onClick={(e) => e.stopPropagation()}
                                        className="px-4 py-3.5 text-right align-top whitespace-nowrap"
                                    >
                                        <div className="inline-flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => onSelectCustomer(customer)}
                                                className="cursor-pointer rounded-lg border border-[#e2c6bc] bg-[#ffffff] px-2.5 py-1.5 text-xs font-semibold text-[#733a22] transition hover:bg-[#e2c6bc]/30"
                                            >
                                                Ver
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => onEditCustomer(customer)}
                                                className="cursor-pointer rounded-lg bg-[#a86d43] px-2.5 py-1.5 text-xs font-semibold text-[#ffffff] transition hover:bg-[#733a22]"
                                            >
                                                Editar
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            )
                        })}
                    </tbody>
                </table>
            </div>

            {/* Vista Móvil / Tablet (Cards) */}
            <div className="divide-y divide-[#e2c6bc]/60 lg:hidden" data-list="customers-mobile">
                {customers.map((customer) => {
                    const incomplete = hasIncompleteCustomerData(customer)
                    const notesPreview = formatNotesPreview(customer.notes)
                    const stats = orderStatsByCustomer[customer.id] || {
                        count: 0,
                        total: 0,
                        lastOrderDate: null,
                    }
                    const relation = getRelationshipBadge(stats)

                    return (
                        <div
                            key={customer.id}
                            onClick={() => onSelectCustomer(customer)}
                            className="cursor-pointer space-y-2.5 p-4 transition-colors hover:bg-[#e2c6bc]/15"
                            data-record="customer"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <h3 className="font-bold text-[#222222]">
                                            <FieldText value={customer.full_name} />
                                        </h3>
                                        <span
                                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${relation.className}`}
                                        >
                                            {relation.label}
                                        </span>
                                        <span className="rounded-full bg-[#e2c6bc]/55 px-2 py-0.5 text-[10px] font-semibold text-[#733a22]">
                                            {stats.count === 1
                                                ? "1 compra"
                                                : `${stats.count} compras`}
                                        </span>
                                        {incomplete && (
                                            <span className="rounded-full bg-[#e2c6bc]/50 px-2 py-0.5 text-[10px] font-semibold text-[#733a22]">
                                                Incompleto
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-[#733a22]/85">
                                        CC: <FieldText value={customer.document_id} /> •{" "}
                                        <FieldText value={customer.city} />
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        onEditCustomer(customer)
                                    }}
                                    className="cursor-pointer rounded-lg bg-[#a86d43] px-2.5 py-1 text-xs font-semibold text-[#ffffff]"
                                >
                                    Editar
                                </button>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#222222]">
                                <span>
                                    Tel: <FieldText value={customer.phone} className="font-medium" />
                                </span>
                                {stats.total > 0 && (
                                    <span className="font-semibold text-[#733a22]">
                                        Total: {formatCOP(stats.total)}
                                    </span>
                                )}
                            </div>

                            {notesPreview && (
                                <p className="line-clamp-2 rounded-lg bg-[#f2f2f2]/80 px-2.5 py-1.5 text-xs text-[#222222]/85">
                                    {notesPreview}
                                </p>
                            )}
                        </div>
                    )
                })}
            </div>

            {/* Pie de tabla / Paginación */}
            <div className="flex flex-col items-center justify-between gap-3 border-t border-[#e2c6bc] bg-[#f2f2f2]/55 px-4 py-3 text-xs text-[#733a22] sm:flex-row" data-role="pagination">
                <p>
                    Mostrando <span className="font-semibold text-[#222222]">{startItem}</span>–
                    <span className="font-semibold text-[#222222]">{endItem}</span> de{" "}
                    <span className="font-semibold text-[#222222]">{totalFiltered}</span> clientes
                </p>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        disabled={currentPage <= 1}
                        onClick={() => onPageChange(currentPage - 1)}
                        className="cursor-pointer rounded-lg border border-[#e2c6bc] bg-[#ffffff] px-3 py-1.5 font-semibold text-[#733a22] transition hover:bg-[#e2c6bc]/30 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                        Anterior
                    </button>
                    <span className="px-1 font-semibold text-[#222222]">
                        Página {currentPage} de {totalPages}
                    </span>
                    <button
                        type="button"
                        disabled={currentPage >= totalPages}
                        onClick={() => onPageChange(currentPage + 1)}
                        className="cursor-pointer rounded-lg border border-[#e2c6bc] bg-[#ffffff] px-3 py-1.5 font-semibold text-[#733a22] transition hover:bg-[#e2c6bc]/30 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                        Siguiente
                    </button>
                </div>
            </div>
        </div>
    )
}
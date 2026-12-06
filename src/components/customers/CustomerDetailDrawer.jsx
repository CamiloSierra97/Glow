import { useEffect, useMemo, useState } from "react"
import { supabaseRest } from "../../lib/supabaseApi"
import { isMissingValue } from "./CustomersPage"

const EMPTY_LABEL = "No proporciona"

const formatCOP = (value) =>
    new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0,
    }).format(Number.isFinite(Number(value)) ? Number(value) : 0)

function buildWhatsAppUrl(phone) {
    if (isMissingValue(phone)) return null
    let digits = String(phone).replace(/\D/g, "")
    if (!digits) return null
    if (digits.startsWith("00")) {
        digits = digits.slice(2)
    }
    if (digits.length === 10 && digits.startsWith("3")) {
        digits = `57${digits}`
    }
    if (digits.length < 10) return null
    return `https://wa.me/${digits}`
}

function DetailField({ label, value, copyable = false, whatsAppHref = null }) {
    const [copied, setCopied] = useState(false)
    const missing = isMissingValue(value)

    const handleCopy = async () => {
        if (missing) return
        try {
            await navigator.clipboard.writeText(String(value).trim())
            setCopied(true)
            setTimeout(() => setCopied(false), 1600)
        } catch {
            // Ignorar si no hay permiso de portapapeles
        }
    }

    return (
        <div className="rounded-xl border border-[#e2c6bc]/70 bg-[#f2f2f2]/55 p-3">
            <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold tracking-wide text-[#733a22] uppercase">
                    {label}
                </span>

                <div className="flex items-center gap-1.5">
                    {whatsAppHref && !missing && (
                        <a
                            href={whatsAppHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 transition hover:bg-emerald-100"
                        >
                            WhatsApp
                        </a>
                    )}
                    {copyable && !missing && (
                        <button
                            type="button"
                            onClick={handleCopy}
                            className="cursor-pointer rounded-md border border-[#e2c6bc] bg-[#ffffff] px-2 py-0.5 text-[11px] font-medium text-[#733a22] transition hover:bg-[#e2c6bc]/35"
                        >
                            {copied ? "Copiado" : "Copiar"}
                        </button>
                    )}
                </div>
            </div>

            <p className="mt-1 text-sm wrap-break-word text-[#222222]">
                {missing ? (
                    <span className="italic text-[#733a22]/50">No proporciona</span>
                ) : (
                    value
                )}
            </p>
        </div>
    )
}

function formatDate(dateStr, includeTime = false) {
    if (!dateStr) return "Sin fecha"
    const date = new Date(dateStr)
    if (Number.isNaN(date.getTime())) return String(dateStr)
    return date.toLocaleString("es-CO", {
        dateStyle: "medium",
        ...(includeTime ? { timeStyle: "short" } : {}),
    })
}

function getOrderTotal(order) {
    return Number(
        order?.total_amount ??
        order?.total ??
        order?.amount ??
        0
    )
}

function getOrderSummaryText(order) {
    if (Array.isArray(order?.items) && order.items.length > 0) {
        return order.items
            .map((it) =>
                typeof it === "string"
                    ? it
                    : `${it.quantity || 1}x ${it.name || it.product_name || "Producto"}`
            )
            .join(", ")
    }
    return (
        order?.products_summary ||
        order?.description ||
        order?.notes ||
        "Sin detalle de productos"
    )
}

const STATUS_STYLES = {
    delivered: "bg-emerald-100 text-emerald-800 border-emerald-200",
    entregado: "bg-emerald-100 text-emerald-800 border-emerald-200",
    completed: "bg-emerald-100 text-emerald-800 border-emerald-200",
    shipped: "bg-sky-100 text-sky-800 border-sky-200",
    enviado: "bg-sky-100 text-sky-800 border-sky-200",
    pending: "bg-amber-100 text-amber-800 border-amber-200",
    pendiente: "bg-amber-100 text-amber-800 border-amber-200",
    cancelled: "bg-red-100 text-red-700 border-red-200",
    cancelado: "bg-red-100 text-red-700 border-red-200",
}

export default function CustomerDetailDrawer({
    customer,
    isOpen,
    onClose,
    onEdit,
    onDelete,
    onNotesUpdated,
    onCreateOrderForCustomer,
}) {
    const [orders, setOrders] = useState([])
    const [loadingOrders, setLoadingOrders] = useState(false)
    const [ordersError, setOrdersError] = useState("")

    const [notesDraft, setNotesDraft] = useState("")
    const [savingNotes, setSavingNotes] = useState(false)
    const [notesFeedback, setNotesFeedback] = useState("")

    useEffect(() => {
        if (!customer) return
        const raw = String(customer.notes || "").trim()
        setNotesDraft(
            isMissingValue(raw) ? "" : raw.replace(/^Historial\/Productos:\s*/i, "").trim()
        )
        setNotesFeedback("")
    }, [customer])

    useEffect(() => {
        if (!isOpen || !customer?.id) return

        let cancelled = false
        setLoadingOrders(true)
        setOrdersError("")

        supabaseRest
            .get("/orders", {
                params: {
                    select: "*",
                    customer_id: `eq.${customer.id}`,
                    deleted: "eq.false",
                    order: "order_date.desc,created_at.desc",
                },
            })
            .then(({ data }) => {
                if (!cancelled) {
                    setOrders(Array.isArray(data) ? data : [])
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    setOrdersError(
                        err?.response?.data?.message ||
                        "No se pudo cargar el historial de pedidos."
                    )
                }
            })
            .finally(() => {
                if (!cancelled) setLoadingOrders(false)
            })

        return () => {
            cancelled = true
        }
    }, [isOpen, customer?.id])

    const { orderStats, latestOrderId } = useMemo(() => {
        const validOrders = orders.filter((o) => o.status !== "Cancelado")
        const count = validOrders.length
        const totalSpent = validOrders.reduce((acc, o) => acc + getOrderTotal(o), 0)
        const avgTicket = count > 0 ? totalSpent / count : 0

        let lastOrderDate = null
        let newestId = null
        for (const o of validOrders) {
            const rawDate = o?.order_date || o?.created_at
            if (!rawDate) continue
            const ts = new Date(rawDate).getTime()
            if (!Number.isNaN(ts) && (lastOrderDate === null || ts > lastOrderDate)) {
                lastOrderDate = ts
                newestId = o.id
            }
        }

        return {
            orderStats: {
                count,
                totalSpent,
                avgTicket,
                lastOrderLabel:
                    lastOrderDate !== null ? formatDate(new Date(lastOrderDate)) : "Sin compras",
            },
            latestOrderId: newestId,
        }
    }, [orders])

    if (!isOpen || !customer) return null

    const whatsAppHref = buildWhatsAppUrl(customer.phone)

    const handleSaveQuickNotes = async () => {
        if (!customer?.id || savingNotes) return
        setSavingNotes(true)
        setNotesFeedback("")
        const cleaned = notesDraft.trim()
        const storedNotes = cleaned === "" ? EMPTY_LABEL : cleaned

        try {
            const { data } = await supabaseRest.patch(
                "/customers",
                { notes: storedNotes },
                {
                    params: { id: `eq.${customer.id}` },
                    headers: { Prefer: "return=representation" },
                }
            )
            const updatedRecord = Array.isArray(data) ? data[0] : data
            if (typeof onNotesUpdated === "function") {
                onNotesUpdated(updatedRecord || { ...customer, notes: storedNotes })
            }
            setNotesFeedback("Nota guardada")
            setTimeout(() => setNotesFeedback(""), 1800)
        } catch (err) {
            setNotesFeedback(
                err?.response?.data?.message || err?.message || "No se pudo guardar la nota"
            )
        } finally {
            setSavingNotes(false)
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#222222]/40 backdrop-blur-[1px]">
            {/* Fondo clicable para cerrar */}
            <div
                onClick={onClose}
                className="flex-1 cursor-pointer"
                aria-hidden="true"
            />

            {/* Panel lateral */}
            <aside className="relative flex h-full w-full max-w-xl flex-col border-l border-[#e2c6bc] bg-[#ffffff] text-[#222222] shadow-2xl">
                {/* Cabecera */}
                <div className="flex items-start justify-between gap-3 border-b border-[#e2c6bc] bg-[#f2f2f2]/65 px-5 py-4">
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="text-[11px] font-semibold tracking-wider text-[#a86d43] uppercase">
                                Ficha del cliente
                            </span>
                            {orderStats.count > 1 && (
                                <span className="rounded-full bg-[#a86d43]/15 px-2 py-0.5 text-[10px] font-bold text-[#733a22]">
                                    Clienta recurrente ({orderStats.count})
                                </span>
                            )}
                        </div>
                        <h2 className="mt-0.5 text-lg font-bold text-[#222222]">
                            {isMissingValue(customer.full_name) ? (
                                <span className="italic text-[#733a22]/50">No proporciona</span>
                            ) : (
                                customer.full_name
                            )}
                        </h2>
                        <p className="mt-0.5 text-xs text-[#733a22]/80">
                            Registrado: {formatDate(customer.created_at, true)}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Cerrar panel"
                        className="cursor-pointer rounded-xl border border-[#e2c6bc] bg-[#ffffff] px-2.5 py-1.5 text-xs font-bold text-[#733a22] transition hover:bg-[#e2c6bc]/35"
                    >
                        ✕
                    </button>
                </div>

                {/* Cuerpo con scroll */}
                <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
                    {/* Resumen rápido de compras */}
                    <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-xl border border-[#e2c6bc] bg-[#e2c6bc]/20 p-3">
                            <span className="text-[11px] font-semibold tracking-wide text-[#733a22] uppercase">
                                Pedidos registrados
                            </span>
                            <p className="mt-1 text-xl font-bold text-[#222222]">
                                {loadingOrders ? "..." : orderStats.count}
                            </p>
                        </div>
                        <div className="rounded-xl border border-[#e2c6bc] bg-[#e2c6bc]/20 p-3">
                            <span className="text-[11px] font-semibold tracking-wide text-[#733a22] uppercase">
                                Total acumulado
                            </span>
                            <p className="mt-1 text-xl font-bold text-[#733a22]">
                                {loadingOrders ? "..." : formatCOP(orderStats.totalSpent)}
                            </p>
                        </div>
                        <div className="rounded-xl border border-[#e2c6bc]/80 bg-[#f2f2f2]/65 p-3">
                            <span className="text-[11px] font-semibold tracking-wide text-[#733a22] uppercase">
                                Ticket promedio
                            </span>
                            <p className="mt-1 text-sm font-bold text-[#222222]">
                                {loadingOrders ? "..." : formatCOP(orderStats.avgTicket)}
                            </p>
                        </div>
                        <div className="rounded-xl border border-[#e2c6bc]/80 bg-[#f2f2f2]/65 p-3">
                            <span className="text-[11px] font-semibold tracking-wide text-[#733a22] uppercase">
                                Última compra
                            </span>
                            <p className="mt-1 text-sm font-bold text-[#222222]">
                                {loadingOrders ? "..." : orderStats.lastOrderLabel}
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <DetailField
                            label="Documento / Cédula"
                            value={customer.document_id}
                            copyable
                        />
                        <DetailField
                            label="Celular"
                            value={customer.phone}
                            copyable
                            whatsAppHref={whatsAppHref}
                        />
                    </div>

                    <DetailField
                        label="Correo electrónico"
                        value={customer.email}
                        copyable
                    />

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <DetailField label="Ciudad" value={customer.city} />
                        <DetailField
                            label="Dirección"
                            value={customer.address}
                            copyable
                        />
                    </div>

                    {/* Historial de compras (orders) */}
                    <div className="rounded-xl border border-[#e2c6bc] bg-[#ffffff] p-3.5">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold tracking-wide text-[#733a22] uppercase">
                                Historial de compras ({orders.length})
                            </span>
                            {typeof onCreateOrderForCustomer === "function" && (
                                <button
                                    type="button"
                                    onClick={() => onCreateOrderForCustomer(customer)}
                                    className="cursor-pointer rounded-lg bg-[#a86d43]/15 px-2.5 py-1 text-[11px] font-semibold text-[#733a22] transition hover:bg-[#a86d43] hover:text-white"
                                >
                                    + Nuevo pedido
                                </button>
                            )}
                        </div>

                        {loadingOrders ? (
                            <div className="mt-3 space-y-2">
                                <div className="h-14 animate-pulse rounded-lg bg-[#f2f2f2]" />
                                <div className="h-14 animate-pulse rounded-lg bg-[#f2f2f2]" />
                            </div>
                        ) : ordersError ? (
                            <p className="mt-2 text-xs text-red-600">{ordersError}</p>
                        ) : orders.length === 0 ? (
                            <p className="mt-2 text-xs italic text-[#733a22]/60">
                                Aún no tiene pedidos vinculados en la tabla de órdenes.
                            </p>
                        ) : (
                            <div className="mt-3 space-y-2.5">
                                {orders.map((order) => {
                                    const isLatestOrder =
                                        latestOrderId !== null && order.id === latestOrderId
                                    const statusKey = String(order.status || "pendiente").toLowerCase()
                                    const badgeClass =
                                        STATUS_STYLES[statusKey] ||
                                        "bg-[#f2f2f2] text-[#733a22] border-[#e2c6bc]"
                                    const refLabel =
                                        order.wc_order_number
                                            ? `WC #${order.wc_order_number}`
                                            : order.external_ref
                                                ? order.external_ref
                                                : `Pedido`

                                    return (
                                        <div
                                            key={order.id}
                                            className={`rounded-xl border p-3 text-xs ${isLatestOrder
                                                    ? "border-[#a86d43] bg-[#e2c6bc]/25"
                                                    : "border-[#e2c6bc]/75 bg-[#f2f2f2]/45"
                                                }`}
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="font-bold text-[#222222]">
                                                        {formatDate(order.order_date || order.created_at)}
                                                    </span>
                                                    {isLatestOrder && (
                                                        <span className="rounded-full bg-[#733a22] px-2 py-0.5 text-[10px] font-bold text-white">
                                                            Última compra
                                                        </span>
                                                    )}
                                                    <span className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#733a22] border border-[#e2c6bc]/70">
                                                        {refLabel}
                                                    </span>
                                                </div>

                                                <div className="flex items-center gap-2">
                                                    <span
                                                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${badgeClass}`}
                                                    >
                                                        {order.status || "Pendiente"}
                                                    </span>
                                                    <span className="font-bold text-[#222222]">
                                                        {formatCOP(getOrderTotal(order))}
                                                    </span>
                                                </div>
                                            </div>

                                            <p className="mt-1.5 leading-relaxed text-[#222222]/85">
                                                {getOrderSummaryText(order)}
                                            </p>

                                            {order.payment_method && (
                                                <p className="mt-1 text-[11px] text-[#733a22]/80">
                                                    Pago: {order.payment_method}
                                                </p>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </div>

                    {/* Notas y seguimiento rápido */}
                    <div className="rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/45 p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold tracking-wide text-[#733a22] uppercase">
                                Notas y seguimiento rápido
                            </span>
                            {notesFeedback && (
                                <span className="text-[11px] font-semibold text-[#733a22]">
                                    {notesFeedback}
                                </span>
                            )}
                        </div>

                        <textarea
                            rows={3}
                            value={notesDraft}
                            onChange={(e) => setNotesDraft(e.target.value)}
                            placeholder="Preferencias, tonos favoritos, fecha de seguimiento..."
                            className="w-full resize-y rounded-xl border border-[#e2c6bc] bg-[#ffffff] px-3 py-2 text-sm text-[#222222] placeholder-[#733a22]/45 outline-none transition focus:border-[#a86d43]"
                        />

                        <div className="flex justify-end">
                            <button
                                type="button"
                                onClick={handleSaveQuickNotes}
                                disabled={savingNotes}
                                className="cursor-pointer rounded-lg bg-[#733a22] px-3 py-1.5 text-xs font-semibold text-[#ffffff] transition hover:bg-[#a86d43] disabled:opacity-50"
                            >
                                {savingNotes ? "Guardando nota..." : "Guardar nota"}
                            </button>
                        </div>
                    </div>
                </div>

                {/* Pie de panel */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#e2c6bc] bg-[#f2f2f2]/65 px-5 py-3.5">
                    <div className="flex items-center gap-2">
                        {typeof onCreateOrderForCustomer === "function" && (
                            <button
                                type="button"
                                onClick={() => onCreateOrderForCustomer(customer)}
                                className="cursor-pointer rounded-xl border border-[#a86d43] bg-[#ffffff] px-3.5 py-2 text-xs font-semibold text-[#733a22] transition hover:bg-[#e2c6bc]/30 sm:text-sm"
                            >
                                + Registrar pedido
                            </button>
                        )}
                        {typeof onDelete === "function" && (
                            <button
                                type="button"
                                onClick={() => onDelete(customer)}
                                className="cursor-pointer rounded-xl border border-rose-200 bg-[#ffffff] px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 sm:text-sm"
                            >
                                Eliminar
                            </button>
                        )}
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="cursor-pointer rounded-xl border border-[#e2c6bc] bg-[#ffffff] px-4 py-2 text-xs font-semibold text-[#733a22] transition hover:bg-[#e2c6bc]/30 sm:text-sm"
                        >
                            Cerrar
                        </button>
                        <button
                            type="button"
                            onClick={() => onEdit(customer)}
                            className="cursor-pointer rounded-xl bg-linear-to-r from-[#a86d43] to-[#733a22] px-4 py-2 text-xs font-semibold text-[#ffffff] shadow-xs transition hover:opacity-95 sm:text-sm"
                        >
                            Editar cliente
                        </button>
                    </div>
                </div>
            </aside>
        </div>
    )
}
import { useCallback, useEffect, useMemo, useState } from "react"
import { supabaseRest } from "../lib/supabaseApi"
import { createOrder, getOrders, updateOrderStatus } from "../services/ordersService"

const EMPTY_LABEL = "No proporciona"

const formatCOP = (value) =>
    new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0,
    }).format(Number.isFinite(Number(value)) ? Number(value) : 0)

const ORDER_STATUSES = [
    { value: "Pendiente", label: "Pendiente" },
    { value: "Pagado", label: "Pagado" },
    { value: "Enviado", label: "Enviado" },
    { value: "Entregado", label: "Entregado" },
    { value: "Cancelado", label: "Cancelado" },
]

const CHANNELS = ["WhatsApp", "Instagram", "Facebook", "TikTok"]

const PAYMENT_METHODS = [
    "Transferencia",
    "Nequi",
    "Bancolombia",
    "Daviplata",
    "Sistecredito",
    "Contraentrega",
    "TarjetaCredito",
    "PSE",
    "Efecty",
    "PayPal",
]

function formatProductLabel(product) {
    if (!product) return ""
    const base = product.name || "Producto"
    const variant = product.variant_name ? ` - ${product.variant_name}` : ""
    return `${base}${variant}`
}

function normalizeDoc(value) {
    const cleaned = String(value || "").trim()
    if (!cleaned || cleaned.toLowerCase() === EMPTY_LABEL.toLowerCase()) return null
    return cleaned
}

function toStoredText(value) {
    const cleaned = String(value || "").trim()
    return cleaned === "" ? EMPTY_LABEL : cleaned
}

export default function OrdersPage({ preselectedCustomer, onClearPreselectedCustomer }) {
    const [orders, setOrders] = useState([])
    const [customers, setCustomers] = useState([])
    const [products, setProducts] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")

    const [search, setSearch] = useState("")
    const [statusFilter, setStatusFilter] = useState("ALL")

    // Modal nuevo pedido
    const [isCreateOpen, setIsCreateOpen] = useState(false)
    const [customerInput, setCustomerInput] = useState("")
    const [selectedCustomer, setSelectedCustomer] = useState(null)

    // Datos extra opcionales si el cliente no existe y se crea al guardar
    const [showNewCustomerFields, setShowNewCustomerFields] = useState(false)
    const [newCustomerDoc, setNewCustomerDoc] = useState("")
    const [newCustomerPhone, setNewCustomerPhone] = useState("")
    const [newCustomerCity, setNewCustomerCity] = useState("")
    const [newCustomerAddress, setNewCustomerAddress] = useState("")

    // Ítems del pedido (obligatorio al menos 1)
    const [selectedProductId, setSelectedProductId] = useState("")
    const [itemQty, setItemQty] = useState(1)
    const [orderItemsDraft, setOrderItemsDraft] = useState([])

    // Campos del pedido
    const [orderDate, setOrderDate] = useState(() => new Date().toISOString().slice(0, 10))
    const [channel, setChannel] = useState("WhatsApp")
    const [paymentMethod, setPaymentMethod] = useState("Transferencia")
    const [status, setStatus] = useState("Pagado")
    const [totalOverride, setTotalOverride] = useState("")
    const [notes, setNotes] = useState("")
    const [saving, setSaving] = useState(false)
    const [formError, setFormError] = useState("")

    const loadData = useCallback(async () => {
        setLoading(true)
        setError("")
        try {
            const [ordersData, customersRes, productsRes] = await Promise.all([
                getOrders(),
                supabaseRest.get("/customers", {
                    params: {
                        select: "id,full_name,document_id,phone,city,address",
                        order: "full_name.asc",
                    },
                }),
                supabaseRest.get("/products", {
                    params: {
                        select: "id,name,variant_name,sku,stock_qty,unit_cost,unit_price,active",
                        active: "eq.true",
                        order: "name.asc",
                    },
                }),
            ])
            setOrders(Array.isArray(ordersData) ? ordersData : [])
            setCustomers(Array.isArray(customersRes.data) ? customersRes.data : [])
            const loadedProducts = Array.isArray(productsRes.data) ? productsRes.data : []
            setProducts(loadedProducts)
            if (loadedProducts.length > 0) {
                setSelectedProductId((prev) => prev || loadedProducts[0].id)
            }
        } catch (err) {
            setError(
                err?.response?.data?.message ||
                err?.message ||
                "No se pudieron cargar los pedidos."
            )
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        loadData()
    }, [loadData])

    useEffect(() => {
        if (preselectedCustomer?.id) {
            setSelectedCustomer(preselectedCustomer)
            setCustomerInput(preselectedCustomer.full_name || "")
            setShowNewCustomerFields(false)
            setIsCreateOpen(true)
            if (typeof onClearPreselectedCustomer === "function") {
                onClearPreselectedCustomer()
            }
        }
    }, [preselectedCustomer, onClearPreselectedCustomer])

    const resetOrderForm = () => {
        setFormError("")
        setCustomerInput("")
        setSelectedCustomer(null)
        setShowNewCustomerFields(false)
        setNewCustomerDoc("")
        setNewCustomerPhone("")
        setNewCustomerCity("")
        setNewCustomerAddress("")
        setSelectedProductId(products[0]?.id || "")
        setItemQty(1)
        setOrderItemsDraft([])
        setOrderDate(new Date().toISOString().slice(0, 10))
        setChannel("WhatsApp")
        setPaymentMethod("Transferencia")
        setStatus("Pagado")
        setTotalOverride("")
        setNotes("")
    }

    const itemsSubtotal = useMemo(
        () =>
            orderItemsDraft.reduce(
                (acc, line) => acc + Number(line.quantity || 0) * Number(line.unit_price || 0),
                0
            ),
        [orderItemsDraft]
    )

    const effectiveTotal = useMemo(() => {
        if (totalOverride !== "" && Number.isFinite(Number(totalOverride))) {
            return Number(totalOverride)
        }
        return itemsSubtotal
    }, [totalOverride, itemsSubtotal])

    const handleAddItem = () => {
        const qty = Number(itemQty || 0)
        if (!selectedProductId || qty <= 0) return

        const product = products.find((p) => p.id === selectedProductId)
        if (!product) return

        setOrderItemsDraft((prev) => {
            const idx = prev.findIndex((item) => item.product_id === product.id)
            if (idx >= 0) {
                const updated = [...prev]
                updated[idx] = {
                    ...updated[idx],
                    quantity: Number(updated[idx].quantity) + qty,
                }
                return updated
            }
            return [
                ...prev,
                {
                    product_id: product.id,
                    label: formatProductLabel(product),
                    quantity: qty,
                    unit_price: Number(product.unit_price ?? 0),
                    unit_cost: Number(product.unit_cost ?? 0),
                },
            ]
        })
        setItemQty(1)
    }

    const handleRemoveItem = (productId) => {
        setOrderItemsDraft((prev) => prev.filter((item) => item.product_id !== productId))
    }

    const matchingCustomers = useMemo(() => {
        const q = customerInput.trim().toLowerCase()
        if (!q) return customers.slice(0, 8)
        return customers
            .filter((c) =>
                [c.full_name, c.document_id, c.phone, c.city]
                    .filter(Boolean)
                    .join(" ")
                    .toLowerCase()
                    .includes(q)
            )
            .slice(0, 8)
    }, [customers, customerInput])

    const exactNameMatch = useMemo(() => {
        const q = customerInput.trim().toLowerCase()
        if (!q) return null
        return (
            customers.find(
                (c) => String(c.full_name || "").trim().toLowerCase() === q
            ) || null
        )
    }, [customers, customerInput])

    const filteredOrders = useMemo(() => {
        const q = search.trim().toLowerCase()
        return orders.filter((order) => {
            if (statusFilter !== "ALL" && String(order.status || "") !== statusFilter) {
                return false
            }
            if (!q) return true
            const haystack = [
                order.customers?.full_name,
                order.customers?.phone,
                order.customers?.city,
                order.wc_order_number,
                order.external_ref,
                order.notes,
                order.payment_method,
                order.channel,
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase()
            return haystack.includes(q)
        })
    }, [orders, search, statusFilter])

    const handleStatusChange = async (orderId, nextStatus) => {
        setOrders((prev) =>
            prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
        )
        try {
            await updateOrderStatus(orderId, nextStatus)
        } catch {
            loadData()
        }
    }

    const resolveOrCreateCustomer = async () => {
        if (selectedCustomer?.id) return selectedCustomer
        if (exactNameMatch?.id) return exactNameMatch

        const cleanName = customerInput.trim()
        if (!cleanName) {
            throw new Error("Escribe o selecciona el nombre del cliente.")
        }

        const docClean = normalizeDoc(newCustomerDoc)
        if (docClean) {
            const { data: existingByDoc } = await supabaseRest.get("/customers", {
                params: {
                    select: "id,full_name,document_id,phone,city,address",
                    document_id: `eq.${docClean}`,
                    limit: 1,
                },
            })
            if (Array.isArray(existingByDoc) && existingByDoc[0]?.id) {
                return existingByDoc[0]
            }
        }

        const { data: createdData } = await supabaseRest.post(
            "/customers",
            {
                full_name: cleanName,
                document_id: docClean,
                phone: toStoredText(newCustomerPhone),
                email: EMPTY_LABEL,
                city: toStoredText(newCustomerCity),
                address: toStoredText(newCustomerAddress),
                notes: EMPTY_LABEL,
            },
            { headers: { Prefer: "return=representation" } }
        )

        const createdCustomer = Array.isArray(createdData) ? createdData[0] : createdData
        if (!createdCustomer?.id) {
            throw new Error("No se pudo crear el cliente automáticamente.")
        }
        return createdCustomer
    }

    const handleSubmitOrder = async (e) => {
        e.preventDefault()
        setFormError("")

        if (orderItemsDraft.length === 0) {
            setFormError("Agrega al menos un producto al pedido antes de guardar.")
            return
        }

        setSaving(true)
        try {
            const customerRecord = await resolveOrCreateCustomer()

            const summaryNotes =
                notes.trim() ||
                orderItemsDraft.map((i) => `${i.quantity}× ${i.label}`).join(", ")

            const createdOrder = await createOrder({
                customer_id: customerRecord.id,
                order_date: orderDate || new Date().toISOString().slice(0, 10),
                channel,
                payment_method: paymentMethod,
                total_amount: Number(effectiveTotal || 0),
                status,
                notes: summaryNotes,
            })

            const orderId = Array.isArray(createdOrder)
                ? createdOrder[0]?.id
                : createdOrder?.id

            if (!orderId) {
                throw new Error("Se creó el pedido pero no se obtuvo su ID para guardar los ítems.")
            }

            const itemsPayload = orderItemsDraft.map((item) => ({
                order_id: orderId,
                product_id: item.product_id,
                quantity: Number(item.quantity),
                unit_price: Number(item.unit_price),
                unit_cost: Number(item.unit_cost),
            }))

            await supabaseRest.post("/order_items", itemsPayload, {
                headers: { Prefer: "return=representation" },
            })

            setIsCreateOpen(false)
            resetOrderForm()
            await loadData()
        } catch (err) {
            setFormError(
                err?.response?.data?.message ||
                err?.message ||
                "No se pudo guardar el pedido."
            )
        } finally {
            setSaving(false)
        }
    }

    const hasTypedNewCustomer =
        !selectedCustomer?.id && !exactNameMatch?.id && customerInput.trim().length > 0

    return (
        <section className="space-y-5 text-[#222222]">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2.5">
                    <p className="text-xs text-[#733a22]/85 sm:text-sm">
                        Cada pedido exige cliente, al menos un producto y valores estándar por defecto.
                    </p>
                    <span className="rounded-full bg-[#e2c6bc]/45 px-2.5 py-0.5 text-xs font-semibold text-[#733a22]">
                        {filteredOrders.length} pedidos
                    </span>
                </div>

                <button
                    type="button"
                    onClick={() => {
                        resetOrderForm()
                        setIsCreateOpen(true)
                    }}
                    className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-linear-to-r from-[#a86d43] to-[#733a22] px-4 py-2.5 text-sm font-semibold text-[#ffffff] shadow-sm transition hover:opacity-95"
                >
                    <span>+</span>
                    <span>Nuevo pedido</span>
                </button>
            </div>

            {/* Filtros */}
            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-4 shadow-xs sm:grid-cols-12">
                <div className="sm:col-span-8">
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Buscar por cliente, teléfono, ciudad, referencia o producto..."
                        className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/65 px-3.5 py-2.5 text-sm outline-none focus:border-[#a86d43] focus:bg-[#ffffff]"
                    />
                </div>
                <div className="sm:col-span-4">
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="w-full cursor-pointer rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/65 px-3 py-2.5 text-sm outline-none focus:border-[#a86d43] focus:bg-[#ffffff]"
                    >
                        <option value="ALL">Todos los estados</option>
                        {ORDER_STATUSES.map((st) => (
                            <option key={st.value} value={st.value}>
                                {st.label}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {/* Tabla de pedidos */}
            <div className="overflow-hidden rounded-2xl border border-[#e2c6bc] bg-[#ffffff] shadow-xs">
                {loading ? (
                    <div className="space-y-3 p-5">
                        {Array.from({ length: 5 }).map((_, i) => (
                            <div key={i} className="h-14 animate-pulse rounded-xl bg-[#f2f2f2]" />
                        ))}
                    </div>
                ) : filteredOrders.length === 0 ? (
                    <div className="px-6 py-12 text-center text-sm text-[#733a22]/80">
                        No hay pedidos que coincidan con los filtros actuales.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-sm">
                            <thead>
                                <tr className="border-b border-[#e2c6bc] bg-[#f2f2f2]/75 text-xs font-semibold tracking-wide text-[#733a22] uppercase">
                                    <th className="px-4 py-3.5">Fecha</th>
                                    <th className="px-4 py-3.5">Cliente</th>
                                    <th className="px-4 py-3.5">Detalle / Productos</th>
                                    <th className="px-4 py-3.5">Total</th>
                                    <th className="px-4 py-3.5">Estado</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#e2c6bc]/55">
                                {filteredOrders.map((order) => (
                                    <tr key={order.id} className="hover:bg-[#e2c6bc]/15">
                                        <td className="px-4 py-3.5 text-xs font-medium whitespace-nowrap">
                                            {order.order_date || String(order.created_at || "").slice(0, 10)}
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <p className="font-semibold text-[#222222]">
                                                {order.customers?.full_name || "Cliente sin asignar"}
                                            </p>
                                            <p className="text-xs text-[#733a22]/80">
                                                {order.customers?.phone || "Sin teléfono"} •{" "}
                                                {order.customers?.city || "Sin ciudad"} • {order.channel}
                                            </p>
                                        </td>
                                        <td className="max-w-xs px-4 py-3.5 text-xs text-[#222222]/85">
                                            <p className="line-clamp-2">
                                                {order.notes || order.external_ref || "Sin notas"}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3.5 font-bold whitespace-nowrap text-[#222222]">
                                            {formatCOP(order.total_amount)}
                                        </td>
                                        <td className="px-4 py-3.5 whitespace-nowrap">
                                            <select
                                                value={String(order.status || "Pagado")}
                                                onChange={(e) => handleStatusChange(order.id, e.target.value)}
                                                className="cursor-pointer rounded-lg border border-[#e2c6bc] bg-[#f2f2f2]/70 px-2.5 py-1 text-xs font-semibold text-[#733a22] outline-none"
                                            >
                                                {ORDER_STATUSES.map((st) => (
                                                    <option key={st.value} value={st.value}>
                                                        {st.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Modal crear pedido */}
            {isCreateOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#222222]/45 p-4 backdrop-blur-[1px]">
                    <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#e2c6bc] bg-[#ffffff] shadow-2xl">
                        <div className="flex items-center justify-between border-b border-[#e2c6bc] bg-[#f2f2f2]/70 px-5 py-4">
                            <div>
                                <h2 className="text-lg font-bold text-[#222222]">Registrar pedido</h2>
                                <p className="text-xs text-[#733a22]/80">
                                    Obligatorio: cliente (existente o nuevo) y al menos 1 producto.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsCreateOpen(false)}
                                className="cursor-pointer rounded-xl border border-[#e2c6bc] bg-[#ffffff] px-2.5 py-1.5 text-xs font-bold text-[#733a22]"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSubmitOrder} className="space-y-4 overflow-y-auto p-5">
                            {formError && (
                                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                                    {formError}
                                </div>
                            )}

                            {/* 1. Cliente */}
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-[#222222]">
                                    Cliente (buscar o crear si no existe) <span className="text-[#a86d43]">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={customerInput}
                                    onChange={(e) => {
                                        setCustomerInput(e.target.value)
                                        setSelectedCustomer(null)
                                    }}
                                    placeholder="Ej. Milena Vélez, cédula o nombre nuevo..."
                                    className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#a86d43] focus:bg-[#ffffff]"
                                />

                                {selectedCustomer ? (
                                    <div className="mt-2 flex items-center justify-between rounded-xl border border-[#a86d43]/50 bg-[#e2c6bc]/25 px-3 py-2 text-xs">
                                        <div>
                                            <p className="font-bold text-[#222222]">
                                                Cliente vinculado: {selectedCustomer.full_name}
                                            </p>
                                            <p className="text-[#733a22]">
                                                CC: {selectedCustomer.document_id || "Sin cédula"} •{" "}
                                                {selectedCustomer.phone || "Sin teléfono"}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSelectedCustomer(null)
                                                setCustomerInput("")
                                            }}
                                            className="cursor-pointer font-semibold text-[#733a22] underline"
                                        >
                                            Cambiar
                                        </button>
                                    </div>
                                ) : (
                                    <>
                                        {matchingCustomers.length > 0 && (
                                            <div className="mt-1.5 max-h-28 divide-y divide-[#e2c6bc]/40 overflow-y-auto rounded-xl border border-[#e2c6bc]/80">
                                                {matchingCustomers.map((c) => (
                                                    <button
                                                        key={c.id}
                                                        type="button"
                                                        onClick={() => {
                                                            setSelectedCustomer(c)
                                                            setCustomerInput(c.full_name)
                                                            setShowNewCustomerFields(false)
                                                        }}
                                                        className="flex w-full cursor-pointer items-center justify-between px-3 py-2 text-left text-xs hover:bg-[#e2c6bc]/25"
                                                    >
                                                        <span className="font-semibold text-[#222222]">{c.full_name}</span>
                                                        <span className="text-[#733a22]/80">
                                                            {c.document_id || c.phone || c.city || ""}
                                                        </span>
                                                    </button>
                                                ))}
                                            </div>
                                        )}

                                        {hasTypedNewCustomer && (
                                            <div className="mt-2 rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/55 p-3 text-xs">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="font-semibold text-[#733a22]">
                                                        Se creará &ldquo;{customerInput.trim()}&rdquo; al guardar.
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowNewCustomerFields((prev) => !prev)}
                                                        className="cursor-pointer font-semibold text-[#a86d43] underline"
                                                    >
                                                        {showNewCustomerFields ? "Ocultar datos extra" : "+ Datos opcionales"}
                                                    </button>
                                                </div>

                                                {showNewCustomerFields && (
                                                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                                        <input
                                                            type="text"
                                                            value={newCustomerDoc}
                                                            onChange={(e) => setNewCustomerDoc(e.target.value)}
                                                            placeholder="Cédula (opcional)"
                                                            className="rounded-lg border border-[#e2c6bc] bg-white px-2.5 py-1.5 text-xs"
                                                        />
                                                        <input
                                                            type="text"
                                                            value={newCustomerPhone}
                                                            onChange={(e) => setNewCustomerPhone(e.target.value)}
                                                            placeholder="Celular / WhatsApp"
                                                            className="rounded-lg border border-[#e2c6bc] bg-white px-2.5 py-1.5 text-xs"
                                                        />
                                                        <input
                                                            type="text"
                                                            value={newCustomerCity}
                                                            onChange={(e) => setNewCustomerCity(e.target.value)}
                                                            placeholder="Ciudad"
                                                            className="rounded-lg border border-[#e2c6bc] bg-white px-2.5 py-1.5 text-xs"
                                                        />
                                                        <input
                                                            type="text"
                                                            value={newCustomerAddress}
                                                            onChange={(e) => setNewCustomerAddress(e.target.value)}
                                                            placeholder="Dirección"
                                                            className="rounded-lg border border-[#e2c6bc] bg-white px-2.5 py-1.5 text-xs"
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>

                            {/* 2. Ítems del pedido (obligatorio) */}
                            <div className="rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/45 p-3.5">
                                <label className="mb-2 block text-xs font-semibold text-[#222222]">
                                    Productos del pedido (order_items) <span className="text-[#a86d43]">*</span>
                                </label>

                                <div className="flex flex-col gap-2 sm:flex-row">
                                    <select
                                        value={selectedProductId}
                                        onChange={(e) => setSelectedProductId(e.target.value)}
                                        className="flex-1 rounded-xl border border-[#e2c6bc] bg-white px-3 py-2 text-xs outline-none"
                                    >
                                        {products.map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {formatProductLabel(p)} ({formatCOP(p.unit_price)})
                                            </option>
                                        ))}
                                    </select>
                                    <input
                                        type="number"
                                        min="1"
                                        value={itemQty}
                                        onChange={(e) => setItemQty(e.target.value)}
                                        className="w-20 rounded-xl border border-[#e2c6bc] bg-white px-2.5 py-2 text-xs outline-none"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleAddItem}
                                        className="cursor-pointer rounded-xl bg-[#a86d43] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#733a22]"
                                    >
                                        + Agregar
                                    </button>
                                </div>

                                {orderItemsDraft.length === 0 ? (
                                    <p className="mt-2.5 text-xs text-[#733a22]/80">
                                        Aún no has agregado productos. Agrega al menos uno para guardar.
                                    </p>
                                ) : (
                                    <div className="mt-3 divide-y divide-[#e2c6bc]/60 rounded-xl border border-[#e2c6bc] bg-white">
                                        {orderItemsDraft.map((item) => (
                                            <div
                                                key={item.product_id}
                                                className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                                            >
                                                <div>
                                                    <p className="font-semibold text-[#222222]">
                                                        {item.quantity}× {item.label}
                                                    </p>
                                                    <p className="text-[#733a22]/80">
                                                        Unitario: {formatCOP(item.unit_price)} • Subtotal:{" "}
                                                        {formatCOP(item.quantity * item.unit_price)}
                                                    </p>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveItem(item.product_id)}
                                                    className="cursor-pointer font-semibold text-red-600 hover:underline"
                                                >
                                                    Quitar
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* 3. Datos obvios por defecto */}
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <div>
                                    <label className="mb-1 block text-xs font-semibold">Fecha</label>
                                    <input
                                        type="date"
                                        value={orderDate}
                                        onChange={(e) => setOrderDate(e.target.value)}
                                        className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-semibold">Canal</label>
                                    <select
                                        value={channel}
                                        onChange={(e) => setChannel(e.target.value)}
                                        className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                                    >
                                        {CHANNELS.map((ch) => (
                                            <option key={ch} value={ch}>
                                                {ch}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-semibold">Estado</label>
                                    <select
                                        value={status}
                                        onChange={(e) => setStatus(e.target.value)}
                                        className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                                    >
                                        {ORDER_STATUSES.map((st) => (
                                            <option key={st.value} value={st.value}>
                                                {st.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-xs font-semibold">Método de pago</label>
                                    <select
                                        value={paymentMethod}
                                        onChange={(e) => setPaymentMethod(e.target.value)}
                                        className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                                    >
                                        {PAYMENT_METHODS.map((pm) => (
                                            <option key={pm} value={pm}>
                                                {pm}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-semibold">
                                        Total a cobrar (subtotal ítems: {formatCOP(itemsSubtotal)})
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        value={totalOverride}
                                        onChange={(e) => setTotalOverride(e.target.value)}
                                        placeholder={String(itemsSubtotal)}
                                        className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold">Notas (opcional)</label>
                                <textarea
                                    rows={2}
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    placeholder="Si lo dejas vacío, se genera automáticamente con los productos..."
                                    className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                                />
                            </div>

                            <div className="flex items-center justify-between border-t border-[#e2c6bc]/70 pt-3">
                                <span className="text-sm font-bold text-[#222222]">
                                    Total: {formatCOP(effectiveTotal)}
                                </span>
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setIsCreateOpen(false)}
                                        className="cursor-pointer rounded-xl border border-[#e2c6bc] px-4 py-2 text-xs font-semibold text-[#733a22]"
                                    >
                                        Cancelar
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className="cursor-pointer rounded-xl bg-linear-to-r from-[#a86d43] to-[#733a22] px-4 py-2 text-xs font-semibold text-white"
                                    >
                                        {saving ? "Guardando..." : "Guardar pedido"}
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </section>
    )
}
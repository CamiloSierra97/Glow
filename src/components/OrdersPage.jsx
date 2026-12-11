import { useCallback, useEffect, useMemo, useState } from "react"
import { supabaseRest } from "../lib/supabaseApi"
import { calculateOrderFinancials, EPAYCO_METHODS } from "../lib/paymentRules"
import { createOrder, deleteOrder, getOrders, updateOrderStatus } from "../services/ordersService"
import ConfirmDeleteModal from "./ConfirmDeleteModal"
import { settleOrdersPayout } from "../services/cashInflowsService"
import { updateProductStock } from "../services/inventoryService"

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

const CHANNELS = ["WhatsApp", "Instagram", "Facebook", "TikTok", "Página Web"]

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

const SELECT_CLASS =
    "h-10 w-full cursor-pointer rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/65 px-3 text-xs font-medium text-[#222222] outline-none transition focus:border-[#a86d43] focus:bg-[#ffffff]"

const DATE_INPUT_CLASS =
    "h-10 rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/65 px-2.5 text-xs text-[#222222] outline-none transition focus:border-[#a86d43] focus:bg-[#ffffff]"

export default function OrdersPage({ preselectedCustomer }) {
    const [orders, setOrders] = useState([])
    const [customers, setCustomers] = useState([])
    const [products, setProducts] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")

    const [search, setSearch] = useState("")
    const [statusFilter, setStatusFilter] = useState("ALL")
    const [payoutFilter, setPayoutFilter] = useState("ALL")
    const [dateFrom, setDateFrom] = useState("")
    const [dateTo, setDateTo] = useState("")
    const [paymentFilter, setPaymentFilter] = useState("ALL")
    const [channelFilter, setChannelFilter] = useState("ALL")
    const [cityFilter, setCityFilter] = useState("ALL")

    // Modal nuevo pedido (inicializado desde preselectedCustomer vía key en App.jsx)
    const [isCreateOpen, setIsCreateOpen] = useState(() => Boolean(preselectedCustomer?.id))
    const [customerInput, setCustomerInput] = useState(() => preselectedCustomer?.full_name || "")
    const [selectedCustomer, setSelectedCustomer] = useState(() => preselectedCustomer || null)

    const [showNewCustomerFields, setShowNewCustomerFields] = useState(false)
    const [newCustomerDoc, setNewCustomerDoc] = useState("")
    const [newCustomerPhone, setNewCustomerPhone] = useState("")
    const [newCustomerCity, setNewCustomerCity] = useState("")
    const [newCustomerAddress, setNewCustomerAddress] = useState("")

    const [selectedProductId, setSelectedProductId] = useState("")
    const [itemQty, setItemQty] = useState(1)
    const [orderItemsDraft, setOrderItemsDraft] = useState([])

    const [orderDate, setOrderDate] = useState(() => new Date().toISOString().slice(0, 10))
    const [channel, setChannel] = useState("WhatsApp")
    const [paymentMethod, setPaymentMethod] = useState("Transferencia")
    const [status, setStatus] = useState("Pagado")
    const [totalOverride, setTotalOverride] = useState("")
    const [notes, setNotes] = useState("")
    const [saving, setSaving] = useState(false)
    const [formError, setFormError] = useState("")

    // Modal conciliar desembolso -> cash_inflows
    const [isSettleOpen, setIsSettleOpen] = useState(false)
    const [settleGateway, setSettleGateway] = useState("Sistecredito")
    const [selectedOrderIdsToSettle, setSelectedOrderIdsToSettle] = useState([])
    const [settleDate, setSettleDate] = useState(() => new Date().toISOString().slice(0, 10))
    const [settleAmountOverride, setSettleAmountOverride] = useState("")
    const [settleReason, setSettleReason] = useState("")
    const [settling, setSettling] = useState(false)
    const [settleError, setSettleError] = useState("")

    const loadData = useCallback(async ({ showSpinner = false } = {}) => {
        if (showSpinner) {
            setLoading(true)
        }
        setError("")
        try {
            const [ordersData, customersRes, productsRes] = await Promise.all([
                getOrders(),
                supabaseRest.get("/customers", {
                    params: {
                        select: "id,full_name,document_id,phone,city,address",
                        deleted: "eq.false",
                        order: "full_name.asc",
                    },
                }),
                supabaseRest.get("/products", {
                    params: {
                        select: "id,name,variant_name,sku,stock_qty,unit_cost,unit_price,active",
                        active: "eq.true",
                        deleted: "eq.false",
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
        let cancelled = false

        Promise.all([
            getOrders(),
            supabaseRest.get("/customers", {
                params: {
                    select: "id,full_name,document_id,phone,city,address",
                    deleted: "eq.false",
                    order: "full_name.asc",
                },
            }),
            supabaseRest.get("/products", {
                params: {
                    select: "id,name,variant_name,sku,stock_qty,unit_cost,unit_price,active",
                    active: "eq.true",
                    deleted: "eq.false",
                    order: "name.asc",
                },
            }),
        ])
            .then(([ordersData, customersRes, productsRes]) => {
                if (cancelled) return
                setOrders(Array.isArray(ordersData) ? ordersData : [])
                setCustomers(Array.isArray(customersRes.data) ? customersRes.data : [])
                const loadedProducts = Array.isArray(productsRes.data) ? productsRes.data : []
                setProducts(loadedProducts)
                if (loadedProducts.length > 0) {
                    setSelectedProductId((prev) => prev || loadedProducts[0].id)
                }
            })
            .catch((err) => {
                if (cancelled) return
                setError(
                    err?.response?.data?.message ||
                    err?.message ||
                    "No se pudieron cargar los pedidos."
                )
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false)
                }
            })

        return () => {
            cancelled = true
        }
    }, [])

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

    const draftFinancials = useMemo(
        () =>
            calculateOrderFinancials({
                totalAmount: effectiveTotal,
                paymentMethod,
                orderDate,
                status,
            }),
        [effectiveTotal, paymentMethod, orderDate, status]
    )

    const kpis = useMemo(() => {
        return orders.reduce(
            (acc, o) => {
                if (o.status === "Cancelado") return acc
                const gross = Number(o.total_amount ?? 0)
                const fee = Number(o.gateway_fee ?? 0)
                const net = Number(o.net_amount ?? gross - fee)

                acc.totalGross += gross
                acc.totalFees += fee
                if (o.payout_status === "Por cobrar") {
                    acc.receivableNet += net
                    acc.receivableCount += 1
                } else if (o.payout_status === "Recibido") {
                    acc.receivedNet += net
                }
                return acc
            },
            {
                totalGross: 0,
                totalFees: 0,
                receivableNet: 0,
                receivableCount: 0,
                receivedNet: 0,
            }
        )
    }, [orders])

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

    const availableCities = useMemo(
        () =>
            Array.from(
                new Set(
                    orders
                        .map((order) => String(order.customers?.city || "").trim())
                        .filter(
                            (city) =>
                                city &&
                                city.toLowerCase() !== EMPTY_LABEL.toLowerCase()
                        )
                )
            ).sort((a, b) => a.localeCompare(b, "es")),
        [orders]
    )

    const filteredOrders = useMemo(() => {
        const q = search.trim().toLowerCase()
        return orders.filter((order) => {
            if (statusFilter !== "ALL" && String(order.status || "") !== statusFilter) {
                return false
            }
            if (payoutFilter !== "ALL" && String(order.payout_status || "") !== payoutFilter) {
                return false
            }
            if (
                paymentFilter !== "ALL" &&
                String(order.payment_method || "") !== paymentFilter
            ) {
                return false
            }
            if (channelFilter !== "ALL" && String(order.channel || "") !== channelFilter) {
                return false
            }
            if (
                cityFilter !== "ALL" &&
                String(order.customers?.city || "").trim().toLowerCase() !==
                cityFilter.toLowerCase()
            ) {
                return false
            }
            const orderIsoDate = String(
                order.order_date || String(order.created_at || "").slice(0, 10)
            ).slice(0, 10)
            if ((dateFrom || dateTo) && !orderIsoDate) {
                return false
            }
            if (dateFrom && orderIsoDate < dateFrom) {
                return false
            }
            if (dateTo && orderIsoDate > dateTo) {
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
                order.payout_status,
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase()
            return haystack.includes(q)
        })
    }, [
        orders,
        search,
        statusFilter,
        payoutFilter,
        paymentFilter,
        channelFilter,
        cityFilter,
        dateFrom,
        dateTo,
    ])

    const filteredNetSum = useMemo(
        () =>
            filteredOrders.reduce((acc, o) => {
                if (o.status === "Cancelado") return acc
                const gross = Number(o.total_amount ?? 0)
                const fee = Number(o.gateway_fee ?? 0)
                return acc + Number(o.net_amount ?? gross - fee)
            }, 0),
        [filteredOrders]
    )

    const hasActiveFilters = Boolean(
        search.trim() ||
        statusFilter !== "ALL" ||
        payoutFilter !== "ALL" ||
        paymentFilter !== "ALL" ||
        channelFilter !== "ALL" ||
        cityFilter !== "ALL" ||
        dateFrom ||
        dateTo
    )

    const clearFilters = () => {
        setSearch("")
        setStatusFilter("ALL")
        setPayoutFilter("ALL")
        setPaymentFilter("ALL")
        setChannelFilter("ALL")
        setCityFilter("ALL")
        setDateFrom("")
        setDateTo("")
    }

    const [orderToDelete, setOrderToDelete] = useState(null)
    const [deletingOrder, setDeletingOrder] = useState(false)

    const handleStatusChange = async (orderId, nextStatus) => {
        const prevOrder = orders.find((o) => o.id === orderId)
        const wasCancelled = prevOrder?.status === "Cancelado"
        const isBecomingCancelled = nextStatus === "Cancelado" && !wasCancelled

        setError("")
        setOrders((prev) =>
            prev.map((o) =>
                o.id === orderId
                    ? {
                        ...o,
                        status: nextStatus,
                        ...(nextStatus === "Cancelado" ? { payout_status: "No aplica" } : {}),
                    }
                    : o
            )
        )

        try {
            await updateOrderStatus(orderId, nextStatus)

            if (isBecomingCancelled) {
                const { data: itemsData } = await supabaseRest.get("/order_items", {
                    params: {
                        select: "product_id,quantity",
                        order_id: `eq.${orderId}`,
                    },
                })
                const items = Array.isArray(itemsData) ? itemsData : []

                for (const item of items) {
                    if (!item.product_id || !Number(item.quantity)) continue
                    const prod = products.find((p) => p.id === item.product_id)
                    if (!prod) continue
                    const restoredQty = Number(prod.stock_qty ?? 0) + Number(item.quantity)
                    await updateProductStock(item.product_id, restoredQty)
                }

                await loadData()
            }
        } catch (err) {
            setError(
                err?.response?.data?.message ||
                err?.message ||
                "No se pudo actualizar el estado del pedido."
            )
            await loadData()
        }
    }

    const handleConfirmDeleteOrder = async () => {
        if (!orderToDelete?.id || deletingOrder) return
        setDeletingOrder(true)
        setError("")
        try {
            await deleteOrder(orderToDelete.id)
            setOrders((prev) => prev.filter((o) => o.id !== orderToDelete.id))
            setSelectedOrderIdsToSettle((prev) => prev.filter((id) => id !== orderToDelete.id))
            setOrderToDelete(null)
        } catch (err) {
            setError(
                err?.response?.data?.message ||
                err?.message ||
                "No se pudo marcar el pedido como eliminado."
            )
        } finally {
            setDeletingOrder(false)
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
                    deleted: "eq.false",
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

        const qtyByProduct = new Map()
        for (const item of orderItemsDraft) {
            const qty = Number(item.quantity || 0)
            if (!item.product_id || qty <= 0) {
                setFormError("Revisa las cantidades de los productos en el pedido.")
                return
            }
            qtyByProduct.set(item.product_id, (qtyByProduct.get(item.product_id) || 0) + qty)
        }

        for (const [productId, requestedQty] of qtyByProduct.entries()) {
            const prod = products.find((p) => p.id === productId)
            const available = Number(prod?.stock_qty ?? 0)
            if (prod && requestedQty > available) {
                setFormError(
                    `Stock insuficiente para "${prod.name}": solicitas ${requestedQty} y hay ${available} disponibles.`
                )
                return
            }
        }

        setSaving(true)
        let createdOrderId = null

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

            createdOrderId = Array.isArray(createdOrder)
                ? createdOrder[0]?.id
                : createdOrder?.id

            if (!createdOrderId) {
                throw new Error("Se creó el pedido pero no se obtuvo su ID para guardar los ítems.")
            }

            const itemsPayload = orderItemsDraft.map((item) => ({
                order_id: createdOrderId,
                product_id: item.product_id,
                quantity: Number(item.quantity),
                unit_price: Number(item.unit_price),
                unit_cost: Number(item.unit_cost),
            }))

            await supabaseRest.post("/order_items", itemsPayload, {
                headers: { Prefer: "return=representation" },
            })

            for (const [productId, requestedQty] of qtyByProduct.entries()) {
                const prod = products.find((p) => p.id === productId)
                const currentQty = Number(prod?.stock_qty ?? 0)
                const nextQty = Math.max(0, currentQty - requestedQty)
                await updateProductStock(productId, nextQty)
            }

            setIsCreateOpen(false)
            resetOrderForm()
            await loadData()
        } catch (err) {
            if (createdOrderId) {
                try {
                    await deleteOrder(createdOrderId)
                } catch {
                    // Evitar ocultar el error original si falla la limpieza
                }
            }
            setFormError(
                err?.response?.data?.message ||
                err?.message ||
                "No se pudo guardar el pedido."
            )
        } finally {
            setSaving(false)
        }
    }

    const pendingOrdersForGateway = useMemo(() => {
        return orders.filter((o) => {
            if (o.payout_status !== "Por cobrar" || o.status === "Cancelado") return false
            if (settleGateway === "ALL") return true
            if (settleGateway === "ePayco") return EPAYCO_METHODS.includes(o.payment_method)
            return o.payment_method === settleGateway
        })
    }, [orders, settleGateway])

    const selectedSettleOrders = useMemo(
        () => pendingOrdersForGateway.filter((o) => selectedOrderIdsToSettle.includes(o.id)),
        [pendingOrdersForGateway, selectedOrderIdsToSettle]
    )

    const suggestedSettleTotal = useMemo(
        () =>
            selectedSettleOrders.reduce(
                (acc, o) => acc + Number(o.net_amount ?? Number(o.total_amount || 0) - Number(o.gateway_fee || 0)),
                0
            ),
        [selectedSettleOrders]
    )

    const openSettleModal = () => {
        setSettleError("")
        setSettleGateway("Sistecredito")
        setSelectedOrderIdsToSettle([])
        setSettleDate(new Date().toISOString().slice(0, 10))
        setSettleAmountOverride("")
        setSettleReason("")
        setIsSettleOpen(true)
    }

    const toggleOrderToSettle = (orderId) => {
        setSelectedOrderIdsToSettle((prev) =>
            prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]
        )
    }

    const handleConfirmSettle = async (e) => {
        e.preventDefault()
        setSettleError("")

        if (selectedOrderIdsToSettle.length === 0) {
            setSettleError("Selecciona al menos un pedido por cobrar para conciliar.")
            return
        }

        const finalAmount =
            settleAmountOverride !== "" && Number.isFinite(Number(settleAmountOverride))
                ? Number(settleAmountOverride)
                : suggestedSettleTotal

        if (finalAmount <= 0) {
            setSettleError("El monto recibido debe ser mayor a $0.")
            return
        }

        const defaultReason = `Desembolso ${settleGateway === "ALL" ? "pasarela" : settleGateway} (${selectedOrderIdsToSettle.length} pedido${selectedOrderIdsToSettle.length > 1 ? "s" : ""})`

        setSettling(true)
        try {
            await settleOrdersPayout({
                orderIds: selectedOrderIdsToSettle,
                inflow_date: settleDate,
                amount: finalAmount,
                source_reason: settleReason.trim() || defaultReason,
            })
            setIsSettleOpen(false)
            await loadData()
        } catch (err) {
            setSettleError(
                err?.response?.data?.message ||
                err?.message ||
                "No se pudo registrar el abono."
            )
        } finally {
            setSettling(false)
        }
    }

    const hasTypedNewCustomer =
        !selectedCustomer?.id && !exactNameMatch?.id && customerInput.trim().length > 0

    return (
        <section className="space-y-5 text-[#222222]">
            {/* Resumen financiero de pedidos */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-4 shadow-xs">
                    <p className="text-[11px] font-semibold tracking-wide text-[#733a22] uppercase">
                        Ventas Brutas
                    </p>
                    <p className="mt-1 text-xl font-bold text-[#222222]">
                        {formatCOP(kpis.totalGross)}
                    </p>
                    <p className="mt-0.5 text-xs text-[#733a22]/80">Total facturado en pedidos</p>
                </div>

                <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-4 shadow-xs">
                    <p className="text-[11px] font-semibold tracking-wide text-[#733a22] uppercase">
                        Comisiones Pasarela
                    </p>
                    <p className="mt-1 text-xl font-bold text-[#a86d43]">
                        {formatCOP(kpis.totalFees)}
                    </p>
                    <p className="mt-0.5 text-xs text-[#733a22]/80">Sistecrédito 3% / ePayco</p>
                </div>

                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-xs">
                    <p className="text-[11px] font-semibold tracking-wide text-amber-800 uppercase">
                        Por Cobrar (En tránsito)
                    </p>
                    <p className="mt-1 text-xl font-bold text-amber-900">
                        {formatCOP(kpis.receivableNet)}
                    </p>
                    <p className="mt-0.5 text-xs text-amber-800/80">
                        {kpis.receivableCount} pedidos pendientes de abono
                    </p>
                </div>

                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-xs">
                    <p className="text-[11px] font-semibold tracking-wide text-emerald-800 uppercase">
                        Neto Recibido en Caja
                    </p>
                    <p className="mt-1 text-xl font-bold text-emerald-900">
                        {formatCOP(kpis.receivedNet)}
                    </p>
                    <p className="mt-0.5 text-xs text-emerald-800/80">Plata efectiva conciliada</p>
                </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs text-[#733a22]/85 sm:text-sm">
                        Control de ventas, comisiones y liquidaciones de pasarela.
                    </p>
                    <span className="rounded-full bg-[#e2c6bc]/45 px-2.5 py-0.5 text-xs font-semibold text-[#733a22]">
                        {filteredOrders.length} pedidos
                    </span>
                    {hasActiveFilters && (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                            Neto filtrado: {formatCOP(filteredNetSum)}
                        </span>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={openSettleModal}
                        className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#a86d43] bg-white px-4 py-2.5 text-sm font-semibold text-[#733a22] transition hover:bg-[#e2c6bc]/25"
                    >
                        <span>Conciliar abono</span>
                        {kpis.receivableCount > 0 && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
                                {kpis.receivableCount}
                            </span>
                        )}
                    </button>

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
            </div>

            {/* Filtros */}
            <div className="space-y-3 rounded-2xl border border-[#e2c6bc] bg-[#ffffff] p-4 shadow-xs">
                {/* Fila 1: Buscador + Rango de fechas + Limpiar */}
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                    <div className="flex-1">
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Buscar por cliente, teléfono, ciudad, referencia o nota..."
                            className="h-10 w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/65 px-3.5 text-sm outline-none transition focus:border-[#a86d43] focus:bg-[#ffffff]"
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-semibold text-[#733a22] uppercase">
                                Desde
                            </span>
                            <input
                                type="date"
                                aria-label="Desde"
                                value={dateFrom}
                                onChange={(e) => setDateFrom(e.target.value)}
                                className={DATE_INPUT_CLASS}
                            />
                        </div>

                        <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-semibold text-[#733a22] uppercase">
                                Hasta
                            </span>
                            <input
                                type="date"
                                aria-label="Hasta"
                                value={dateTo}
                                onChange={(e) => setDateTo(e.target.value)}
                                className={DATE_INPUT_CLASS}
                            />
                        </div>

                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="h-10 cursor-pointer rounded-xl border border-[#a86d43]/50 bg-[#e2c6bc]/25 px-3 text-xs font-semibold text-[#733a22] transition hover:bg-[#e2c6bc]/45"
                            >
                                Limpiar
                            </button>
                        )}
                    </div>
                </div>

                {/* Fila 2: Dimensiones operativas */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                    <select
                        aria-label="Estado del pedido"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className={SELECT_CLASS}
                    >
                        <option value="ALL">Estado: Todos</option>
                        {ORDER_STATUSES.map((st) => (
                            <option key={st.value} value={st.value}>
                                Estado: {st.label}
                            </option>
                        ))}
                    </select>

                    <select
                        aria-label="Estado de cobro"
                        value={payoutFilter}
                        onChange={(e) => setPayoutFilter(e.target.value)}
                        className={SELECT_CLASS}
                    >
                        <option value="ALL">Cobro: Todos</option>
                        <option value="Por cobrar">Cobro: Por cobrar</option>
                        <option value="Recibido">Cobro: Recibido</option>
                        <option value="No aplica">Cobro: No aplica</option>
                    </select>

                    <select
                        aria-label="Método de pago"
                        value={paymentFilter}
                        onChange={(e) => setPaymentFilter(e.target.value)}
                        className={SELECT_CLASS}
                    >
                        <option value="ALL">Pago: Todos</option>
                        {PAYMENT_METHODS.map((method) => (
                            <option key={method} value={method}>
                                Pago: {method}
                            </option>
                        ))}
                    </select>

                    <select
                        aria-label="Canal de venta"
                        value={channelFilter}
                        onChange={(e) => setChannelFilter(e.target.value)}
                        className={SELECT_CLASS}
                    >
                        <option value="ALL">Canal: Todos</option>
                        {CHANNELS.map((channelOption) => (
                            <option key={channelOption} value={channelOption}>
                                Canal: {channelOption}
                            </option>
                        ))}
                    </select>

                    <select
                        aria-label="Ciudad"
                        value={cityFilter}
                        onChange={(e) => setCityFilter(e.target.value)}
                        className={SELECT_CLASS}
                    >
                        <option value="ALL">Ciudad: Todas</option>
                        {availableCities.map((city) => (
                            <option key={city} value={city}>
                                Ciudad: {city}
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
                                    <th className="px-4 py-3.5">Cliente / Pago</th>
                                    <th className="px-4 py-3.5">Detalle / Productos</th>
                                    <th className="px-4 py-3.5">Bruto / Neto</th>
                                    <th className="px-4 py-3.5">Cobro</th>
                                    <th className="px-4 py-3.5">Estado</th>
                                    <th className="px-4 py-3.5 text-right">Acción</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#e2c6bc]/55">
                                {filteredOrders.map((order) => {
                                    const fee = Number(order.gateway_fee ?? 0)
                                    const net = Number(
                                        order.net_amount ?? Number(order.total_amount || 0) - fee
                                    )
                                    const payoutStatus = order.payout_status || "Recibido"

                                    return (
                                        <tr key={order.id} className="hover:bg-[#e2c6bc]/15">
                                            <td className="px-4 py-3.5 text-xs font-medium whitespace-nowrap">
                                                {order.order_date || String(order.created_at || "").slice(0, 10)}
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <p className="font-semibold text-[#222222]">
                                                    {order.customers?.full_name || "Cliente sin asignar"}
                                                </p>
                                                <p className="text-xs text-[#733a22]/80">
                                                    {order.payment_method} • {order.channel}
                                                    {order.customers?.city ? ` • ${order.customers.city}` : ""}
                                                </p>
                                            </td>
                                            <td className="max-w-xs px-4 py-3.5 text-xs text-[#222222]/85">
                                                <p className="line-clamp-2">
                                                    {order.notes || order.external_ref || "Sin notas"}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                <p className="font-bold text-[#222222]">
                                                    {formatCOP(net)}
                                                </p>
                                                {fee > 0 ? (
                                                    <p className="text-[11px] text-[#733a22]/80">
                                                        Bruto {formatCOP(order.total_amount)} (-{formatCOP(fee)})
                                                    </p>
                                                ) : (
                                                    <p className="text-[11px] text-[#733a22]/60">Sin comisión</p>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                {payoutStatus === "Por cobrar" ? (
                                                    <div>
                                                        <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                                                            Por cobrar
                                                        </span>
                                                        {order.expected_payout_date && (
                                                            <p className="mt-0.5 text-[11px] text-[#733a22]/80">
                                                                Est: {order.expected_payout_date}
                                                            </p>
                                                        )}
                                                    </div>
                                                ) : payoutStatus === "Recibido" ? (
                                                    <div>
                                                        <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900">
                                                            Recibido
                                                        </span>
                                                        {order.payout_date && (
                                                            <p className="mt-0.5 text-[11px] text-[#733a22]/80">
                                                                {order.payout_date}
                                                            </p>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="inline-flex rounded-full bg-gray-100 px-2.5 py-0.5 text-[11px] font-semibold text-gray-600">
                                                        No aplica
                                                    </span>
                                                )}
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
                                            <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                                <button
                                                    type="button"
                                                    onClick={() => setOrderToDelete(order)}
                                                    className="cursor-pointer rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
                                                >
                                                    Eliminar
                                                </button>
                                            </td>
                                        </tr>
                                    )
                                })}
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
                                    Calcula automáticamente comisión, neto y plazo de liquidación.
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

                            {/* 2. Ítems del pedido */}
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

                            {/* 3. Datos del pedido */}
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

                            {/* Vista previa de comisión y desembolso */}
                            <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#e2c6bc] bg-[#e2c6bc]/20 p-3 text-xs">
                                <div>
                                    <span className="block text-[#733a22]/80">Comisión pasarela</span>
                                    <strong className="text-[#a86d43]">
                                        -{formatCOP(draftFinancials.gateway_fee)}
                                    </strong>
                                </div>
                                <div>
                                    <span className="block text-[#733a22]/80">Neto real Glow</span>
                                    <strong className="text-emerald-800">
                                        {formatCOP(draftFinancials.net_amount)}
                                    </strong>
                                </div>
                                <div>
                                    <span className="block text-[#733a22]/80">Liquidación</span>
                                    <strong className="text-[#222222]">
                                        {draftFinancials.payout_status === "Recibido"
                                            ? "Inmediata"
                                            : draftFinancials.expected_payout_date || "Por cobrar"}
                                    </strong>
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
                                    Bruto: {formatCOP(effectiveTotal)} • Neto: {formatCOP(draftFinancials.net_amount)}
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

            {/* Modal conciliar desembolso (cash_inflows) */}
            {isSettleOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#222222]/45 p-4 backdrop-blur-[1px]">
                    <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#e2c6bc] bg-[#ffffff] shadow-2xl">
                        <div className="flex items-center justify-between border-b border-[#e2c6bc] bg-[#f2f2f2]/70 px-5 py-4">
                            <div>
                                <h2 className="text-lg font-bold text-[#222222]">Conciliar abono a caja</h2>
                                <p className="text-xs text-[#733a22]/80">
                                    Selecciona los pedidos que ya te pagaron para registrar el ingreso real en caja.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsSettleOpen(false)}
                                className="cursor-pointer rounded-xl border border-[#e2c6bc] bg-[#ffffff] px-2.5 py-1.5 text-xs font-bold text-[#733a22]"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleConfirmSettle} className="space-y-4 overflow-y-auto p-5">
                            {settleError && (
                                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                                    {settleError}
                                </div>
                            )}

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-xs font-semibold">Pasarela / Medio</label>
                                    <select
                                        value={settleGateway}
                                        onChange={(e) => {
                                            setSettleGateway(e.target.value)
                                            setSelectedOrderIdsToSettle([])
                                        }}
                                        className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                                    >
                                        <option value="Sistecredito">Sistecredito</option>
                                        <option value="Contraentrega">Contraentrega</option>
                                        <option value="ePayco">ePayco (PSE / Tarjeta / Efecty)</option>
                                        <option value="ALL">Todos los pendientes</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-semibold">Fecha en que entró al banco</label>
                                    <input
                                        type="date"
                                        required
                                        value={settleDate}
                                        onChange={(e) => setSettleDate(e.target.value)}
                                        className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                                    />
                                </div>
                            </div>

                            <div className="rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/40 p-3">
                                <div className="mb-2 flex items-center justify-between">
                                    <span className="text-xs font-semibold text-[#222222]">
                                        Pedidos &ldquo;Por cobrar&rdquo; ({pendingOrdersForGateway.length})
                                    </span>
                                    {pendingOrdersForGateway.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (selectedOrderIdsToSettle.length === pendingOrdersForGateway.length) {
                                                    setSelectedOrderIdsToSettle([])
                                                } else {
                                                    setSelectedOrderIdsToSettle(pendingOrdersForGateway.map((o) => o.id))
                                                }
                                            }}
                                            className="cursor-pointer text-xs font-semibold text-[#a86d43] underline"
                                        >
                                            {selectedOrderIdsToSettle.length === pendingOrdersForGateway.length
                                                ? "Deseleccionar todos"
                                                : "Seleccionar todos"}
                                        </button>
                                    )}
                                </div>

                                {pendingOrdersForGateway.length === 0 ? (
                                    <p className="py-4 text-center text-xs text-[#733a22]/80">
                                        No hay pedidos pendientes de cobro para este filtro.
                                    </p>
                                ) : (
                                    <div className="max-h-52 divide-y divide-[#e2c6bc]/60 overflow-y-auto rounded-xl border border-[#e2c6bc] bg-white">
                                        {pendingOrdersForGateway.map((o) => {
                                            const checked = selectedOrderIdsToSettle.includes(o.id)
                                            const net = Number(
                                                o.net_amount ?? Number(o.total_amount || 0) - Number(o.gateway_fee || 0)
                                            )
                                            return (
                                                <label
                                                    key={o.id}
                                                    className="flex cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-xs hover:bg-[#e2c6bc]/15"
                                                >
                                                    <div className="flex items-center gap-2.5">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => toggleOrderToSettle(o.id)}
                                                            className="h-4 w-4 accent-[#733a22]"
                                                        />
                                                        <div>
                                                            <p className="font-semibold text-[#222222]">
                                                                {o.customers?.full_name || "Cliente"} • {o.order_date}
                                                            </p>
                                                            <p className="text-[11px] text-[#733a22]/80">
                                                                {o.payment_method} • Bruto {formatCOP(o.total_amount)}
                                                                {Number(o.gateway_fee || 0) > 0
                                                                    ? ` • Comisión -${formatCOP(o.gateway_fee)}`
                                                                    : ""}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <span className="font-bold text-emerald-800">
                                                        {formatCOP(net)}
                                                    </span>
                                                </label>
                                            )
                                        })}
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-xs font-semibold">
                                        Monto recibido en banco (sugerido: {formatCOP(suggestedSettleTotal)})
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        value={settleAmountOverride}
                                        onChange={(e) => setSettleAmountOverride(e.target.value)}
                                        placeholder={String(suggestedSettleTotal)}
                                        className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-semibold">
                                        Concepto en flujo de caja (opcional)
                                    </label>
                                    <input
                                        type="text"
                                        value={settleReason}
                                        onChange={(e) => setSettleReason(e.target.value)}
                                        placeholder={`Ej. Liquidación ${settleGateway}`}
                                        className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center justify-between border-t border-[#e2c6bc]/70 pt-3">
                                <span className="text-xs font-bold text-[#222222]">
                                    {selectedOrderIdsToSettle.length} pedido(s) • Total a registrar:{" "}
                                    {formatCOP(
                                        settleAmountOverride !== ""
                                            ? Number(settleAmountOverride)
                                            : suggestedSettleTotal
                                    )}
                                </span>
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setIsSettleOpen(false)}
                                        className="cursor-pointer rounded-xl border border-[#e2c6bc] px-4 py-2 text-xs font-semibold text-[#733a22]"
                                    >
                                        Cancelar
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={settling || selectedOrderIdsToSettle.length === 0}
                                        className="cursor-pointer rounded-xl bg-linear-to-r from-[#a86d43] to-[#733a22] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                                    >
                                        {settling ? "Conciliando..." : "Registrar abono en caja"}
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <ConfirmDeleteModal
                isOpen={Boolean(orderToDelete)}
                title="Eliminar pedido"
                description="El pedido se marcará como eliminado (deleted = true) y dejará de mostrarse en el listado activo."
                itemLabel={
                    orderToDelete
                        ? `${orderToDelete.wc_order_number
                            ? `WC #${orderToDelete.wc_order_number}`
                            : orderToDelete.external_ref || "Pedido"
                        } · ${orderToDelete.customers?.full_name || "Cliente sin asignar"} (${formatCOP(orderToDelete.total_amount)})`
                        : ""
                }
                loading={deletingOrder}
                onConfirm={handleConfirmDeleteOrder}
                onCancel={() => {
                    if (!deletingOrder) setOrderToDelete(null)
                }}
            />
        </section>
    )
}
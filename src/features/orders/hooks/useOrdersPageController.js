import { useCallback, useEffect, useMemo, useState } from "react";
import useOrderCreation from "./useOrderCreation";
import { supabaseRest } from "../../../lib/supabaseApi";
import {
    EPAYCO_METHODS,
    isNonRevenueOrderStatus,
    shouldRestockOrder,
} from "../../../lib/paymentRules";
import {
    deleteOrder,
    getOrderStockAdjustments,
    getOrderItems,
    getOrders,
    updateOrderPaymentMethod,
    updateOrderStatus,
} from "../../../services/ordersService";
import { settleOrdersPayout } from "../../../services/cashInflowsService";
import { updateProductStock } from "../../../services/inventoryService";
import { toFiniteInteger, toFiniteNumber } from "../../../services/dataValidation";
import { requestSupabase } from "../../../services/serviceErrors";
import { askGlowAssistant } from "../../../services/assistantService";
import { EMPTY_LABEL, formatProductLabel, getOrderIdFromHash } from "../orderUtils";

export default function useOrdersPageController(preselectedCustomer) {
    const [orders, setOrders] = useState([])
    const [customers, setCustomers] = useState([])
    const [products, setProducts] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [statusNotice, setStatusNotice] = useState("")
    const [detailOrderId, setDetailOrderId] = useState(getOrderIdFromHash)
    const [detailItems, setDetailItems] = useState([])
    const [detailLoading, setDetailLoading] = useState(() => Boolean(getOrderIdFromHash()))
    const [detailError, setDetailError] = useState("")
    const [assistantReply, setAssistantReply] = useState("")
    const [assistantError, setAssistantError] = useState("")
    const [askingAssistant, setAskingAssistant] = useState(false)

    const [search, setSearch] = useState("")
    const [statusFilter, setStatusFilter] = useState("ALL")
    const [payoutFilter, setPayoutFilter] = useState("ALL")
    const [dateFrom, setDateFrom] = useState("")
    const [dateTo, setDateTo] = useState("")
    const [paymentFilter, setPaymentFilter] = useState("ALL")
    const [channelFilter, setChannelFilter] = useState("ALL")
    const [cityFilter, setCityFilter] = useState("ALL")

    const [selectedProductId, setSelectedProductId] = useState("")
    const [itemQty, setItemQty] = useState(1)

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
                requestSupabase(
                    () =>
                        supabaseRest.get("/customers", {
                            params: {
                                select: "id,full_name,document_id,phone,city,address",
                                deleted: "eq.false",
                                order: "full_name.asc",
                            },
                        }),
                    "No se pudieron cargar los clientes."
                ),
                requestSupabase(
                    () =>
                        supabaseRest.get("/products", {
                            params: {
                                select: "id,name,variant_name,sku,stock_qty,unit_cost,unit_price,active",
                                active: "eq.true",
                                deleted: "eq.false",
                                order: "name.asc",
                            },
                        }),
                    "No se pudieron cargar los productos."
                ),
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
            requestSupabase(
                () =>
                    supabaseRest.get("/customers", {
                        params: {
                            select: "id,full_name,document_id,phone,city,address",
                            deleted: "eq.false",
                            order: "full_name.asc",
                        },
                    }),
                "No se pudieron cargar los clientes."
            ),
            requestSupabase(
                () =>
                    supabaseRest.get("/products", {
                        params: {
                            select: "id,name,variant_name,sku,stock_qty,unit_cost,unit_price,active",
                            active: "eq.true",
                            deleted: "eq.false",
                            order: "name.asc",
                        },
                    }),
                "No se pudieron cargar los productos."
            ),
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

    const orderCreation = useOrderCreation({
        preselectedCustomer,
        customers,
        products,
        loadData,
        selectedProductId,
        setSelectedProductId,
        itemQty,
        setItemQty,
    })

    const kpis = useMemo(() => {
        return orders.reduce(
            (acc, o) => {
                if (isNonRevenueOrderStatus(o.status)) return acc
                const gross = toFiniteNumber(o.total_amount, 0, {
                    min: 0,
                    field: "El total del pedido",
                })
                const fee = toFiniteNumber(o.gateway_fee, 0, {
                    min: 0,
                    field: "La comisión de pasarela",
                })
                const net = toFiniteNumber(o.net_amount, gross - fee, {
                    min: 0,
                    field: "El valor neto del pedido",
                })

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
                if (isNonRevenueOrderStatus(o.status)) return acc
                const gross = toFiniteNumber(o.total_amount, 0, {
                    min: 0,
                    field: "El total del pedido",
                })
                const fee = toFiniteNumber(o.gateway_fee, 0, {
                    min: 0,
                    field: "La comisión de pasarela",
                })
                return (
                    acc +
                    toFiniteNumber(o.net_amount, gross - fee, {
                        min: 0,
                        field: "El valor neto del pedido",
                    })
                )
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
    const [pendingStatusChange, setPendingStatusChange] = useState(null)
    const [updatingOrderStatus, setUpdatingOrderStatus] = useState(false)

    const selectedOrder = useMemo(
        () => orders.find((order) => order.id === detailOrderId) || null,
        [orders, detailOrderId]
    )

    useEffect(() => {
        const syncDetailFromHash = () => {
            const nextOrderId = getOrderIdFromHash()
            setDetailOrderId(nextOrderId)
            setDetailItems([])
            setDetailError("")
            setAssistantReply("")
            setAssistantError("")
            setDetailLoading(Boolean(nextOrderId))
        }
        window.addEventListener("hashchange", syncDetailFromHash)
        return () => window.removeEventListener("hashchange", syncDetailFromHash)
    }, [])

    useEffect(() => {
        if (!detailOrderId) return undefined

        let cancelled = false
        getOrderItems(detailOrderId)
            .then((items) => {
                if (!cancelled) {
                    setDetailItems(items)
                    setDetailLoading(false)
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    setDetailError(
                        err?.message || "No se pudieron cargar los productos del pedido."
                    )
                    setDetailLoading(false)
                }
            })

        return () => {
            cancelled = true
        }
    }, [detailOrderId])

    const handleStatusChange = async (orderId, nextStatus) => {
        const prevOrder = orders.find((o) => o.id === orderId)
        if (!prevOrder || prevOrder.status === nextStatus) return
        setPendingStatusChange({
            orderId,
            nextStatus,
            previousStatus: prevOrder.status || "Sin estado",
            wasReceived: prevOrder.payout_status === "Recibido",
        })
    }

    const handleUpdatePaymentMethod = async (
        orderId,
        paymentMethod,
        options
    ) => {
        setError("")
        try {
            const updatedOrder = await updateOrderPaymentMethod(
                orderId,
                paymentMethod,
                options
            )
            setOrders((prev) =>
                prev.map((order) =>
                    order.id === orderId ? { ...order, ...updatedOrder } : order
                )
            )
            return updatedOrder
        } catch (err) {
            await loadData()
            throw err
        }
    }

    const handleConfirmStatusChange = async () => {
        if (!pendingStatusChange || updatingOrderStatus) return
        const { orderId, nextStatus } = pendingStatusChange
        const prevOrder = orders.find((o) => o.id === orderId)
        if (!prevOrder) {
            setPendingStatusChange(null)
            return
        }

        const isBecomingNonRevenue = shouldRestockOrder(
            prevOrder?.status,
            nextStatus
        )
        const isBecomingActive =
            isNonRevenueOrderStatus(prevOrder.status) &&
            !isNonRevenueOrderStatus(nextStatus)
        const shouldShowRefundNotice =
            nextStatus === "Devolución" &&
            isBecomingNonRevenue &&
            prevOrder?.payout_status === "Recibido"

        setError("")
        setStatusNotice("")
        setUpdatingOrderStatus(true)

        let statusSaved = false
        const appliedStockChanges = []
        try {
            if (isBecomingActive) {
                const stockAdjustments = await getOrderStockAdjustments(orderId)
                for (const adjustment of stockAdjustments) {
                    appliedStockChanges.push(adjustment)
                    await updateProductStock(
                        adjustment.productId,
                        adjustment.nextStock
                    )
                }
            }

            const updatedOrder = await updateOrderStatus(
                orderId,
                nextStatus,
                prevOrder
            )
            statusSaved = true
            setAssistantReply("")
            setOrders((prev) =>
                prev.map((o) => (o.id === orderId ? { ...o, ...updatedOrder } : o))
            )
            setPendingStatusChange(null)

            if (isBecomingNonRevenue) {
                const items = await getOrderItems(orderId)
                const quantitiesByProduct = new Map()
                for (const item of items) {
                    const quantity = toFiniteInteger(item.quantity, 0, {
                        min: 0,
                        field: "La cantidad del producto",
                    })
                    if (!quantity) continue
                    const productId = item.product_id
                    if (!productId) continue
                    quantitiesByProduct.set(
                        productId,
                        (quantitiesByProduct.get(productId) || 0) + quantity
                    )
                }

                for (const [productId, returnedQuantity] of quantitiesByProduct) {
                    const prod = products.find((p) => p.id === productId)
                    if (!prod) continue
                    const currentQty = toFiniteInteger(prod.stock_qty, 0, {
                        min: 0,
                        field: "El inventario",
                    })
                    await updateProductStock(productId, currentQty + returnedQuantity)
                }
            }
            if (isBecomingNonRevenue || isBecomingActive) {
                await loadData()
                if (detailOrderId === orderId) {
                    setDetailItems(await getOrderItems(orderId))
                }
            }
            if (shouldShowRefundNotice) {
                setStatusNotice(
                    "El pedido ya figuraba como recibido. Si se devolvió dinero al cliente, registra el reembolso en Gastos."
                )
            }
        } catch (err) {
            let detail =
                err?.response?.data?.message ||
                err?.message ||
                "Ocurrió un error inesperado."
            if (isBecomingActive && !statusSaved && appliedStockChanges.length > 0) {
                const rollbackErrors = []
                for (const adjustment of [...appliedStockChanges].reverse()) {
                    try {
                        await updateProductStock(
                            adjustment.productId,
                            adjustment.previousStock
                        )
                    } catch (rollbackError) {
                        rollbackErrors.push(
                            rollbackError?.message ||
                                `producto ${adjustment.productId}`
                        )
                    }
                }
                if (rollbackErrors.length > 0) {
                    detail = `${detail} No se pudo revertir completamente el inventario (${rollbackErrors.join(", ")}); revisa el stock antes de reintentar.`
                }
            }
            await loadData()
            setError(
                statusSaved
                    ? `El estado quedó guardado, pero hubo un problema con el inventario: ${detail}`
                    : detail
            )
            setPendingStatusChange(null)
        } finally {
            setUpdatingOrderStatus(false)
        }
    }

    const openOrderDetail = (orderId) => {
        setError("")
        setStatusNotice("")
        setDetailLoading(true)
        setDetailError("")
        window.location.hash = `orders/${encodeURIComponent(orderId)}`
    }

    const closeOrderDetail = () => {
        if (window.location.hash.startsWith("#orders/")) {
            window.location.hash = ""
        } else {
            setDetailOrderId(null)
            setDetailItems([])
            setDetailError("")
        }
    }

    const handleAskAssistant = async () => {
        if (!selectedOrder || detailItems.length === 0 || askingAssistant) return
        const context = {
            order_id: selectedOrder.id,
            status: selectedOrder.status,
            order_date: selectedOrder.order_date,
            channel: selectedOrder.channel,
            payment_method: selectedOrder.payment_method,
            payout_status: selectedOrder.payout_status,
            total_amount: selectedOrder.total_amount,
            shipping_cost: selectedOrder.shipping_cost,
            discount_amount: selectedOrder.discount_amount,
            gateway_fee: selectedOrder.gateway_fee,
            net_amount: selectedOrder.net_amount,
            items: detailItems.map((item) => {
                const product = Array.isArray(item.products)
                    ? item.products[0]
                    : item.products
                return {
                    product: formatProductLabel(product),
                    sku: product?.sku,
                    quantity: item.quantity,
                    unit_price: item.unit_price,
                    unit_cost: item.unit_cost,
                    current_stock: product?.stock_qty,
                }
            }),
        }

        setAskingAssistant(true)
        setAssistantError("")
        setAssistantReply("")
        try {
            const reply = await askGlowAssistant({
                prompt: [
                    "Analiza este pedido de Glow para una revisión operativa.",
                    "Identifica inconsistencias verificables en cantidades, precios, costo, stock, pago o estado.",
                    "Sugiere pasos concretos de revisión, sin inventar datos ni cambiar registros.",
                    "No recibes datos personales del cliente.",
                    `Datos del pedido: ${JSON.stringify(context)}`,
                ].join("\n"),
            })
            setAssistantReply(reply)
        } catch (err) {
            setAssistantError(
                err?.response?.data?.error ||
                err?.message ||
                "No se pudo consultar al Asistente Glow."
            )
        } finally {
            setAskingAssistant(false)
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

    const pendingOrdersForGateway = useMemo(() => {
        return orders.filter((o) => {
            if (
                o.payout_status !== "Por cobrar" ||
                isNonRevenueOrderStatus(o.status)
            ) {
                return false
            }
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
                (acc, o) =>
                    acc +
                    toFiniteNumber(
                        o.net_amount,
                        toFiniteNumber(o.total_amount, 0, {
                            min: 0,
                            field: "El total del pedido",
                        }) -
                        toFiniteNumber(o.gateway_fee, 0, {
                            min: 0,
                            field: "La comisión de pasarela",
                        }),
                        { min: 0, field: "El valor neto del pedido" }
                    ),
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

    const orderSettlementForm = {
        isSettleOpen,
        setIsSettleOpen,
        handleConfirmSettle,
        settleError,
        settleGateway,
        setSettleGateway,
        setSelectedOrderIdsToSettle,
        settleDate,
        setSettleDate,
        pendingOrdersForGateway,
        selectedOrderIdsToSettle,
        toggleOrderToSettle,
        settleAmountOverride,
        setSettleAmountOverride,
        suggestedSettleTotal,
        settleReason,
        setSettleReason,
        settling,
    }

    return {
        orders,
        setOrders,
        customers,
        setCustomers,
        products,
        setProducts,
        loading,
        error,
        setError,
        statusNotice,
        setStatusNotice,
        detailOrderId,
        setDetailOrderId,
        detailItems,
        setDetailItems,
        detailLoading,
        setDetailLoading,
        detailError,
        setDetailError,
        assistantReply,
        setAssistantReply,
        assistantError,
        setAssistantError,
        askingAssistant,
        setAskingAssistant,
        search,
        setSearch,
        statusFilter,
        setStatusFilter,
        payoutFilter,
        setPayoutFilter,
        dateFrom,
        setDateFrom,
        dateTo,
        setDateTo,
        paymentFilter,
        setPaymentFilter,
        channelFilter,
        setChannelFilter,
        cityFilter,
        setCityFilter,
        ...orderCreation,
        isSettleOpen,
        setIsSettleOpen,
        settleGateway,
        setSettleGateway,
        selectedOrderIdsToSettle,
        setSelectedOrderIdsToSettle,
        settleDate,
        setSettleDate,
        settleAmountOverride,
        setSettleAmountOverride,
        settleReason,
        setSettleReason,
        settling,
        settleError,
        setSettleError,
        orderToDelete,
        setOrderToDelete,
        deletingOrder,
        setDeletingOrder,
        pendingStatusChange,
        setPendingStatusChange,
        updatingOrderStatus,
        loadData,
        kpis,
        availableCities,
        filteredOrders,
        filteredNetSum,
        hasActiveFilters,
        clearFilters,
        selectedOrder,
        handleStatusChange,
        handleUpdatePaymentMethod,
        handleConfirmStatusChange,
        openOrderDetail,
        closeOrderDetail,
        handleAskAssistant,
        handleConfirmDeleteOrder,
        pendingOrdersForGateway,
        selectedSettleOrders,
        suggestedSettleTotal,
        openSettleModal,
        toggleOrderToSettle,
        handleConfirmSettle,
        orderSettlementForm,
    }

}

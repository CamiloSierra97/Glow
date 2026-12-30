import { useCallback, useEffect, useMemo, useState } from "react";
import useOrderCreation from "./useOrderCreation";
import {
  EPAYCO_METHODS,
  isNonRevenueOrderStatus,
  shouldRestockOrder,
} from "../../../lib/paymentRules";
import {
  deleteOrder,
  getOrderItems,
  getOrders,
  updateOrderPaymentMethod,
  updateOrderStatus,
} from "../../../services/ordersService";
import { getCustomersForOrders } from "../../../services/customersService";
import { getProducts } from "../../../services/inventoryService";
import { settleOrdersPayout } from "../../../services/cashInflowsService";
import { toFiniteNumber } from "../../../services/dataValidation";
import { askGlowAssistant } from "../../../services/assistantService";
import {
  EMPTY_LABEL,
  formatProductLabel,
  getOrderIdFromHash,
} from "../orderUtils";

const DEFAULT_ORDERS_PAGE_SIZE = 20;

export default function useOrdersPageController(preselectedCustomer) {
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState("");
  const [statusNotice, setStatusNotice] = useState("");
  const [detailOrderId, setDetailOrderId] = useState(getOrderIdFromHash);
  const [detailItems, setDetailItems] = useState([]);
  const [detailLoading, setDetailLoading] = useState(() =>
    Boolean(getOrderIdFromHash()),
  );
  const [detailError, setDetailError] = useState("");
  const [assistantReply, setAssistantReply] = useState("");
  const [assistantError, setAssistantError] = useState("");
  const [askingAssistant, setAskingAssistant] = useState(false);

  const [search, setSearchState] = useState("");
  const [statusFilter, setStatusFilterState] = useState("ALL");
  const [payoutFilter, setPayoutFilterState] = useState("ALL");
  const [dateFrom, setDateFromState] = useState("");
  const [dateTo, setDateToState] = useState("");
  const [paymentFilter, setPaymentFilterState] = useState("ALL");
  const [channelFilter, setChannelFilterState] = useState("ALL");
  const [cityFilter, setCityFilterState] = useState("ALL");
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersPageSize, setOrdersPageSize] = useState(
    DEFAULT_ORDERS_PAGE_SIZE,
  );

  const setSearch = useCallback((value) => {
    setSearchState(value);
    setOrdersPage(1);
  }, []);
  const setStatusFilter = useCallback((value) => {
    setStatusFilterState(value);
    setOrdersPage(1);
  }, []);
  const setPayoutFilter = useCallback((value) => {
    setPayoutFilterState(value);
    setOrdersPage(1);
  }, []);
  const setDateFrom = useCallback((value) => {
    setDateFromState(value);
    setOrdersPage(1);
  }, []);
  const setDateTo = useCallback((value) => {
    setDateToState(value);
    setOrdersPage(1);
  }, []);
  const setPaymentFilter = useCallback((value) => {
    setPaymentFilterState(value);
    setOrdersPage(1);
  }, []);
  const setChannelFilter = useCallback((value) => {
    setChannelFilterState(value);
    setOrdersPage(1);
  }, []);
  const setCityFilter = useCallback((value) => {
    setCityFilterState(value);
    setOrdersPage(1);
  }, []);

  const [selectedProductId, setSelectedProductId] = useState("");
  const [itemQty, setItemQty] = useState(1);

  // Modal conciliar desembolso -> cash_inflows
  const [isSettleOpen, setIsSettleOpen] = useState(false);
  const [settleGateway, setSettleGateway] = useState("ALL");
  const [selectedOrderIdsToSettle, setSelectedOrderIdsToSettle] = useState([]);
  const [settleDate, setSettleDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [settleAmountOverride, setSettleAmountOverride] = useState("");
  const [settleReason, setSettleReason] = useState("");
  const [settling, setSettling] = useState(false);
  const [settleError, setSettleError] = useState("");

  const loadData = useCallback(async ({ showSpinner = false } = {}) => {
    if (showSpinner) {
      setLoading(true);
    }
    setError("");
    try {
      const [ordersData, customersData, productsData] = await Promise.all([
        getOrders(),
        getCustomersForOrders(),
        getProducts({ activeOnly: true }),
      ]);
      setOrders(Array.isArray(ordersData) ? ordersData : []);
      setCustomers(Array.isArray(customersData) ? customersData : []);
      const loadedProducts = Array.isArray(productsData) ? productsData : [];
      setProducts(loadedProducts);
      setHasLoaded(true);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "No se pudieron cargar los pedidos.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      getOrders(),
      getCustomersForOrders(),
      getProducts({ activeOnly: true }),
    ])
      .then(([ordersData, customersData, productsData]) => {
        if (cancelled) return;
        setOrders(Array.isArray(ordersData) ? ordersData : []);
        setCustomers(Array.isArray(customersData) ? customersData : []);
        const loadedProducts = Array.isArray(productsData) ? productsData : [];
        setProducts(loadedProducts);
        setHasLoaded(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err?.response?.data?.message ||
            err?.message ||
            "No se pudieron cargar los pedidos.",
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const orderCreation = useOrderCreation({
    preselectedCustomer,
    customers,
    products,
    loadData,
    selectedProductId,
    setSelectedProductId,
    itemQty,
    setItemQty,
  });

  const kpis = useMemo(() => {
    return orders.reduce(
      (acc, o) => {
        if (isNonRevenueOrderStatus(o.status)) return acc;
        const gross = toFiniteNumber(o.total_amount, 0, {
          min: 0,
          field: "El total del pedido",
        });
        const fee = toFiniteNumber(o.gateway_fee, 0, {
          min: 0,
          field: "La comisión de pasarela",
        });
        const net = toFiniteNumber(o.net_amount, gross - fee, {
          min: 0,
          field: "El valor neto del pedido",
        });

        acc.totalGross += gross;
        acc.totalFees += fee;
        if (o.payout_status === "Por cobrar") {
          acc.receivableNet += net;
          acc.receivableCount += 1;
        } else if (o.payout_status === "Recibido") {
          acc.receivedNet += net;
        }
        return acc;
      },
      {
        totalGross: 0,
        totalFees: 0,
        receivableNet: 0,
        receivableCount: 0,
        receivedNet: 0,
      },
    );
  }, [orders]);

  const availableCities = useMemo(
    () =>
      Array.from(
        new Set(
          orders
            .map((order) => String(order.customers?.city || "").trim())
            .filter(
              (city) =>
                city && city.toLowerCase() !== EMPTY_LABEL.toLowerCase(),
            ),
        ),
      ).sort((a, b) => a.localeCompare(b, "es")),
    [orders],
  );

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (
        statusFilter !== "ALL" &&
        String(order.status || "") !== statusFilter
      ) {
        return false;
      }
      if (
        payoutFilter !== "ALL" &&
        String(order.payout_status || "") !== payoutFilter
      ) {
        return false;
      }
      if (
        paymentFilter !== "ALL" &&
        String(order.payment_method || "") !== paymentFilter
      ) {
        return false;
      }
      if (
        channelFilter !== "ALL" &&
        String(order.channel || "") !== channelFilter
      ) {
        return false;
      }
      if (
        cityFilter !== "ALL" &&
        String(order.customers?.city || "")
          .trim()
          .toLowerCase() !== cityFilter.toLowerCase()
      ) {
        return false;
      }
      const orderIsoDate = String(
        order.order_date || String(order.created_at || "").slice(0, 10),
      ).slice(0, 10);
      if ((dateFrom || dateTo) && !orderIsoDate) {
        return false;
      }
      if (dateFrom && orderIsoDate < dateFrom) {
        return false;
      }
      if (dateTo && orderIsoDate > dateTo) {
        return false;
      }
      if (!q) return true;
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
        .toLowerCase();
      return haystack.includes(q);
    });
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
  ]);

  const changeOrdersPageSize = useCallback((nextSize) => {
    const parsed = Number(nextSize);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    setOrdersPageSize(Math.floor(parsed));
    setOrdersPage(1);
  }, []);

  const totalOrderPages = Math.max(
    1,
    Math.ceil(filteredOrders.length / ordersPageSize),
  );
  const safeOrdersPage = Math.min(ordersPage, totalOrderPages);

  const paginatedOrders = useMemo(() => {
    const start = (safeOrdersPage - 1) * ordersPageSize;
    return filteredOrders.slice(start, start + ordersPageSize);
  }, [filteredOrders, safeOrdersPage, ordersPageSize]);

  const filteredNetSum = useMemo(
    () =>
      filteredOrders.reduce((acc, o) => {
        if (isNonRevenueOrderStatus(o.status)) return acc;
        const gross = toFiniteNumber(o.total_amount, 0, {
          min: 0,
          field: "El total del pedido",
        });
        const fee = toFiniteNumber(o.gateway_fee, 0, {
          min: 0,
          field: "La comisión de pasarela",
        });
        return (
          acc +
          toFiniteNumber(o.net_amount, gross - fee, {
            min: 0,
            field: "El valor neto del pedido",
          })
        );
      }, 0),
    [filteredOrders],
  );

  const hasActiveFilters = Boolean(
    search.trim() ||
    statusFilter !== "ALL" ||
    payoutFilter !== "ALL" ||
    paymentFilter !== "ALL" ||
    channelFilter !== "ALL" ||
    cityFilter !== "ALL" ||
    dateFrom ||
    dateTo,
  );

  const clearFilters = () => {
    setSearchState("");
    setStatusFilterState("ALL");
    setPayoutFilterState("ALL");
    setPaymentFilterState("ALL");
    setChannelFilterState("ALL");
    setCityFilterState("ALL");
    setDateFromState("");
    setDateToState("");
    setOrdersPage(1);
  };

  const [orderToDelete, setOrderToDelete] = useState(null);
  const [deletingOrder, setDeletingOrder] = useState(false);
  const [pendingStatusChange, setPendingStatusChange] = useState(null);
  const [updatingOrderStatus, setUpdatingOrderStatus] = useState(false);

  const selectedOrder = useMemo(
    () => orders.find((order) => order.id === detailOrderId) || null,
    [orders, detailOrderId],
  );

  useEffect(() => {
    const syncDetailFromHash = () => {
      const nextOrderId = getOrderIdFromHash();
      setDetailOrderId(nextOrderId);
      setDetailItems([]);
      setDetailError("");
      setAssistantReply("");
      setAssistantError("");
      setDetailLoading(Boolean(nextOrderId));
    };
    window.addEventListener("hashchange", syncDetailFromHash);
    return () => window.removeEventListener("hashchange", syncDetailFromHash);
  }, []);

  useEffect(() => {
    if (!detailOrderId) return undefined;

    let cancelled = false;
    getOrderItems(detailOrderId)
      .then((items) => {
        if (!cancelled) {
          setDetailItems(items);
          setDetailLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setDetailError(
            err?.message || "No se pudieron cargar los productos del pedido.",
          );
          setDetailLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [detailOrderId]);

  const handleStatusChange = async (orderId, nextStatus) => {
    const prevOrder = orders.find((o) => o.id === orderId);
    if (!prevOrder || prevOrder.status === nextStatus) return;
    setPendingStatusChange({
      orderId,
      nextStatus,
      previousStatus: prevOrder.status || "Sin estado",
      wasReceived: prevOrder.payout_status === "Recibido",
    });
  };

  const handleUpdatePaymentMethod = async (orderId, paymentMethod, options) => {
    setError("");
    try {
      const updatedOrder = await updateOrderPaymentMethod(
        orderId,
        paymentMethod,
        options,
      );
      setOrders((prev) =>
        prev.map((order) =>
          order.id === orderId ? { ...order, ...updatedOrder } : order,
        ),
      );
      return updatedOrder;
    } catch (err) {
      await loadData();
      throw err;
    }
  };

  const handleUpdateOrder = async (orderId, payload) => {
    setError("");
    try {
      const currentOrder = orders.find((o) => o.id === orderId);
      const nextPaymentMethod = payload?.payment_method;
      let updatedOrder = currentOrder
        ? { ...currentOrder, ...payload }
        : { id: orderId, ...payload };

      if (
        currentOrder &&
        nextPaymentMethod &&
        nextPaymentMethod !== currentOrder.payment_method
      ) {
        updatedOrder = await updateOrderPaymentMethod(
          orderId,
          nextPaymentMethod,
          {
            confirmReceivedChange: currentOrder.payout_status === "Recibido",
          },
        );
      }

      setOrders((prev) =>
        prev.map((order) =>
          order.id === orderId
            ? { ...order, ...updatedOrder, ...payload }
            : order,
        ),
      );

      if (detailOrderId === orderId) {
        setDetailItems(await getOrderItems(orderId));
      }

      if (Array.isArray(payload?.items)) {
        setStatusNotice(
          "Cambios de cabecera guardados. Para persistir cambios de líneas y stock en base de datos, conecta un RPC/endpoint atómico en ordersService.",
        );
      }

      return updatedOrder;
    } catch (err) {
      await loadData();
      throw err;
    }
  };

  const handleConfirmStatusChange = async () => {
    if (!pendingStatusChange || updatingOrderStatus) return;
    const { orderId, nextStatus } = pendingStatusChange;
    const prevOrder = orders.find((o) => o.id === orderId);
    if (!prevOrder) {
      setPendingStatusChange(null);
      return;
    }

    const isBecomingNonRevenue = shouldRestockOrder(
      prevOrder?.status,
      nextStatus,
    );
    const shouldShowRefundNotice =
      nextStatus === "Devolución" &&
      isBecomingNonRevenue &&
      prevOrder?.payout_status === "Recibido";

    setError("");
    setStatusNotice("");
    setUpdatingOrderStatus(true);

    let statusSaved = false;
    try {
      const updatedOrder = await updateOrderStatus(
        orderId,
        nextStatus,
        prevOrder,
      );
      statusSaved = true;
      setAssistantReply("");
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, ...updatedOrder } : o)),
      );
      setPendingStatusChange(null);

      await loadData();
      if (detailOrderId === orderId) {
        setDetailItems(await getOrderItems(orderId));
      }
      if (shouldShowRefundNotice) {
        setStatusNotice(
          "El pedido ya figuraba como recibido. Si se devolvió dinero al cliente, registra el reembolso en Gastos.",
        );
      }
    } catch (err) {
      const detail =
        err?.response?.data?.message ||
        err?.message ||
        "Ocurrió un error inesperado.";
      await loadData();
      setError(
        statusSaved
          ? `El estado y el inventario se actualizaron, pero hubo un problema al refrescar la vista: ${detail}`
          : detail,
      );
      setPendingStatusChange(null);
    } finally {
      setUpdatingOrderStatus(false);
    }
  };

  const openOrderDetail = (orderId) => {
    setError("");
    setStatusNotice("");
    setDetailLoading(true);
    setDetailError("");
    window.location.hash = `orders/${encodeURIComponent(orderId)}`;
  };

  const openEditOrder = (order) => {
    if (!order?.id) return;
    openOrderDetail(order.id);
  };

  const closeOrderDetail = () => {
    if (window.location.hash.startsWith("#orders/")) {
      window.location.hash = "";
    } else {
      setDetailOrderId(null);
      setDetailItems([]);
      setDetailError("");
    }
  };

  const handleAskAssistant = async () => {
    if (!selectedOrder || detailItems.length === 0 || askingAssistant) return;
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
          : item.products;
        return {
          product: formatProductLabel(product),
          sku: product?.sku,
          quantity: item.quantity,
          unit_price: item.unit_price,
          unit_cost: item.unit_cost,
          current_stock: product?.stock_qty,
        };
      }),
    };

    setAskingAssistant(true);
    setAssistantError("");
    setAssistantReply("");
    try {
      const reply = await askGlowAssistant({
        prompt: [
          "Analiza este pedido de Glow para una revisión operativa.",
          "Identifica inconsistencias verificables en cantidades, precios, costo, stock, pago o estado.",
          "Sugiere pasos concretos de revisión, sin inventar datos ni cambiar registros.",
          "No recibes datos personales del cliente.",
          `Datos del pedido: ${JSON.stringify(context)}`,
        ].join("\n"),
      });
      setAssistantReply(reply);
    } catch (err) {
      setAssistantError(
        err?.response?.data?.error ||
          err?.message ||
          "No se pudo consultar al Asistente Glow.",
      );
    } finally {
      setAskingAssistant(false);
    }
  };

  const handleConfirmDeleteOrder = async () => {
    if (!orderToDelete?.id || deletingOrder) return;
    setDeletingOrder(true);
    setError("");
    try {
      await deleteOrder(orderToDelete.id);
      setOrders((prev) => prev.filter((o) => o.id !== orderToDelete.id));
      setSelectedOrderIdsToSettle((prev) =>
        prev.filter((id) => id !== orderToDelete.id),
      );
      setOrderToDelete(null);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "No se pudo marcar el pedido como eliminado.",
      );
    } finally {
      setDeletingOrder(false);
    }
  };

  function normalizePaymentMethod(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  const pendingOrdersForGateway = useMemo(() => {
    const normalizedGateway = normalizePaymentMethod(settleGateway);
    const normalizedEpayco = EPAYCO_METHODS.map(normalizePaymentMethod);

    return orders.filter((o) => {
      if (
        o.deleted ||
        o.cash_inflow_id ||
        o.payout_status !== "Por cobrar" ||
        isNonRevenueOrderStatus(o.status)
      ) {
        return false;
      }
      if (settleGateway === "ALL") return true;
      const method = normalizePaymentMethod(o.payment_method);
      if (settleGateway === "ePayco") return normalizedEpayco.includes(method);
      return method === normalizedGateway;
    });
  }, [orders, settleGateway]);

  const selectedSettleOrders = useMemo(
    () =>
      pendingOrdersForGateway.filter((o) =>
        selectedOrderIdsToSettle.includes(o.id),
      ),
    [pendingOrdersForGateway, selectedOrderIdsToSettle],
  );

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
            { min: 0, field: "El valor neto del pedido" },
          ),
        0,
      ),
    [selectedSettleOrders],
  );

  const openSettleModal = () => {
    setSettleError("");
    setSettleGateway("ALL");
    setSelectedOrderIdsToSettle([]);
    setSettleDate(new Date().toISOString().slice(0, 10));
    setSettleAmountOverride("");
    setSettleReason("");
    setIsSettleOpen(true);
  };

  const toggleOrderToSettle = (orderId) => {
    setSelectedOrderIdsToSettle((prev) =>
      prev.includes(orderId)
        ? prev.filter((id) => id !== orderId)
        : [...prev, orderId],
    );
  };

  const handleConfirmSettle = async (e) => {
    e.preventDefault();
    setSettleError("");

    if (selectedOrderIdsToSettle.length === 0) {
      setSettleError(
        "Selecciona al menos un pedido por cobrar para conciliar.",
      );
      return;
    }

    const finalAmount =
      settleAmountOverride !== "" &&
      Number.isFinite(Number(settleAmountOverride))
        ? Number(settleAmountOverride)
        : suggestedSettleTotal;

    if (finalAmount <= 0) {
      setSettleError("El monto recibido debe ser mayor a $0.");
      return;
    }

    const defaultReason = `Desembolso ${settleGateway === "ALL" ? "pasarela" : settleGateway} (${selectedOrderIdsToSettle.length} pedido${selectedOrderIdsToSettle.length > 1 ? "s" : ""})`;

    setSettling(true);
    try {
      await settleOrdersPayout({
        orderIds: selectedOrderIdsToSettle,
        inflow_date: settleDate,
        amount: finalAmount,
        source_reason: settleReason.trim() || defaultReason,
      });
      setIsSettleOpen(false);
      await loadData();
    } catch (err) {
      setSettleError(
        err?.response?.data?.message ||
          err?.message ||
          "No se pudo registrar el abono.",
      );
    } finally {
      setSettling(false);
    }
  };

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
  };

  return {
    orders,
    setOrders,
    customers,
    setCustomers,
    products,
    setProducts,
    loading,
    hasLoaded,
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
    ordersPage,
    setOrdersPage,
    ordersPageSize,
    setOrdersPageSize: changeOrdersPageSize,
    changeOrdersPageSize,
    totalOrderPages,
    safeOrdersPage,
    paginatedOrders,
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
    handleUpdateOrder,
    handleConfirmStatusChange,
    openOrderDetail,
    openEditOrder,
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
    ...orderCreation,
    orderCreateForm: orderCreation,
    resetOrderForm: orderCreation.resetForm,
  };
}

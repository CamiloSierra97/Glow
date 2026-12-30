import { supabaseRest } from "../lib/supabaseApi";
import {
  calculateOrderFinancials,
  isNonRevenueOrderStatus,
  PAYMENT_METHODS,
} from "../lib/paymentRules";
import {
  toFiniteInteger,
  toFiniteNumber,
  toIsoDateOrNull,
  toNullableUuid,
  toRequiredUuid,
} from "./dataValidation";
import { requestSupabase } from "./serviceErrors";

const ALLOWED_ORDER_COLUMNS = new Set([
  "customer_id",
  "order_date",
  "channel",
  "payment_method",
  "shipping_company",
  "tracking_number",
  "shipping_cost",
  "shipping_cost_actual",
  "discount_amount",
  "total_amount",
  "status",
  "notes",
  "created_by",
  "wc_order_number",
  "external_ref",
  "gateway_fee",
  "net_amount",
  "payout_status",
  "payout_date",
  "cash_inflow_id",
  "expected_payout_date",
  "deleted",
]);

function toNullableWcOrderNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") {
    if (!Number.isInteger(value) || value < 0) {
      throw new TypeError(
        "El número de pedido de WooCommerce debe ser un entero válido.",
      );
    }
    return value;
  }
  const trimmed = String(value).trim();
  if (!/^\d+$/.test(trimmed)) {
    throw new TypeError(
      "El número de pedido de WooCommerce debe ser un entero válido.",
    );
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed)) {
    throw new TypeError(
      "El número de pedido de WooCommerce debe ser un entero válido.",
    );
  }
  return parsed;
}

function toNullableText(value) {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  return trimmed ? trimmed : null;
}

function pickAllowedOrderColumns(order) {
  const clean = {};
  for (const [key, value] of Object.entries(order)) {
    if (ALLOWED_ORDER_COLUMNS.has(key) && value !== undefined) {
      clean[key] = value;
    }
  }
  return clean;
}

function prepareOrderPayload(payload = {}) {
  const normalizedPayload = { ...payload };
  const uuidFields = {
    customer_id: "El cliente",
    created_by: "El creador del pedido",
    cash_inflow_id: "La entrada de caja",
    supplier_id: "El proveedor",
  };
  for (const [field, label] of Object.entries(uuidFields)) {
    if (Object.hasOwn(payload, field)) {
      normalizedPayload[field] = toNullableUuid(payload[field], label);
    }
  }

  const totalAmount = toFiniteNumber(payload.total_amount, 0, {
    min: 0,
    field: "El total del pedido",
  });
  const orderDate =
    toIsoDateOrNull(payload.order_date) ||
    new Date().toISOString().slice(0, 10);
  const financials = calculateOrderFinancials({
    totalAmount,
    paymentMethod: payload.payment_method,
    orderDate,
    status: payload.status,
  });
  const isNonRevenue = isNonRevenueOrderStatus(payload.status);
  const gatewayFeeValue =
    isNonRevenue ||
    payload.gateway_fee === undefined ||
    payload.gateway_fee === null ||
    payload.gateway_fee === ""
      ? financials.gateway_fee
      : payload.gateway_fee;
  const hasNetAmount =
    payload.net_amount !== undefined &&
    payload.net_amount !== null &&
    payload.net_amount !== "";
  const netAmountValue =
    isNonRevenue ||
    !hasNetAmount ||
    (Number(payload.net_amount) === 0 && financials.net_amount > 0)
      ? financials.net_amount
      : payload.net_amount;

  const prepared = {
    ...normalizedPayload,
    wc_order_number: toNullableWcOrderNumber(payload.wc_order_number),
    external_ref: toNullableText(payload.external_ref),
    shipping_company: toNullableText(payload.shipping_company),
    tracking_number: toNullableText(payload.tracking_number),
    notes: toNullableText(payload.notes),
    total_amount: totalAmount,
    shipping_cost: toFiniteNumber(payload.shipping_cost, 0, {
      min: 0,
      field: "El costo de envío",
    }),
    shipping_cost_actual: toFiniteNumber(payload.shipping_cost_actual, 0, {
      min: 0,
      field: "El costo real del envío",
    }),
    discount_amount: toFiniteNumber(payload.discount_amount, 0, {
      min: 0,
      field: "El descuento",
    }),
    order_date: orderDate,
    gateway_fee: toFiniteNumber(gatewayFeeValue, 0, {
      min: 0,
      field: "La comisión de pasarela",
    }),
    net_amount: toFiniteNumber(netAmountValue, 0, {
      min: 0,
      field: "El valor neto del pedido",
    }),
    payout_status: isNonRevenue
      ? financials.payout_status
      : (payload.payout_status ?? financials.payout_status),
    expected_payout_date: isNonRevenue
      ? null
      : toIsoDateOrNull(
          payload.expected_payout_date !== undefined
            ? payload.expected_payout_date
            : financials.expected_payout_date,
        ),
    payout_date: isNonRevenue
      ? null
      : toIsoDateOrNull(
          payload.payout_date !== undefined
            ? payload.payout_date
            : financials.payout_date,
        ),
  };

  return pickAllowedOrderColumns(prepared);
}

function normalizeOrderItem(item, index, { requireProductId = false } = {}) {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    throw new TypeError(`El producto ${index + 1} del pedido no es válido.`);
  }

  const normalized = {
    quantity: toFiniteInteger(item.quantity, 0, {
      min: 1,
      field: `La cantidad del producto ${index + 1}`,
    }),
    unit_price: toFiniteNumber(item.unit_price, 0, {
      min: 0,
      field: `El precio del producto ${index + 1}`,
    }),
    unit_cost: toFiniteNumber(item.unit_cost, 0, {
      min: 0,
      field: `El costo del producto ${index + 1}`,
    }),
  };

  if (requireProductId || Object.hasOwn(item, "product_id")) {
    normalized.product_id = toRequiredUuid(
      item.product_id,
      `El producto ${index + 1}`,
    );
  }
  if (Object.hasOwn(item, "order_id")) {
    normalized.order_id = toRequiredUuid(
      item.order_id,
      `El pedido del producto ${index + 1}`,
    );
  }

  return normalized;
}

function normalizeOrderItems(items, options) {
  if (!Array.isArray(items)) {
    throw new TypeError("Los productos del pedido deben ser una lista.");
  }
  return items.map((item, index) => normalizeOrderItem(item, index, options));
}

export async function getOrders() {
  const { data } = await requestSupabase(
    () =>
      supabaseRest.get("/orders", {
        params: {
          select:
            "*,customers(id,full_name,document_id,phone,email,city,address,notes)",
          deleted: "eq.false",
          order: "order_date.desc,created_at.desc",
        },
      }),
    "No se pudieron cargar los pedidos.",
  );

  return Array.isArray(data) ? data : [];
}

export async function getOrderItems(orderId) {
  const normalizedOrderId = toRequiredUuid(orderId, "El pedido");
  const { data } = await requestSupabase(
    () =>
      supabaseRest.get("/order_items", {
        params: {
          select:
            "id,order_id,product_id,quantity,unit_price,unit_cost,products(id,name,variant_name,sku,stock_qty,unit_cost,unit_price,brands(name))",
          order_id: `eq.${normalizedOrderId}`,
        },
      }),
    "No se pudieron cargar los productos del pedido.",
  );
  return Array.isArray(data) ? data : [];
}

export async function deleteOrder(id) {
  const orderId = toRequiredUuid(id, "El pedido");
  const { data } = await requestSupabase(
    () =>
      supabaseRest.post(
        "/rpc/delete_order_atomic",
        { p_order_id: orderId },
        {
          headers: {
            Prefer: "return=representation",
          },
        },
      ),
    "No se pudo eliminar el pedido.",
  );

  return Array.isArray(data) ? data[0] : data;
}

export async function createOrder(payload) {
  const body = prepareOrderPayload(payload);
  const hasWcNumber =
    body.wc_order_number !== null && body.wc_order_number !== undefined;

  const { data } = await requestSupabase(
    () =>
      supabaseRest.post("/orders", body, {
        params: hasWcNumber ? { on_conflict: "wc_order_number" } : undefined,
        headers: {
          Prefer: hasWcNumber
            ? "resolution=ignore-duplicates,return=representation"
            : "return=representation",
        },
      }),
    "No se pudo crear el pedido.",
  );

  return Array.isArray(data) ? data[0] : data;
}

export async function updateOrder(id, patch = {}) {
  const orderId = toRequiredUuid(id, "El pedido");

  const { data: existingRows } = await requestSupabase(
    () =>
      supabaseRest.get("/orders", {
        params: {
          select:
            "id,status,order_date,channel,payment_method,shipping_company,tracking_number,shipping_cost,shipping_cost_actual,discount_amount,total_amount,notes,payout_status,payout_date,expected_payout_date,cash_inflow_id",
          id: `eq.${orderId}`,
          limit: 1,
        },
      }),
    "No se pudieron consultar los datos actuales del pedido.",
  );
  const current = Array.isArray(existingRows) ? existingRows[0] : existingRows;
  if (!current?.id) {
    throw new Error("No se encontró el pedido para actualizar.");
  }
  if (current.cash_inflow_id) {
    throw new Error(
      "Este pedido ya está conciliado en caja. Deshaz o ajusta la conciliación antes de editarlo.",
    );
  }

  const nextPaymentMethod =
    patch.payment_method !== undefined
      ? String(patch.payment_method || "").trim()
      : current.payment_method;
  if (!PAYMENT_METHODS.includes(nextPaymentMethod)) {
    throw new TypeError("Selecciona un método de pago válido.");
  }

  const nextStatus = patch.status ?? current.status;
  const nextOrderDate =
    patch.order_date !== undefined
      ? toIsoDateOrNull(patch.order_date) || current.order_date
      : current.order_date;
  const nextTotalAmount =
    patch.total_amount !== undefined
      ? toFiniteNumber(patch.total_amount, 0, {
          min: 0,
          field: "El total del pedido",
        })
      : Number(current.total_amount ?? 0);
  const nextShippingCost =
    patch.shipping_cost !== undefined
      ? toFiniteNumber(patch.shipping_cost, 0, {
          min: 0,
          field: "El costo de envío",
        })
      : Number(current.shipping_cost ?? 0);
  const nextShippingActual =
    patch.shipping_cost_actual !== undefined
      ? toFiniteNumber(patch.shipping_cost_actual, 0, {
          min: 0,
          field: "El costo real del envío",
        })
      : Number(current.shipping_cost_actual ?? 0);
  const nextDiscountAmount =
    patch.discount_amount !== undefined
      ? toFiniteNumber(patch.discount_amount, 0, {
          min: 0,
          field: "El descuento",
        })
      : Number(current.discount_amount ?? 0);

  const financials = calculateOrderFinancials({
    totalAmount: nextTotalAmount,
    paymentMethod: nextPaymentMethod,
    orderDate: nextOrderDate,
    status: nextStatus,
  });

  const isNonRevenue = isNonRevenueOrderStatus(nextStatus);
  let payoutDate = financials.payout_date;
  if (
    !isNonRevenue &&
    financials.payout_status === "Recibido" &&
    current.payout_status === "Recibido" &&
    current.payout_date
  ) {
    try {
      payoutDate = toIsoDateOrNull(current.payout_date);
    } catch {
      payoutDate = financials.payout_date;
    }
  }

  const patchBody = pickAllowedOrderColumns({
    order_date: nextOrderDate,
    channel: patch.channel ?? current.channel,
    payment_method: nextPaymentMethod,
    shipping_company:
      patch.shipping_company !== undefined
        ? toNullableText(patch.shipping_company)
        : current.shipping_company,
    tracking_number:
      patch.tracking_number !== undefined
        ? toNullableText(patch.tracking_number)
        : current.tracking_number,
    shipping_cost: nextShippingCost,
    shipping_cost_actual: nextShippingActual,
    discount_amount: nextDiscountAmount,
    total_amount: nextTotalAmount,
    notes:
      patch.notes !== undefined ? toNullableText(patch.notes) : current.notes,
    gateway_fee: financials.gateway_fee,
    net_amount: financials.net_amount,
    payout_status: financials.payout_status,
    expected_payout_date: isNonRevenue ? null : financials.expected_payout_date,
    payout_date: isNonRevenue ? null : payoutDate,
  });

  const { data } = await requestSupabase(
    () =>
      supabaseRest.patch("/orders", patchBody, {
        params: {
          id: `eq.${orderId}`,
          cash_inflow_id: "is.null",
        },
        headers: {
          Prefer: "return=representation",
        },
      }),
    "No se pudo actualizar el pedido.",
  );

  const updatedOrder = Array.isArray(data) ? data[0] : data;
  if (!updatedOrder?.id) {
    throw new Error(
      "Supabase no confirmó la actualización del pedido. Verifica permisos RLS y que no se haya conciliado en caja.",
    );
  }

  return updatedOrder;
}

export async function updateOrderWithItems(id, patch = {}, items = []) {
  const orderId = toRequiredUuid(id, "El pedido");
  const normalizedItems = normalizeOrderItems(items, {
    requireProductId: true,
  });
  if (normalizedItems.length === 0) {
    throw new TypeError("El pedido debe tener al menos un producto.");
  }

  const { data: existingRows } = await requestSupabase(
    () =>
      supabaseRest.get("/orders", {
        params: {
          select:
            "id,status,order_date,channel,payment_method,shipping_company,tracking_number,shipping_cost,shipping_cost_actual,discount_amount,total_amount,notes,payout_status,payout_date,expected_payout_date,cash_inflow_id",
          id: `eq.${orderId}`,
          limit: 1,
        },
      }),
    "No se pudieron consultar los datos actuales del pedido.",
  );
  const current = Array.isArray(existingRows) ? existingRows[0] : existingRows;
  if (!current?.id) {
    throw new Error("No se encontró el pedido para actualizar.");
  }
  if (current.cash_inflow_id) {
    throw new Error(
      "Este pedido ya está conciliado en caja. Deshaz o ajusta la conciliación antes de editarlo.",
    );
  }

  const nextPaymentMethod =
    patch.payment_method !== undefined
      ? String(patch.payment_method || "").trim()
      : current.payment_method;
  if (!PAYMENT_METHODS.includes(nextPaymentMethod)) {
    throw new TypeError("Selecciona un método de pago válido.");
  }

  const nextStatus = patch.status ?? current.status;
  const nextOrderDate =
    patch.order_date !== undefined
      ? toIsoDateOrNull(patch.order_date) || current.order_date
      : current.order_date;
  const nextTotalAmount =
    patch.total_amount !== undefined
      ? toFiniteNumber(patch.total_amount, 0, {
          min: 0,
          field: "El total del pedido",
        })
      : Number(current.total_amount ?? 0);
  const nextShippingCost =
    patch.shipping_cost !== undefined
      ? toFiniteNumber(patch.shipping_cost, 0, {
          min: 0,
          field: "El costo de envío",
        })
      : Number(current.shipping_cost ?? 0);
  const nextShippingActual =
    patch.shipping_cost_actual !== undefined
      ? toFiniteNumber(patch.shipping_cost_actual, 0, {
          min: 0,
          field: "El costo real del envío",
        })
      : Number(current.shipping_cost_actual ?? 0);
  const nextDiscountAmount =
    patch.discount_amount !== undefined
      ? toFiniteNumber(patch.discount_amount, 0, {
          min: 0,
          field: "El descuento",
        })
      : Number(current.discount_amount ?? 0);

  const financials = calculateOrderFinancials({
    totalAmount: nextTotalAmount,
    paymentMethod: nextPaymentMethod,
    orderDate: nextOrderDate,
    status: nextStatus,
  });

  const isNonRevenue = isNonRevenueOrderStatus(nextStatus);
  let payoutDate = financials.payout_date;
  if (
    !isNonRevenue &&
    financials.payout_status === "Recibido" &&
    current.payout_status === "Recibido" &&
    current.payout_date
  ) {
    try {
      payoutDate = toIsoDateOrNull(current.payout_date);
    } catch {
      payoutDate = financials.payout_date;
    }
  }

  const orderPatch = pickAllowedOrderColumns({
    order_date: nextOrderDate,
    channel: patch.channel ?? current.channel,
    payment_method: nextPaymentMethod,
    shipping_company:
      patch.shipping_company !== undefined
        ? toNullableText(patch.shipping_company)
        : current.shipping_company,
    tracking_number:
      patch.tracking_number !== undefined
        ? toNullableText(patch.tracking_number)
        : current.tracking_number,
    shipping_cost: nextShippingCost,
    shipping_cost_actual: nextShippingActual,
    discount_amount: nextDiscountAmount,
    total_amount: nextTotalAmount,
    notes:
      patch.notes !== undefined ? toNullableText(patch.notes) : current.notes,
    gateway_fee: financials.gateway_fee,
    net_amount: financials.net_amount,
    payout_status: financials.payout_status,
    expected_payout_date: isNonRevenue ? null : financials.expected_payout_date,
    payout_date: isNonRevenue ? null : payoutDate,
  });

  const { data } = await requestSupabase(
    () =>
      supabaseRest.post(
        "/rpc/update_order_atomic",
        {
          p_order_id: orderId,
          p_order: orderPatch,
          p_items: normalizedItems,
        },
        {
          headers: {
            Prefer: "return=representation",
          },
        },
      ),
    "No se pudo actualizar el pedido con sus productos.",
  );

  const updatedOrder = Array.isArray(data) ? data[0] : data;
  if (!updatedOrder?.id) {
    throw new Error(
      "Supabase no confirmó la actualización atómica del pedido. Verifica permisos RLS y que no se haya conciliado en caja.",
    );
  }

  return updatedOrder;
}

export async function updateOrderStatus(id, status, currentOrder = null) {
  const orderId = toRequiredUuid(id, "El pedido");
  let orderForUpdate = currentOrder;

  if (!orderForUpdate) {
    const { data } = await requestSupabase(
      () =>
        supabaseRest.get("/orders", {
          params: {
            select:
              "id,status,total_amount,payment_method,order_date,payout_status,payout_date",
            id: `eq.${orderId}`,
            limit: 1,
          },
        }),
      "No se pudieron consultar los datos financieros del pedido.",
    );
    orderForUpdate = Array.isArray(data) ? data[0] : data;
    if (!orderForUpdate?.id) {
      throw new Error(
        "No se encontró el pedido para recalcular sus valores financieros.",
      );
    }
  }

  const isReactivating =
    orderForUpdate &&
    isNonRevenueOrderStatus(orderForUpdate.status) &&
    !isNonRevenueOrderStatus(status);
  let patchBody;
  if (isNonRevenueOrderStatus(status)) {
    const financials = calculateOrderFinancials({
      totalAmount: orderForUpdate.total_amount,
      paymentMethod: orderForUpdate.payment_method,
      orderDate: orderForUpdate.order_date,
      status,
    });
    patchBody = {
      status,
      gateway_fee: financials.gateway_fee,
      net_amount: financials.net_amount,
      payout_status: financials.payout_status,
      expected_payout_date: null,
      payout_date: null,
    };
  } else if (orderForUpdate) {
    const financials = calculateOrderFinancials({
      totalAmount: orderForUpdate.total_amount,
      paymentMethod: orderForUpdate.payment_method,
      orderDate: orderForUpdate.order_date,
      status,
    });
    let payoutDate = financials.payout_date;
    if (isReactivating) {
      payoutDate = null;
      if (
        orderForUpdate.payout_status === "Recibido" &&
        orderForUpdate.payout_date
      ) {
        try {
          payoutDate = toIsoDateOrNull(orderForUpdate.payout_date);
        } catch {
          payoutDate = null;
        }
      }
    }
    patchBody = {
      status,
      gateway_fee: financials.gateway_fee,
      net_amount: financials.net_amount,
      payout_status: financials.payout_status,
      expected_payout_date: financials.expected_payout_date,
      payout_date: payoutDate,
    };
  } else {
    patchBody = { status };
  }

  const { data } = await requestSupabase(
    () =>
      supabaseRest.post(
        "/rpc/update_order_status_atomic",
        {
          p_order_id: orderId,
          p_status: status,
          p_financials: {
            gateway_fee: patchBody.gateway_fee,
            net_amount: patchBody.net_amount,
            payout_status: patchBody.payout_status,
            expected_payout_date: patchBody.expected_payout_date,
            payout_date: patchBody.payout_date,
          },
        },
        {
          headers: {
            Prefer: "return=representation",
          },
        },
      ),
    "No se pudo actualizar el estado del pedido.",
  );

  const updatedOrder = Array.isArray(data) ? data[0] : data;
  if (!updatedOrder?.id) {
    throw new Error(
      "Supabase no confirmó el cambio de estado. El pedido no se actualizó; verifica permisos RLS y que el pedido exista.",
    );
  }
  if (updatedOrder.status !== status) {
    throw new Error(
      "Supabase no guardó el estado solicitado. Recarga los pedidos e inténtalo de nuevo.",
    );
  }

  return updatedOrder;
}

export async function updateOrderPaymentMethod(
  id,
  paymentMethod,
  { confirmReceivedChange = false } = {},
) {
  const orderId = toRequiredUuid(id, "El pedido");
  const nextPaymentMethod = String(paymentMethod || "").trim();
  if (!PAYMENT_METHODS.includes(nextPaymentMethod)) {
    throw new TypeError("Selecciona un método de pago válido.");
  }

  const { data: orderData } = await requestSupabase(
    () =>
      supabaseRest.get("/orders", {
        params: {
          select:
            "id,status,payment_method,total_amount,order_date,payout_status,payout_date,cash_inflow_id",
          id: `eq.${orderId}`,
          limit: 1,
        },
      }),
    "No se pudieron consultar los datos del pedido.",
  );
  const order = Array.isArray(orderData) ? orderData[0] : orderData;
  if (!order?.id) {
    throw new Error(
      "No se encontró el pedido para actualizar su método de pago.",
    );
  }
  if (order.payment_method === nextPaymentMethod) return order;
  if (order.cash_inflow_id) {
    throw new Error(
      "Este pedido ya está conciliado en caja. Deshaz o ajusta la conciliación antes de cambiar el método de pago.",
    );
  }
  if (order.payout_status === "Recibido" && !confirmReceivedChange) {
    throw new Error(
      "El recaudo ya figura como recibido. Confirma el cambio para recalcular los valores financieros.",
    );
  }

  const financials = calculateOrderFinancials({
    totalAmount: order.total_amount,
    paymentMethod: nextPaymentMethod,
    orderDate: order.order_date,
    status: order.status,
  });
  let payoutDate = financials.payout_date;
  if (
    financials.payout_status === "Recibido" &&
    order.payout_status === "Recibido" &&
    order.payout_date
  ) {
    try {
      payoutDate = toIsoDateOrNull(order.payout_date);
    } catch {
      payoutDate = financials.payout_date;
    }
  }

  const patchBody = {
    payment_method: nextPaymentMethod,
    gateway_fee: financials.gateway_fee,
    net_amount: financials.net_amount,
    payout_status: financials.payout_status,
    expected_payout_date: financials.expected_payout_date,
    payout_date: payoutDate,
  };
  const { data } = await requestSupabase(
    () =>
      supabaseRest.patch("/orders", patchBody, {
        params: {
          id: `eq.${orderId}`,
          cash_inflow_id: "is.null",
        },
        headers: {
          Prefer: "return=representation",
        },
      }),
    "No se pudo actualizar el método de pago del pedido.",
  );
  const updatedOrder = Array.isArray(data) ? data[0] : data;
  if (!updatedOrder?.id || updatedOrder.payment_method !== nextPaymentMethod) {
    throw new Error(
      "Supabase no confirmó el cambio de método de pago. El pedido pudo conciliarse mientras se editaba; vuelve a cargarlo y verifica los permisos.",
    );
  }

  return updatedOrder;
}

export async function createOrderItems(orderId, items) {
  const normalizedOrderId = toRequiredUuid(orderId, "El pedido");
  const normalizedItems = normalizeOrderItems(items, {
    requireProductId: true,
  }).map((item) => ({
    ...item,
    order_id: normalizedOrderId,
  }));
  const { data } = await requestSupabase(
    () =>
      supabaseRest.post("/order_items", normalizedItems, {
        headers: {
          Prefer: "return=representation",
        },
      }),
    "No se pudieron guardar los productos del pedido.",
  );
  return data;
}

export async function createOrderWithItems(payload, items = []) {
  const orderPayload = prepareOrderPayload(payload);
  const normalizedItems = normalizeOrderItems(items, {
    requireProductId: true,
  });

  const { data } = await requestSupabase(
    () =>
      supabaseRest.post(
        "/rpc/create_order_atomic",
        {
          p_order: orderPayload,
          p_items: normalizedItems,
        },
        {
          headers: {
            Prefer: "return=representation",
          },
        },
      ),
    "No se pudo crear el pedido con sus productos.",
  );

  return Array.isArray(data) ? data[0] : data;
}

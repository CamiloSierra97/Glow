import { isNonRevenueOrderStatus } from "../../../lib/paymentRules.js";

export const STORAGE_LAYOUT_KEY = "glow_dashboard_layout_v2";
export const STORAGE_CHARTS_KEY = "glow_dashboard_charts_v2";
export const STORAGE_VISIBILITY_KEY = "glow_dashboard_visibility_v2";

export const DEFAULT_SECTION_ORDER = [
  "kpis",
  "discounts",
  "alerts",
  "charts",
  "rankings",
  "joins",
];

export const SECTION_LABELS = {
  kpis: "KPIs principales (Ventas, Pedidos, Ticket, Devoluciones)",
  discounts: "Descuentos, Gastos y Utilidad",
  alerts: "Alertas de operación",
  charts: "Gráficas comparativas",
  rankings: "Top 10 Artículos y Principales Clientes",
  joins: "Cruce visual de tablas (Joins) y Utilidades",
};

export const formatCOP = (value) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(Number(value)) ? Number(value) : 0);

export const formatNumber = (value) =>
  new Intl.NumberFormat("es-CO", {
    maximumFractionDigits: 0,
  }).format(Number.isFinite(Number(value)) ? Number(value) : 0);

export function parseDiscountAmount(order) {
  const raw =
    order?.discount_amount ?? order?.discount ?? order?.total_discount ?? 0;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

export function getDateOnly(rawDate) {
  return String(rawDate || "").slice(0, 10);
}

export function getISOWeekString(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((date - yearStart) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function matchesDateFilter(dateStr, filterConfig) {
  const clean = getDateOnly(dateStr);
  const {
    periodType,
    dayValue,
    weekValue,
    monthValue,
    yearValue,
    rangeFrom,
    rangeTo,
  } = filterConfig;

  if (periodType === "ALL") return true;
  if (!clean) return false;

  if (periodType === "DAY") {
    return !dayValue || clean === dayValue;
  }
  if (periodType === "WEEK") {
    return !weekValue || getISOWeekString(clean) === weekValue;
  }
  if (periodType === "MONTH") {
    return !monthValue || clean.startsWith(monthValue);
  }
  if (periodType === "YEAR") {
    return !yearValue || clean.startsWith(yearValue);
  }
  if (periodType === "RANGE") {
    if (rangeFrom && clean < rangeFrom) return false;
    if (rangeTo && clean > rangeTo) return false;
    return true;
  }
  return true;
}

export function readStoredJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function sortDashboardCustomers(customers, sortBy = "totalSpent") {
  return [...customers].sort((a, b) =>
    sortBy === "ordersCount"
      ? b.ordersCount - a.ordersCount || b.totalSpent - a.totalSpent
      : b.totalSpent - a.totalSpent || b.ordersCount - a.ordersCount,
  );
}

function normalizeText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .toLowerCase();
}

export function isInventoryPurchaseExpense(expense) {
  const normalizedCategory = normalizeText(expense?.category);
  return [
    "inventario / mercancia",
    "inventario",
    "compra inventario",
    "mercancia",
    "compra mercancia",
  ].includes(normalizedCategory);
}

export function calculateDashboardMetrics({
  filteredOrders = [],
  orders = [],
  itemsByOrder = new Map(),
  productMap = new Map(),
  customerMap = new Map(),
  selectedBrand = "TODAS",
  dateFilterConfig = { periodType: "ALL" },
  periodType = "ALL",
  expenses = [],
  cashInflows = [],
  products = [],
}) {
  const isCancelled = (status) =>
    isNonRevenueOrderStatus(status) ||
    ["cancelada", "devuelto", "devuelta", "anulado"].includes(
      normalizeText(status),
    );

  let grossSales = 0;
  let netSales = 0;
  let totalDiscounts = 0;
  let discountedOrdersCount = 0;
  let returnedOrCancelledCount = 0;
  let returnedOrCancelledAmount = 0;
  let validOrdersCount = 0;
  let unitsSold = 0;
  let missingCostUnitsCount = 0;
  let cogsSold = 0;

  const statusCounts = new Map();
  const customerSpend = new Map();
  const itemStats = new Map();
  const brandStats = new Map();
  const timelineSeries = new Map();
  const joinedRows = [];

  const bucketKeyForDate = (dateStr) => {
    if (!dateStr) return "Sin fecha";
    if (["DAY", "WEEK", "MONTH"].includes(periodType)) return dateStr;
    return dateStr.slice(0, 7);
  };

  for (const order of filteredOrders) {
    const status = order.status || "Sin estado";
    statusCounts.set(status, (statusCounts.get(status) ?? 0) + 1);

    const amount = Number(order.total_amount ?? 0);
    const orderNet = Number(order.net_amount ?? order.total_amount ?? 0);
    const discount = parseDiscountAmount(order);
    const dateStr = getDateOnly(order.order_date || order.created_at);
    const bucketKey = bucketKeyForDate(dateStr);

    if (!timelineSeries.has(bucketKey)) {
      timelineSeries.set(bucketKey, {
        label: bucketKey,
        ventasNetas: 0,
        gastos: 0,
        comprasInventario: 0,
      });
    }

    if (isCancelled(status)) {
      returnedOrCancelledCount += 1;
      returnedOrCancelledAmount += amount;
      continue;
    }

    validOrdersCount += 1;
    grossSales += amount + discount;
    netSales += orderNet;
    if (discount > 0) {
      totalDiscounts += discount;
      discountedOrdersCount += 1;
    }

    timelineSeries.get(bucketKey).ventasNetas += orderNet;

    const customerId = order.customer_id;
    const customer = order.customers || customerMap.get(customerId);
    const customerName = customer?.full_name || "Cliente sin nombre";
    const customerKey = customerId || customerName;
    const customerStats = customerSpend.get(customerKey) || {
      id: customerId || null,
      name: customerName,
      city: customer?.city || customer?.phone || "—",
      ordersCount: 0,
      totalSpent: 0,
    };
    customerStats.ordersCount += 1;
    customerStats.totalSpent += orderNet;
    customerSpend.set(customerKey, customerStats);

    const lineItems = itemsByOrder.get(order.id) || [];
    const rawLinesSubtotal = lineItems.reduce((sum, item) => {
      const product = item.products || productMap.get(item.product_id);
      const quantity = Number(item.quantity ?? 0);
      const rawUnitPrice = Number(item.unit_price ?? 0);
      const unitPrice =
        rawUnitPrice > 0 ? rawUnitPrice : Number(product?.unit_price ?? 0);
      return sum + quantity * unitPrice;
    }, 0);

    for (const item of lineItems) {
      const product = item.products || productMap.get(item.product_id);
      const quantity = Number(item.quantity ?? 0);
      const rawUnitPrice = Number(item.unit_price ?? 0);
      const fallbackUnitPrice = Number(product?.unit_price ?? 0);
      const unitPrice = rawUnitPrice > 0 ? rawUnitPrice : fallbackUnitPrice;
      const lineSubtotal = quantity * unitPrice;
      const lineNetShare =
        rawLinesSubtotal > 0
          ? (lineSubtotal / rawLinesSubtotal) * orderNet
          : lineItems.length > 0
            ? orderNet / lineItems.length
            : orderNet;
      const rawUnitCost = Number(item.unit_cost ?? 0);
      const fallbackUnitCost = Number(product?.unit_cost ?? 0);
      const unitCost = rawUnitCost > 0 ? rawUnitCost : fallbackUnitCost;
      const brandName =
        product?.brands?.name || product?.brand_name || "Sin marca";
      const itemName = product
        ? `${product.name}${product.variant_name ? ` (${product.variant_name})` : ""}`
        : `Producto #${String(item.product_id || "").slice(0, 6)}`;

      if (selectedBrand !== "TODAS" && brandName !== selectedBrand) continue;

      if (unitCost <= 0 && quantity > 0) {
        missingCostUnitsCount += quantity;
      }

      unitsSold += quantity;
      cogsSold += quantity * unitCost;

      const itemStatsForName = itemStats.get(itemName) || {
        name: itemName,
        brand: brandName,
        units: 0,
        netSales: 0,
        productIds: new Set(),
      };
      itemStatsForName.units += quantity;
      itemStatsForName.netSales += lineNetShare;
      const productId = item.product_id || product?.id;
      if (productId) itemStatsForName.productIds.add(productId);
      itemStats.set(itemName, itemStatsForName);

      const brandStatsForName = brandStats.get(brandName) || {
        name: brandName,
        units: 0,
        netSales: 0,
      };
      brandStatsForName.units += quantity;
      brandStatsForName.netSales += lineNetShare;
      brandStats.set(brandName, brandStatsForName);

      joinedRows.push({
        id: item.id || `${order.id}-${item.product_id}`,
        orderId: order.id,
        customerId: customerId || null,
        productId: item.product_id || product?.id || null,
        date: dateStr || "—",
        orderNumber:
          order.wc_order_number || String(order.id || "").slice(0, 8),
        customerName,
        brandName,
        productName: itemName,
        qty: quantity,
        netValue: lineNetShare > 0 ? lineNetShare : orderNet,
        status,
      });
    }
  }

  const filteredExpenses = expenses.filter((expense) =>
    matchesDateFilter(
      expense.expense_date || expense.created_at,
      dateFilterConfig,
    ),
  );
  const totalExpenses = filteredExpenses.reduce(
    (total, expense) => total + Number(expense.amount ?? 0),
    0,
  );
  const totalInventoryPurchases = filteredExpenses
    .filter((expense) => isInventoryPurchaseExpense(expense))
    .reduce((total, expense) => total + Number(expense.amount ?? 0), 0);
  const totalOperatingExpenses = filteredExpenses
    .filter((expense) => !isInventoryPurchaseExpense(expense))
    .reduce((total, expense) => total + Number(expense.amount ?? 0), 0);

  for (const expense of filteredExpenses) {
    const dateStr = getDateOnly(expense.expense_date || expense.created_at);
    const bucketKey = bucketKeyForDate(dateStr);
    if (!timelineSeries.has(bucketKey)) {
      timelineSeries.set(bucketKey, {
        label: bucketKey,
        ventasNetas: 0,
        gastos: 0,
        comprasInventario: 0,
      });
    }
    const amount = Number(expense.amount ?? 0);
    if (isInventoryPurchaseExpense(expense)) {
      timelineSeries.get(bucketKey).comprasInventario += amount;
    } else {
      timelineSeries.get(bucketKey).gastos += amount;
    }
  }

  const filteredInflows = cashInflows.filter((inflow) =>
    matchesDateFilter(
      inflow.inflow_date || inflow.created_at,
      dateFilterConfig,
    ),
  );
  const totalInflows = filteredInflows.reduce(
    (total, inflow) => total + Number(inflow.amount ?? 0),
    0,
  );

  const avgTicket = validOrdersCount > 0 ? netSales / validOrdersCount : 0;
  const grossProfitEst = netSales - cogsSold;
  const operatingProfitEst = grossProfitEst - totalOperatingExpenses;
  const discountRatePct =
    grossSales > 0 ? (totalDiscounts / grossSales) * 100 : 0;

  const topItems = Array.from(itemStats.values())
    .map(({ productIds, ...item }) => ({
      ...item,
      productIds: Array.from(productIds),
      productId:
        productIds.size === 1 ? productIds.values().next().value : null,
    }))
    .sort((a, b) => b.netSales - a.netSales || b.units - a.units)
    .slice(0, 10);
  const topBrands = Array.from(brandStats.values()).sort(
    (a, b) => b.netSales - a.netSales || b.units - a.units,
  );
  const topCustomers = Array.from(customerSpend.values()).sort(
    (a, b) => b.totalSpent - a.totalSpent || b.ordersCount - a.ordersCount,
  );
  const recurringCustomersCount = topCustomers.filter(
    (customer) => customer.ordersCount >= 2,
  ).length;
  const chartData = Array.from(timelineSeries.values())
    .filter((row) => row.label !== "Sin fecha")
    .sort((a, b) => a.label.localeCompare(b.label))
    .slice(-14);

  const activeProducts = products.filter(
    (product) => product.active !== false && product.deleted !== true,
  );
  const stockValueCost = activeProducts.reduce((sum, product) => {
    const qty = Math.max(0, Number(product.stock_qty ?? 0));
    const cost = Math.max(0, Number(product.unit_cost ?? 0));
    return sum + qty * cost;
  }, 0);
  const stockValueRetail = activeProducts.reduce((sum, product) => {
    const qty = Math.max(0, Number(product.stock_qty ?? 0));
    const price = Math.max(0, Number(product.unit_price ?? 0));
    return sum + qty * price;
  }, 0);
  const stockUnitsTotal = activeProducts.reduce(
    (sum, product) => sum + Math.max(0, Number(product.stock_qty ?? 0)),
    0,
  );
  const stockValueCost = activeProducts.reduce((sum, product) => {
    const qty = Math.max(0, Number(product.stock_qty ?? 0));
    const cost = Math.max(0, Number(product.unit_cost ?? 0));
    return sum + qty * cost;
  }, 0);
  const stockValueRetail = activeProducts.reduce((sum, product) => {
    const qty = Math.max(0, Number(product.stock_qty ?? 0));
    const price = Math.max(0, Number(product.unit_price ?? 0));
    return sum + qty * price;
  }, 0);
  const stockUnitsTotal = activeProducts.reduce(
    (sum, product) => sum + Math.max(0, Number(product.stock_qty ?? 0)),
    0,
  );
  const outOfStockProducts = activeProducts.filter(
    (product) => Number(product.stock_qty ?? 0) === 0,
  );
  const lowStockProducts = activeProducts.filter((product) => {
    const quantity = Number(product.stock_qty ?? 0);
    return quantity > 0 && quantity <= 3;
  });
  const pendingPayoutOrders = orders.filter(
    (order) =>
      !isCancelled(order.status) &&
      String(order.payout_status || "").toLowerCase() === "por cobrar",
  );
  const missingPricingWithStock = activeProducts.filter(
    (product) =>
      Number(product.stock_qty ?? 0) > 0 &&
      (Number(product.unit_price ?? 0) <= 0 ||
        Number(product.unit_cost ?? 0) <= 0),
  );
  const zeroStockNoPriceProducts = activeProducts.filter(
    (product) =>
      Number(product.stock_qty ?? 0) === 0 &&
      (Number(product.unit_price ?? 0) <= 0 ||
        Number(product.unit_cost ?? 0) <= 0),
  );
  const missingUnitPriceProducts = activeProducts.filter(
    (product) => Number(product.unit_price ?? 0) <= 0,
  );
  const missingUnitCostProducts = activeProducts.filter(
    (product) => Number(product.unit_cost ?? 0) <= 0,
  );
  const negativeOrZeroMarginProducts = activeProducts.filter((product) => {
    const cost = Number(product.unit_cost ?? 0);
    const price = Number(product.unit_price ?? 0);
    return price > 0 && cost >= price;
  });
  const nameCounts = activeProducts.reduce((counts, product) => {
    const key = String(product.name ?? "")
      .trim()
      .toLowerCase();
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    return counts;
  }, new Map());
  const duplicateNameProducts = activeProducts.filter((product) => {
    const key = String(product.name ?? "")
      .trim()
      .toLowerCase();
    return Boolean(key) && (nameCounts.get(key) ?? 0) > 1;
  });

  return {
    totalOrders: filteredOrders.length,
    validOrdersCount,
    statusBreakdown: Array.from(statusCounts.entries()),
    grossSales,
    netSales,
    avgTicket,
    unitsSold,
    missingCostUnitsCount,
    returnedOrCancelledCount,
    returnedOrCancelledAmount,
    totalDiscounts,
    discountedOrdersCount,
    discountRatePct,
    totalExpenses,
    totalOperatingExpenses,
    totalInventoryPurchases,
    stockValueCost,
    stockValueRetail,
    stockUnitsTotal,
    totalInflows,
    grossProfitEst,
    operatingProfitEst,
    recurringCustomersCount,
    topItems,
    topBrands,
    topCustomers,
    chartData,
    joinedRows: joinedRows.slice(0, 20),
    alerts: {
      outOfStockCount: outOfStockProducts.length,
      lowStockCount: lowStockProducts.length,
      pendingPayoutCount: pendingPayoutOrders.length,
      pendingPayoutAmount: pendingPayoutOrders.reduce(
        (total, order) =>
          total + Number(order.net_amount ?? order.total_amount ?? 0),
        0,
      ),
      missingPricingWithStockCount: missingPricingWithStock.length,
      zeroStockNoPriceCount: zeroStockNoPriceProducts.length,
      consistencyAlerts: {
        missingUnitPriceCount: missingUnitPriceProducts.length,
        missingUnitCostCount: missingUnitCostProducts.length,
        duplicateNameCount: duplicateNameProducts.length,
        badMarginCount: negativeOrZeroMarginProducts.length,
      },
    },
  };
}

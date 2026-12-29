import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateDashboardMetrics,
  sortDashboardCustomers,
} from "./dashboardHelpers.js";

test("calculateDashboardMetrics aggregates KPIs, returns, stock value, and rankings", () => {
  const product = {
    id: "product-1",
    name: "Serum",
    unit_price: 50,
    unit_cost: 20,
    stock_qty: 2,
    active: true,
    brands: { name: "Glow" },
  };
  const orders = [
    {
      id: "order-1",
      customer_id: "customer-1",
      status: "Pagado",
      total_amount: 100,
      net_amount: 90,
      discount_amount: 10,
      order_date: "2026-03-02",
      payout_status: "Por cobrar",
      wc_order_number: 123,
    },
    {
      id: "order-2",
      customer_id: "customer-1",
      status: "Devolución",
      total_amount: 50,
      net_amount: 0,
      order_date: "2026-03-03",
      payout_status: "No aplica",
    },
  ];
  const metrics = calculateDashboardMetrics({
    filteredOrders: orders,
    orders,
    itemsByOrder: new Map([
      [
        "order-1",
        [
          {
            id: "line-1",
            product_id: product.id,
            quantity: 2,
            unit_price: 50,
            unit_cost: 20,
          },
        ],
      ],
    ]),
    productMap: new Map([[product.id, product]]),
    customerMap: new Map([
      ["customer-1", { full_name: "Ana", city: "Bogotá" }],
    ]),
    dateFilterConfig: { periodType: "ALL" },
    expenses: [
      {
        expense_date: "2026-03-02",
        category: "Inventario",
        amount: 30,
      },
      { expense_date: "2026-03-02", category: "Arriendo", amount: 5 },
    ],
    cashInflows: [{ inflow_date: "2026-03-02", amount: 20 }],
    products: [
      product,
      {
        id: "product-2",
        name: "Sin precio",
        stock_qty: 0,
        unit_cost: 0,
        unit_price: 0,
        active: true,
      },
    ],
  });

  assert.equal(metrics.totalOrders, 2);
  assert.equal(metrics.validOrdersCount, 1);
  assert.equal(metrics.grossSales, 110);
  assert.equal(metrics.netSales, 90);
  assert.equal(metrics.avgTicket, 90);
  assert.equal(metrics.returnedOrCancelledCount, 1);
  assert.equal(metrics.returnedOrCancelledAmount, 50);
  assert.equal(metrics.totalDiscounts, 10);
  assert.equal(metrics.totalExpenses, 35);
  assert.equal(metrics.totalInventoryPurchases, 30);
  assert.equal(metrics.totalOperatingExpenses, 5);
  assert.equal(metrics.stockValueCost, 40);
  assert.equal(metrics.stockValueRetail, 100);
  assert.equal(metrics.stockUnitsTotal, 2);
  assert.equal(metrics.totalInflows, 20);
  assert.equal(metrics.grossProfitEst, 50);
  assert.equal(metrics.operatingProfitEst, 45);
  assert.equal(metrics.topItems[0].productId, "product-1");
  assert.equal(metrics.topItems[0].netSales, 90);
  assert.equal(metrics.topCustomers[0].name, "Ana");
  assert.equal(metrics.topCustomers[0].totalSpent, 90);
  assert.equal(metrics.alerts.pendingPayoutCount, 1);
  assert.equal(metrics.alerts.pendingPayoutAmount, 90);
  assert.equal(metrics.alerts.outOfStockCount, 1);
  assert.equal(metrics.alerts.lowStockCount, 1);
  assert.equal(metrics.joinedRows[0].orderNumber, 123);
});

test("sortDashboardCustomers uses selected metric and does not mutate input", () => {
  const customers = [
    { id: "a", ordersCount: 4, totalSpent: 100 },
    { id: "b", ordersCount: 2, totalSpent: 500 },
    { id: "c", ordersCount: 4, totalSpent: 300 },
  ];

  assert.deepEqual(
    sortDashboardCustomers(customers).map((customer) => customer.id),
    ["b", "c", "a"],
  );
  assert.deepEqual(
    sortDashboardCustomers(customers, "ordersCount").map(
      (customer) => customer.id,
    ),
    ["c", "a", "b"],
  );
  assert.deepEqual(
    customers.map((customer) => customer.id),
    ["a", "b", "c"],
  );
});

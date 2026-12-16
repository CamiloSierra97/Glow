import test from "node:test";
import assert from "node:assert/strict";
import {
  buildInventoryBrandTabs,
  calculateInventoryKpis,
  calculateInventoryProductMetrics,
  calculateInventoryProductPreview,
  filterInventoryProducts,
} from "./inventoryHelpers.js";

test("buildInventoryBrandTabs counts and sorts brands", () => {
  const tabs = buildInventoryBrandTabs([
    { brands: { name: "Zeta" } },
    { brand_name: "Alpha" },
    { name: "Sin marca" },
  ]);

  assert.deepEqual(tabs, [
    { name: "TODAS", count: 3 },
    { name: "Alpha", count: 1 },
    { name: "Sin marca", count: 1 },
    { name: "Zeta", count: 1 },
  ]);
});

test("filterInventoryProducts combines search and issue filters", () => {
  const products = [
    {
      id: "one",
      name: "Serum Glow",
      variant_name: "Día",
      sku: "SG-1",
      brand_name: "Glow",
      stock_qty: 2,
      unit_cost: 10,
      unit_price: 20,
    },
    {
      id: "two",
      name: " serum glow ",
      brand_name: "Glow",
      stock_qty: 0,
      unit_cost: 10,
      unit_price: 20,
    },
    {
      id: "three",
      name: "Crema",
      brand_name: "Otra",
      stock_qty: 1,
      unit_cost: 20,
      unit_price: 20,
    },
  ];

  assert.deepEqual(
    filterInventoryProducts(products, {
      search: "sg-1",
      selectedBrand: "Glow",
    }).map((product) => product.id),
    ["one"],
  );
  assert.deepEqual(
    filterInventoryProducts(products, { issueFilter: "duplicate_name" }).map(
      (product) => product.id,
    ),
    ["one", "two"],
  );
  assert.deepEqual(
    filterInventoryProducts(products, {
      stockFilter: "out_of_stock",
      selectedBrand: "Glow",
    }).map((product) => product.id),
    ["two"],
  );
});

test("filterInventoryProducts filters stock levels and sorts with the chosen inventory order", () => {
  const products = [
    { id: "low", name: "Ácido glicólico 2", stock_qty: 3, unit_price: 40 },
    { id: "out", name: "Crema", stock_qty: 0, unit_price: 30 },
    { id: "high", name: "Ácido glicólico 10", stock_qty: 12, unit_price: 20 },
    { id: "one", name: "Serum", stock_qty: 1, unit_price: 50 },
  ];

  assert.deepEqual(
    filterInventoryProducts(products, {
      stockFilter: "low_stock",
      lowStockThreshold: 3,
      sortBy: "stock_asc",
    }).map((product) => product.id),
    ["one", "low"],
  );
  assert.deepEqual(
    filterInventoryProducts(products, { search: "acido", sortBy: "name_asc" }).map(
      (product) => product.id,
    ),
    ["low", "high"],
  );
  assert.deepEqual(
    filterInventoryProducts(products, { sortBy: "price_desc" }).map((product) => product.id),
    ["one", "low", "out", "high"],
  );
});

test("calculateInventoryKpis totals filtered stock and handles zero investment", () => {
  const kpis = calculateInventoryKpis([
    { stock_qty: "2", unit_cost: "10", unit_price: "25" },
    { stock_qty: 0, unit_cost: 0, unit_price: 0 },
  ]);

  assert.deepEqual(kpis, {
    units: 2,
    investment: 20,
    potentialSale: 50,
    profit: 30,
    outOfStock: 1,
    costMarkupPct: 150,
  });
  assert.equal(calculateInventoryKpis([{ stock_qty: 1, unit_cost: 0 }]).costMarkupPct, 0);
});

test("calculateInventoryProductMetrics and preview preserve zero-cost behavior", () => {
  assert.deepEqual(
    calculateInventoryProductMetrics({
      stock_qty: 0,
      unit_cost: 0,
      unit_price: 100,
    }),
    {
      quantity: 0,
      cost: 0,
      price: 100,
      unitProfit: 100,
      totalInvestment: 0,
      totalStockProfit: 0,
      unitMarkupPct: 0,
      totalMarkupPct: 0,
    },
  );
  assert.deepEqual(
    calculateInventoryProductPreview({
      stock_qty: "3",
      unit_cost: "10",
      unit_price: "15",
    }),
    {
      unitProfit: 5,
      totalInv: 30,
      totalProfit: 15,
      unitMarkupPct: 50,
    },
  );
});

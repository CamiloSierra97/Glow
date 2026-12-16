import assert from "node:assert/strict";
import test from "node:test";
import { filterOrderProducts, isValidCustomerName } from "./orderUtils.js";

const products = [
  {
    id: "one",
    name: "Ácido Hialurónico",
    variant_name: "30 ml",
    sku: "AH-30",
    brands: { name: "Glow Labs" },
  },
  {
    id: "two",
    name: "Crema hidratante",
    sku: "CH-10",
    brand_name: "Glow Labs",
  },
];

test("filterOrderProducts busca por nombre sin distinguir tildes", () => {
  assert.deepEqual(
    filterOrderProducts(products, "acido hialuronico").map((product) => product.id),
    ["one"],
  );
});

test("filterOrderProducts busca por variante, SKU y marca", () => {
  assert.deepEqual(
    filterOrderProducts(products, "30 ml").map((product) => product.id),
    ["one"],
  );
  assert.deepEqual(
    filterOrderProducts(products, "ch-10").map((product) => product.id),
    ["two"],
  );
  assert.deepEqual(
    filterOrderProducts(products, "glow labs").map((product) => product.id),
    ["one", "two"],
  );
});

test("isValidCustomerName exige al menos tres caracteres no vacíos", () => {
  assert.equal(isValidCustomerName("  "), false);
  assert.equal(isValidCustomerName("Ju"), false);
  assert.equal(isValidCustomerName(" Ana "), true);
});

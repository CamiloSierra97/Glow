import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const serviceCode = fs.readFileSync(path.resolve("src/services/customersService.js"), "utf8");
const serviceErrorsUrl = pathToFileURL(path.resolve("src/services/serviceErrors.js")).href;
const dataValidationUrl = pathToFileURL(path.resolve("src/services/dataValidation.js")).href;

const mockSupabaseCode = `
export const supabaseRest = {
  get: (...args) => globalThis.__MOCK_CUSTOMERS_REST__.get(...args),
  post: (...args) => globalThis.__MOCK_CUSTOMERS_REST__.post?.(...args),
};
`;
const mockSupabaseUrl = `data:text/javascript,${encodeURIComponent(mockSupabaseCode)}`;

const patchedServiceCode = serviceCode
  .replaceAll("../lib/supabaseApi", mockSupabaseUrl)
  .replaceAll("./serviceErrors", serviceErrorsUrl)
  .replaceAll("./dataValidation.js", dataValidationUrl)
  .replaceAll("./dataValidation", dataValidationUrl);

let counter = 0;
async function loadCustomersService() {
  counter += 1;
  return import(
    `data:text/javascript,${encodeURIComponent(
      `${patchedServiceCode}\nexport const __testId = ${counter};`,
    )}`
  );
}

test("getCustomersForOrders loads active customers with fields needed by orders", async () => {
  let captured = null;
  globalThis.__MOCK_CUSTOMERS_REST__ = {
    async get(url, config) {
      captured = { url, config };
      return { data: [{ id: "customer-1", full_name: "Ana" }] };
    },
  };

  const { getCustomersForOrders } = await loadCustomersService();
  const customers = await getCustomersForOrders();

  assert.equal(captured.url, "/customers");
  assert.equal(captured.config.params.select, "id,full_name,document_id,phone,city,address");
  assert.equal(captured.config.params.deleted, "eq.false");
  assert.equal(captured.config.params.order, "full_name.asc");
  assert.deepEqual(customers, [{ id: "customer-1", full_name: "Ana" }]);
});
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const rawServiceCode = fs.readFileSync(
    path.resolve("src/services/inventoryService.js"),
    "utf8"
);

function setMockRest(handler) {
    globalThis.__MOCK_REST_HANDLER__ = handler;
}

const mockSupabaseModuleCode = `
export const supabaseRest = {
  get: (...args) => globalThis.__MOCK_REST_HANDLER__.get(...args),
  post: (...args) => globalThis.__MOCK_REST_HANDLER__.post(...args),
  patch: (...args) => globalThis.__MOCK_REST_HANDLER__.patch(...args),
};
`;

const mockSupabaseUrl = `data:text/javascript,${encodeURIComponent(mockSupabaseModuleCode)}`;
const patchedServiceCode = rawServiceCode.replace("../lib/supabaseApi", mockSupabaseUrl);

let counter = 0;
async function loadInventoryService() {
    counter += 1;
    const serviceUrl = `data:text/javascript,${encodeURIComponent(
        `${patchedServiceCode}\nexport const __testId = ${counter};`
    )}`;
    return import(serviceUrl);
}

test("getProducts consulta productos activos ordenados por nombre", async () => {
    let captured = null;
    setMockRest({
        async get(url, config) {
            captured = { url, config };
            return { data: [{ id: "prod-1", name: "Conjunto Encaje", stock_qty: 12 }] };
        },
    });

    const { getProducts } = await loadInventoryService();
    const list = await getProducts();

    assert.equal(captured.url, "/products");
    assert.equal(captured.config.params.deleted, "eq.false");
    assert.equal(captured.config.params.order, "name.asc");
    assert.equal(list.length, 1);
    assert.equal(list[0].id, "prod-1");
});

test("updateProductStock evita stock negativo y envía PATCH correcto", async () => {
    const patches = [];
    setMockRest({
        async patch(url, body, config) {
            patches.push({ url, body, config });
            return { data: [{ id: "prod-1", ...body }] };
        },
    });

    const { updateProductStock } = await loadInventoryService();
    const updated = await updateProductStock("prod-1", -5);

    assert.equal(patches[0].url, "/products");
    assert.equal(patches[0].config.params.id, "eq.prod-1");
    assert.equal(patches[0].body.stock_qty, 0);
    assert.equal(updated.stock_qty, 0);
});

test("createProduct reutiliza marca existente y normaliza campos", async () => {
    const calls = [];
    setMockRest({
        async get(url, config) {
            calls.push({ method: "get", url, config });
            return { data: [{ id: "brand-tracy", name: "Tracy Store" }] };
        },
        async post(url, body, config) {
            calls.push({ method: "post", url, body, config });
            return { data: [{ id: "prod-55", ...body }] };
        },
    });

    const { createProduct } = await loadInventoryService();
    const created = await createProduct({
        brand_name: "  tracy   store  ",
        name: "  Body   Tanga  ",
        variant_name: " Negro / M ",
        sku: " TS-001 ",
        stock_qty: 10,
        unit_cost: -200,
        unit_price: 65000,
    });

    assert.equal(calls.filter((c) => c.method === "post" && c.url === "/brands").length, 0);
    assert.equal(created.brand_id, "brand-tracy");
    assert.equal(created.name, "Body Tanga");
    assert.equal(created.variant_name, "Negro / M");
    assert.equal(created.sku, "TS-001");
    assert.equal(created.unit_cost, 0);
    assert.equal(created.unit_price, 65000);
    assert.equal(created.brands.name, "Tracy Store");
});

test("createProduct crea marca nueva si no existe y deleteProduct aplica soft delete", async () => {
    const calls = [];
    setMockRest({
        async get() {
            return { data: [] };
        },
        async post(url, body) {
            calls.push({ method: "post", url, body });
            if (url === "/brands") {
                return { data: [{ id: "brand-new", name: body.name }] };
            }
            return { data: [{ id: "prod-88", ...body }] };
        },
        async patch(url, body, config) {
            calls.push({ method: "patch", url, body, config });
            return { data: [{ id: "prod-88", ...body }] };
        },
    });

    const { createProduct, deleteProduct } = await loadInventoryService();

    const created = await createProduct({
        brand_name: "Tuanny",
        name: "Brasier Encaje",
        stock_qty: 4,
        unit_cost: 25000,
        unit_price: 55000,
    });

    assert.equal(created.brand_id, "brand-new");
    assert.equal(created.brands.id, "brand-new");

    const deleted = await deleteProduct("prod-88");
    assert.deepEqual(deleted, { id: "prod-88", deleted: true });
});
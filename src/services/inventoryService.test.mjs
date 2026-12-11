import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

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
const validationUrl = pathToFileURL(path.resolve("src/services/dataValidation.js")).href;
const serviceErrorsUrl = pathToFileURL(path.resolve("src/services/serviceErrors.js")).href;
const patchedServiceCode = rawServiceCode
    .replace("../lib/supabaseApi", mockSupabaseUrl)
    .replace("./dataValidation", validationUrl)
    .replace("./serviceErrors", serviceErrorsUrl);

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
            return {
                data: [
                    {
                        id: "prod-1",
                        name: "Conjunto Encaje",
                        stock_qty: "12",
                        unit_cost: "25000",
                        unit_price: "55000",
                    },
                ],
            };
        },
    });

    const { getProducts } = await loadInventoryService();
    const list = await getProducts();

    assert.equal(captured.url, "/products");
    assert.equal(captured.config.params.deleted, "eq.false");
    assert.equal(captured.config.params.order, "name.asc");
    assert.equal(list.length, 1);
    assert.equal(list[0].id, "prod-1");
    assert.equal(list[0].stock_qty, 12);
    assert.equal(list[0].unit_cost, 25000);
    assert.equal(list[0].unit_price, 55000);
});

test("getProducts rechaza valores numéricos inválidos recibidos de Supabase", async () => {
    setMockRest({
        async get() {
            return {
                data: [
                    {
                        id: "prod-invalid",
                        stock_qty: "NaN",
                        unit_cost: "100",
                        unit_price: "200",
                    },
                ],
            };
        },
    });

    const { getProducts } = await loadInventoryService();
    await assert.rejects(() => getProducts(), /inventario debe ser un número finito/i);
});

test("updateProductStock valida stock no negativo y envía PATCH correcto", async () => {
    const patches = [];
    setMockRest({
        async patch(url, body, config) {
            patches.push({ url, body, config });
            return { data: [{ id: "prod-1", ...body }] };
        },
    });

    const { updateProductStock } = await loadInventoryService();
    await assert.rejects(() => updateProductStock("prod-1", -5));
    await assert.rejects(() => updateProductStock("prod-1", Number.NaN));
    assert.equal(patches.length, 0);

    const updated = await updateProductStock("prod-1", "5");

    assert.equal(patches[0].url, "/products");
    assert.equal(patches[0].config.params.id, "eq.prod-1");
    assert.equal(patches[0].body.stock_qty, 5);
    assert.equal(updated.stock_qty, 5);
});

test("createProduct reutiliza marca existente y normaliza campos", async () => {
    const calls = [];
    setMockRest({
        async get(url, config) {
            calls.push({ method: "get", url, config });
            return {
                data: [
                    {
                        id: "70000000-0000-4000-8000-000000000001",
                        name: "Tracy Store",
                    },
                ],
            };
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
        unit_cost: "20000",
        unit_price: 65000,
    });

    assert.equal(calls.filter((c) => c.method === "post" && c.url === "/brands").length, 0);
    assert.equal(created.brand_id, "70000000-0000-4000-8000-000000000001");
    assert.equal(created.name, "Body Tanga");
    assert.equal(created.variant_name, "Negro / M");
    assert.equal(created.sku, "TS-001");
    assert.equal(created.unit_cost, 20000);
    assert.equal(created.unit_price, 65000);
    assert.equal(created.brands.name, "Tracy Store");
});

test("createProduct y updateProduct rechazan datos numéricos inválidos antes de REST", async () => {
    let restCalls = 0;
    setMockRest({
        async get() {
            restCalls += 1;
            return { data: [] };
        },
        async post() {
            restCalls += 1;
            return { data: [] };
        },
        async patch() {
            restCalls += 1;
            return { data: [] };
        },
    });

    const { createProduct, updateProduct } = await loadInventoryService();
    await assert.rejects(() =>
        createProduct({
            brand_name: "Marca",
            name: "Producto",
            stock_qty: Number.NaN,
            unit_cost: 100,
            unit_price: 100,
        })
    );
    await assert.rejects(() =>
        updateProduct("prod-1", {
            brand_name: "Marca",
            name: "Producto",
            stock_qty: 1,
            unit_cost: -1,
            unit_price: 100,
        })
    );
    assert.equal(restCalls, 0);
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
                return {
                    data: [
                        {
                            id: "70000000-0000-4000-8000-000000000002",
                            name: body.name,
                        },
                    ],
                };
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

    assert.equal(created.brand_id, "70000000-0000-4000-8000-000000000002");
    assert.equal(created.brands.id, "70000000-0000-4000-8000-000000000002");

    const deleted = await deleteProduct("prod-88");
    assert.deepEqual(deleted, { id: "prod-88", deleted: true });
});
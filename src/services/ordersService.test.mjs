import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const paymentRulesUrl = pathToFileURL(path.resolve("src/lib/paymentRules.js")).href;
const validationUrl = pathToFileURL(path.resolve("src/services/dataValidation.js")).href;
const serviceErrorsUrl = pathToFileURL(path.resolve("src/services/serviceErrors.js")).href;
const rawServiceCode = fs.readFileSync(path.resolve("src/services/ordersService.js"), "utf8");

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
const patchedServiceCode = rawServiceCode
    .replace("../lib/supabaseApi", mockSupabaseUrl)
    .replace("../lib/paymentRules", paymentRulesUrl)
    .replace("./dataValidation", validationUrl)
    .replace("./serviceErrors", serviceErrorsUrl);

let counter = 0;
async function loadOrdersService() {
    counter += 1;
    const serviceUrl = `data:text/javascript,${encodeURIComponent(
        `${patchedServiceCode}\nexport const __testId = ${counter};`
    )}`;
    return import(serviceUrl);
}

test("getOrders filtra no eliminados y ordena por fecha", async () => {
    let captured = null;
    setMockRest({
        async get(url, config) {
            captured = { url, config };
            return { data: [{ id: "ord-1", total_amount: 120000 }] };
        },
    });

    const { getOrders } = await loadOrdersService();
    const rows = await getOrders();

    assert.equal(captured.url, "/orders");
    assert.equal(captured.config.params.deleted, "eq.false");
    assert.equal(captured.config.params.order, "order_date.desc,created_at.desc");
    assert.equal(rows.length, 1);
    assert.equal(rows[0].id, "ord-1");
});

test("createOrder calcula financieros y usa on_conflict cuando hay wc_order_number", async () => {
    const calls = [];
    setMockRest({
        async post(url, body, config) {
            calls.push({ url, body, config });
            return { data: [{ id: "ord-new", ...body }] };
        },
    });

    const { createOrder } = await loadOrdersService();

    const wcCreated = await createOrder({
        wc_order_number: "WC-1042",
        total_amount: "100000",
        payment_method: "PSE",
        order_date: "2026-12-04T15:30:00Z",
        status: "Pagado",
    });

    assert.equal(calls[0].config.params.on_conflict, "wc_order_number");
    assert.match(calls[0].config.headers.Prefer, /resolution=ignore-duplicates/);
    assert.equal(wcCreated.gateway_fee, 3330);
    assert.equal(wcCreated.net_amount, 96670);
    assert.equal(wcCreated.total_amount, 100000);
    assert.equal(wcCreated.order_date, "2026-12-04");
    assert.equal(wcCreated.payout_status, "Por cobrar");
    assert.equal(wcCreated.expected_payout_date, "2026-12-08");

    await createOrder({
        total_amount: 80000,
        payment_method: "Nequi",
        order_date: "2026-12-09",
        status: "Pagado",
        gateway_fee: 1500,
    });

    assert.equal(calls[1].config.params, undefined);
    assert.equal(calls[1].body.gateway_fee, 1500);
    assert.equal(calls[1].body.net_amount, 80000);
});

test("createOrder rechaza valores financieros negativos o no finitos", async () => {
    let postCalls = 0;
    setMockRest({
        async post() {
            postCalls += 1;
            return { data: [] };
        },
    });
    const { createOrder } = await loadOrdersService();

    for (const payload of [
        { total_amount: Number.NaN },
        { total_amount: -1 },
        { total_amount: 100, gateway_fee: -1 },
        { total_amount: 100, net_amount: Number.NaN },
        { total_amount: 100, order_date: "fecha inválida" },
    ]) {
        await assert.rejects(() => createOrder(payload));
    }
    assert.equal(postCalls, 0);
});

test("createOrderWithItems normaliza números y rechaza ítems inválidos", async () => {
    let posted = null;
    setMockRest({
        async post(url, body) {
            posted = { url, body };
            return { data: [{ id: "ord-rpc", ...body }] };
        },
    });
    const { createOrderWithItems } = await loadOrdersService();

    await createOrderWithItems(
        {
            total_amount: "30000",
            order_date: "2026-12-04",
        },
        [
            {
                product_id: "prod-1",
                quantity: "2",
                unit_price: "15000",
                unit_cost: "8000",
            },
        ]
    );
    assert.equal(posted.url, "/rpc/create_order_atomic");
    assert.equal(posted.body.p_order.total_amount, 30000);
    assert.equal(posted.body.p_items[0].quantity, 2);
    assert.equal(posted.body.p_items[0].unit_price, 15000);
    assert.equal(posted.body.p_items[0].unit_cost, 8000);

    await assert.rejects(() =>
        createOrderWithItems(
            { total_amount: 1000, order_date: "2026-12-04" },
            [{ product_id: "prod-1", quantity: Number.NaN, unit_price: 1000 }]
        )
    );
    await assert.rejects(() =>
        createOrderWithItems(
            { total_amount: 1000, order_date: "2026-12-04" },
            [{ product_id: "prod-1", quantity: 1, unit_price: -1 }]
        )
    );
    await assert.rejects(() =>
        createOrderWithItems(
            { total_amount: 1000, order_date: "2026-12-04" },
            [{ product_id: "prod-1", quantity: 1, unit_price: 10, unit_cost: Number.NaN }]
        )
    );
});

test("updateOrderStatus marca payout_status en 'No aplica' al cancelar", async () => {
    const patches = [];
    setMockRest({
        async patch(url, body, config) {
            patches.push({ url, body, config });
            return { data: [{ id: "ord-9", ...body }] };
        },
    });

    const { updateOrderStatus, deleteOrder } = await loadOrdersService();

    const cancelled = await updateOrderStatus("ord-9", "Cancelado");
    assert.deepEqual(patches[0].body, {
        status: "Cancelado",
        payout_status: "No aplica",
    });
    assert.equal(patches[0].config.params.id, "eq.ord-9");
    assert.equal(cancelled.payout_status, "No aplica");

    const deleted = await deleteOrder("ord-9");
    assert.deepEqual(patches[1].body, { deleted: true });
    assert.equal(deleted.id, "ord-9");
});
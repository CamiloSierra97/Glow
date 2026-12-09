import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const paymentRulesUrl = pathToFileURL(path.resolve("src/lib/paymentRules.js")).href;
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
    .replace("../lib/paymentRules", paymentRulesUrl);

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
        total_amount: 100000,
        payment_method: "PSE",
        order_date: "2026-12-04",
        status: "Pagado",
    });

    assert.equal(calls[0].config.params.on_conflict, "wc_order_number");
    assert.match(calls[0].config.headers.Prefer, /resolution=ignore-duplicates/);
    assert.equal(wcCreated.gateway_fee, 3330);
    assert.equal(wcCreated.net_amount, 96670);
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
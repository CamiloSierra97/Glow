import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const paymentRulesUrl = pathToFileURL(
  path.resolve("src/lib/paymentRules.js"),
).href;
const validationUrl = pathToFileURL(
  path.resolve("src/services/dataValidation.js"),
).href;
const serviceErrorsUrl = pathToFileURL(
  path.resolve("src/services/serviceErrors.js"),
).href;
const rawServiceCode = fs.readFileSync(
  path.resolve("src/services/ordersService.js"),
  "utf8",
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
const patchedServiceCode = rawServiceCode
  .replace("../lib/supabaseApi", mockSupabaseUrl)
  .replace("../lib/paymentRules", paymentRulesUrl)
  .replace("./dataValidation", validationUrl)
  .replace("./serviceErrors", serviceErrorsUrl);

let counter = 0;
async function loadOrdersService() {
  counter += 1;
  const serviceUrl = `data:text/javascript,${encodeURIComponent(
    `${patchedServiceCode}\nexport const __testId = ${counter};`,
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

test("getOrderItems carga datos de producto para el detalle de pedido", async () => {
  let captured = null;
  setMockRest({
    async get(url, config) {
      captured = { url, config };
      return {
        data: [{ id: "line-1", quantity: 2, products: { name: "Crema" } }],
      };
    },
  });

  const { getOrderItems } = await loadOrdersService();
  const items = await getOrderItems("70000000-0000-4000-8000-000000000022");

  assert.equal(captured.url, "/order_items");
  assert.equal(
    captured.config.params.order_id,
    "eq.70000000-0000-4000-8000-000000000022",
  );
  assert.match(
    captured.config.params.select,
    /products\(id,name,variant_name,sku/,
  );
  assert.equal(items[0].products.name, "Crema");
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
    wc_order_number: "1042",
    customer_id: "70000000-0000-4000-8000-000000000014",
    supplier_id: "",
    total_amount: "100000",
    shipping_cost: "5000",
    discount_amount: "2000",
    payment_method: "PSE",
    order_date: "2026-12-04T15:30:00Z",
    status: "Pagado",
  });

  assert.equal(calls[0].config.params.on_conflict, "wc_order_number");
  assert.equal(calls[0].body.wc_order_number, 1042);
  assert.equal(
    calls[0].body.customer_id,
    "70000000-0000-4000-8000-000000000014",
  );
  assert.equal(calls[0].body.supplier_id, undefined);
  assert.equal("supplier_id" in calls[0].body, false);
  assert.equal(calls[0].body.shipping_cost, 5000);
  assert.equal(calls[0].body.discount_amount, 2000);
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
    net_amount: 0,
  });

  assert.equal(calls[1].config.params, undefined);
  assert.equal(calls[1].body.gateway_fee, 1500);
  assert.equal(calls[1].body.net_amount, 80000);
});

test("createOrder conserva el neto cancelado y deja las devoluciones sin ingresos", async () => {
  let postedBody = null;
  setMockRest({
    async post(_url, body) {
      postedBody = body;
      return { data: [{ id: "ord-returned", ...body }] };
    },
  });

  const { createOrder } = await loadOrdersService();
  const cancelled = await createOrder({
    total_amount: 48000,
    shipping_cost: 0,
    discount_amount: 0,
    payment_method: "Transferencia",
    order_date: "2026-12-09",
    status: "Cancelado",
    gateway_fee: 0,
    net_amount: 0,
    payout_status: "Recibido",
  });

  assert.equal(postedBody.gateway_fee, 0);
  assert.equal(postedBody.net_amount, 48000);
  assert.equal(postedBody.payout_status, "No aplica");
  assert.equal(postedBody.expected_payout_date, null);
  assert.equal(postedBody.payout_date, null);
  assert.equal(cancelled.net_amount, 48000);

  await createOrder({
    total_amount: 85000,
    payment_method: "PSE",
    order_date: "2026-12-09",
    status: "Devolución",
    gateway_fee: 2244,
    net_amount: 82756,
    payout_status: "Recibido",
    expected_payout_date: "2026-12-11",
    payout_date: "2026-12-11",
  });

  assert.equal(postedBody.gateway_fee, 0);
  assert.equal(postedBody.net_amount, 0);
  assert.equal(postedBody.payout_status, "No aplica");
  assert.equal(postedBody.expected_payout_date, null);
  assert.equal(postedBody.payout_date, null);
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
    { total_amount: 100, wc_order_number: 1.5 },
    { total_amount: 100, customer_id: "no-es-uuid" },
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
        product_id: "70000000-0000-4000-8000-000000000021",
        quantity: "2",
        unit_price: "15000",
        unit_cost: "8000",
      },
    ],
  );
  assert.equal(posted.url, "/rpc/create_order_atomic");
  assert.equal(posted.body.p_order.total_amount, 30000);
  assert.equal(posted.body.p_items[0].quantity, 2);
  assert.equal(posted.body.p_items[0].unit_price, 15000);
  assert.equal(posted.body.p_items[0].unit_cost, 8000);

  await assert.rejects(() =>
    createOrderWithItems({ total_amount: 1000, order_date: "2026-12-04" }, [
      {
        product_id: "70000000-0000-4000-8000-000000000021",
        quantity: Number.NaN,
        unit_price: 1000,
      },
    ]),
  );
  await assert.rejects(() =>
    createOrderWithItems({ total_amount: 1000, order_date: "2026-12-04" }, [
      {
        product_id: "70000000-0000-4000-8000-000000000021",
        quantity: 1,
        unit_price: -1,
      },
    ]),
  );
  await assert.rejects(() =>
    createOrderWithItems({ total_amount: 1000, order_date: "2026-12-04" }, [
      {
        product_id: "70000000-0000-4000-8000-000000000021",
        quantity: 1,
        unit_price: 10,
        unit_cost: Number.NaN,
      },
    ]),
  );
  await assert.rejects(() =>
    createOrderWithItems({ total_amount: 1000, order_date: "2026-12-04" }, [
      {
        product_id: "70000000-0000-4000-8000-000000000021",
        quantity: 1.25,
        unit_price: 10,
      },
    ]),
  );
  await assert.rejects(() =>
    createOrderWithItems({ total_amount: 1000, order_date: "2026-12-04" }, [
      { quantity: 1, unit_price: 10 },
    ]),
  );
});

test("updateOrderWithItems llama a /rpc/update_order_atomic y valida ítems y conciliación", async () => {
  const orderId = "70000000-0000-4000-8000-000000000022";
  const productId = "70000000-0000-4000-8000-000000000021";
  let posted = null;

  setMockRest({
    async get() {
      return {
        data: [
          {
            id: orderId,
            status: "Pagado",
            order_date: "2026-12-07",
            channel: "WhatsApp",
            payment_method: "Transferencia",
            shipping_cost: 0,
            discount_amount: 0,
            total_amount: 100000,
            notes: "Inicial",
            payout_status: "Recibido",
            payout_date: "2026-12-07",
            expected_payout_date: "2026-12-07",
            cash_inflow_id: null,
          },
        ],
      };
    },
    async post(url, body, config) {
      posted = { url, body, config };
      return { data: [{ id: orderId, ...body.p_order }] };
    },
  });

  const { updateOrderWithItems } = await loadOrdersService();
  const updated = await updateOrderWithItems(
    orderId,
    {
      order_date: "2026-12-08",
      channel: "Instagram",
      payment_method: "PSE",
      total_amount: 110000,
      notes: "Actualizado",
    },
    [
      {
        product_id: productId,
        quantity: "2",
        unit_price: "55000",
        unit_cost: "30000",
      },
    ],
  );

  assert.equal(posted.url, "/rpc/update_order_atomic");
  assert.equal(posted.body.p_order_id, orderId);
  assert.equal(posted.body.p_order.payment_method, "PSE");
  assert.equal(posted.body.p_order.payout_status, "Por cobrar");
  assert.equal(posted.body.p_items[0].quantity, 2);
  assert.equal(posted.body.p_items[0].unit_price, 55000);
  assert.equal(updated.total_amount, 110000);

  await assert.rejects(
    () => updateOrderWithItems(orderId, { total_amount: 1000 }, []),
    /al menos un producto/,
  );

  setMockRest({
    async get() {
      return {
        data: [
          {
            id: orderId,
            status: "Pagado",
            payment_method: "Transferencia",
            total_amount: 100000,
            order_date: "2026-12-07",
            cash_inflow_id: "70000000-0000-4000-8000-000000000024",
          },
        ],
      };
    },
    async post() {
      return { data: [] };
    },
  });

  await assert.rejects(
    () =>
      updateOrderWithItems(orderId, { notes: "Bloqueado" }, [
        { product_id: productId, quantity: 1, unit_price: 1000 },
      ]),
    /ya está conciliado en caja/,
  );
});

test("deleteOrder llama a /rpc/delete_order_atomic y valida UUID", async () => {
  const orderId = "70000000-0000-4000-8000-000000000029";
  let captured = null;

  setMockRest({
    async post(url, body, config) {
      captured = { url, body, config };
      return { data: [{ id: orderId, deleted: true }] };
    },
  });

  const { deleteOrder } = await loadOrdersService();

  await assert.rejects(() => deleteOrder("ord-9"), /UUID válido/);

  const deleted = await deleteOrder(orderId);
  assert.equal(captured.url, "/rpc/delete_order_atomic");
  assert.deepEqual(captured.body, { p_order_id: orderId });
  assert.match(captured.config.headers.Prefer, /return=representation/);
  assert.equal(deleted.id, orderId);
  assert.equal(deleted.deleted, true);
});

test("updateOrderStatus marca payout_status en 'No aplica' al cancelar", async () => {
  const orderId = "70000000-0000-4000-8000-000000000022";
  const deleteId = "70000000-0000-4000-8000-000000000029";
  const rpcCalls = [];
  setMockRest({
    async post(url, body, config) {
      rpcCalls.push({ url, body, config });
      if (url === "/rpc/delete_order_atomic") {
        return { data: [{ id: body.p_order_id, deleted: true }] };
      }
      return {
        data: [
          {
            id: orderId,
            status: body.p_status,
            ...body.p_financials,
          },
        ],
      };
    },
  });

  const { updateOrderStatus, deleteOrder } = await loadOrdersService();

  const cancelled = await updateOrderStatus(orderId, "Cancelado", {
    status: "Pagado",
    total_amount: 48000,
    payment_method: "Transferencia",
    order_date: "2026-12-09",
  });
  assert.equal(rpcCalls[0].url, "/rpc/update_order_status_atomic");
  assert.equal(rpcCalls[0].body.p_order_id, orderId);
  assert.equal(rpcCalls[0].body.p_status, "Cancelado");
  assert.deepEqual(rpcCalls[0].body.p_financials, {
    gateway_fee: 0,
    net_amount: 48000,
    payout_status: "No aplica",
    expected_payout_date: null,
    payout_date: null,
  });
  assert.equal(cancelled.payout_status, "No aplica");

  await updateOrderStatus(orderId, "Devolución", {
    status: "Cancelado",
    total_amount: 48000,
    payment_method: "Transferencia",
    order_date: "2026-12-09",
  });
  assert.equal(rpcCalls[1].body.p_status, "Devolución");
  assert.deepEqual(rpcCalls[1].body.p_financials, {
    gateway_fee: 0,
    net_amount: 0,
    payout_status: "No aplica",
    expected_payout_date: null,
    payout_date: null,
  });

  const reactivated = await updateOrderStatus(orderId, "Pagado", {
    status: "Devolución",
    total_amount: 200000,
    payment_method: "Sistecredito",
    order_date: "2026-12-01",
    payout_status: "No aplica",
    payout_date: null,
  });

  assert.equal(rpcCalls[2].body.p_status, "Pagado");
  assert.deepEqual(rpcCalls[2].body.p_financials, {
    gateway_fee: 6000,
    net_amount: 194000,
    payout_status: "Por cobrar",
    expected_payout_date: "2026-12-18",
    payout_date: null,
  });
  assert.equal(reactivated.net_amount, 194000);

  const deleted = await deleteOrder(deleteId);
  assert.equal(rpcCalls[3].url, "/rpc/delete_order_atomic");
  assert.deepEqual(rpcCalls[3].body, { p_order_id: deleteId });
  assert.equal(deleted.id, deleteId);
  assert.equal(deleted.deleted, true);
});

test("updateOrderStatus conserva el neto calculado al cancelar", async () => {
  let capturedRpc = null;
  setMockRest({
    async post(_url, body) {
      capturedRpc = body;
      return {
        data: [
          {
            id: body.p_order_id,
            status: body.p_status,
            ...body.p_financials,
          },
        ],
      };
    },
  });

  const { updateOrderStatus } = await loadOrdersService();
  await updateOrderStatus("70000000-0000-4000-8000-000000000022", "Cancelado", {
    status: "Pagado",
    total_amount: 48000,
    shipping_cost: 0,
    discount_amount: 0,
    payment_method: "Transferencia",
    order_date: "2026-12-09",
  });

  assert.deepEqual(capturedRpc.p_financials, {
    gateway_fee: 0,
    net_amount: 48000,
    payout_status: "No aplica",
    expected_payout_date: null,
    payout_date: null,
  });
});

test("updateOrderStatus recalcula finanzas al reactivar una devolución como entregado", async () => {
  let capturedRpc = null;
  setMockRest({
    async post(url, body) {
      capturedRpc = { url, body };
      return {
        data: [
          {
            id: "70000000-0000-4000-8000-000000000022",
            status: body.p_status,
            ...body.p_financials,
          },
        ],
      };
    },
  });

  const { updateOrderStatus } = await loadOrdersService();
  const updated = await updateOrderStatus(
    "70000000-0000-4000-8000-000000000022",
    "Entregado",
    {
      status: "Devolución",
      total_amount: 120000,
      payment_method: "TarjetaCredito",
      order_date: "2026-12-07",
      payout_status: "No aplica",
      payout_date: null,
    },
  );

  assert.equal(capturedRpc.url, "/rpc/update_order_status_atomic");
  assert.equal(capturedRpc.body.p_status, "Entregado");
  assert.deepEqual(capturedRpc.body.p_financials, {
    gateway_fee: 3858,
    net_amount: 116142,
    payout_status: "Por cobrar",
    expected_payout_date: "2026-12-09",
    payout_date: null,
  });
  assert.equal(updated.net_amount, 116142);
});

test("updateOrderStatus recalcula finanzas al reactivar un pedido cancelado como pagado", async () => {
  let capturedRpc = null;
  setMockRest({
    async post(_url, body) {
      capturedRpc = body;
      return {
        data: [
          {
            id: "70000000-0000-4000-8000-000000000022",
            status: body.p_status,
            ...body.p_financials,
          },
        ],
      };
    },
  });

  const { updateOrderStatus } = await loadOrdersService();
  const updated = await updateOrderStatus(
    "70000000-0000-4000-8000-000000000022",
    "Pagado",
    {
      status: "Cancelado",
      total_amount: 80000,
      payment_method: "Nequi",
      order_date: "2026-12-09",
      payout_status: "No aplica",
      payout_date: null,
    },
  );

  assert.equal(capturedRpc.p_status, "Pagado");
  assert.deepEqual(capturedRpc.p_financials, {
    gateway_fee: 0,
    net_amount: 80000,
    payout_status: "Recibido",
    expected_payout_date: "2026-12-09",
    payout_date: null,
  });
  assert.equal(updated.net_amount, 80000);
});

test("updateOrderStatus conserva fecha de pago previa válida al reactivar un pedido recibido", async () => {
  let capturedRpc = null;
  setMockRest({
    async post(_url, body) {
      capturedRpc = body;
      return {
        data: [
          {
            id: "70000000-0000-4000-8000-000000000022",
            status: body.p_status,
            ...body.p_financials,
          },
        ],
      };
    },
  });

  const { updateOrderStatus } = await loadOrdersService();
  await updateOrderStatus("70000000-0000-4000-8000-000000000022", "Pagado", {
    status: "Cancelado",
    total_amount: 50000,
    payment_method: "Transferencia",
    order_date: "2026-12-01",
    payout_status: "Recibido",
    payout_date: "2026-12-03",
  });

  assert.equal(capturedRpc.p_financials.payout_date, "2026-12-03");
});

test("updateOrderStatus consulta datos financieros si no se proporciona el pedido", async () => {
  let capturedGet = null;
  let capturedRpc = null;
  setMockRest({
    async get(url, config) {
      capturedGet = { url, config };
      return {
        data: [
          {
            id: "70000000-0000-4000-8000-000000000022",
            status: "Cancelado",
            total_amount: 100000,
            payment_method: "PSE",
            order_date: "2026-12-07",
            payout_status: "No aplica",
            payout_date: null,
          },
        ],
      };
    },
    async post(_url, body) {
      capturedRpc = body;
      return {
        data: [
          {
            id: "70000000-0000-4000-8000-000000000022",
            status: body.p_status,
            ...body.p_financials,
          },
        ],
      };
    },
  });

  const { updateOrderStatus } = await loadOrdersService();
  await updateOrderStatus("70000000-0000-4000-8000-000000000022", "Entregado");

  assert.equal(capturedGet.url, "/orders");
  assert.equal(
    capturedGet.config.params.select,
    "id,status,total_amount,payment_method,order_date,payout_status,payout_date",
  );
  assert.equal(capturedRpc.p_financials.net_amount, 96670);
  assert.equal(capturedRpc.p_financials.payout_date, null);
});

test("updateOrderPaymentMethod recalcula neto y recaudo sin cambiar el estado del pedido", async () => {
  let capturedPatch = null;
  let capturedConfig = null;
  setMockRest({
    async get() {
      return {
        data: [
          {
            id: "70000000-0000-4000-8000-000000000022",
            status: "Pagado",
            payment_method: "Sistecredito",
            total_amount: 100000,
            order_date: "2026-12-07",
            payout_status: "Por cobrar",
            payout_date: null,
            cash_inflow_id: null,
          },
        ],
      };
    },
    async patch(_url, body, config) {
      capturedPatch = body;
      capturedConfig = config;
      return {
        data: [
          {
            id: "70000000-0000-4000-8000-000000000022",
            status: "Pagado",
            ...body,
          },
        ],
      };
    },
  });

  const { updateOrderPaymentMethod } = await loadOrdersService();
  const updated = await updateOrderPaymentMethod(
    "70000000-0000-4000-8000-000000000022",
    "PSE",
  );

  assert.deepEqual(capturedPatch, {
    payment_method: "PSE",
    gateway_fee: 3330,
    net_amount: 96670,
    payout_status: "Por cobrar",
    expected_payout_date: "2026-12-09",
    payout_date: null,
  });
  assert.equal(capturedConfig.params.cash_inflow_id, "is.null");
  assert.equal(updated.status, "Pagado");
  assert.equal(updated.payment_method, "PSE");
});

test("updateOrderPaymentMethod pide confirmación si el recaudo ya figura como recibido", async () => {
  let patchCount = 0;
  let capturedPatch = null;
  setMockRest({
    async get() {
      return {
        data: [
          {
            id: "70000000-0000-4000-8000-000000000022",
            status: "Pagado",
            payment_method: "Transferencia",
            total_amount: 100000,
            order_date: "2026-12-07",
            payout_status: "Recibido",
            payout_date: "2026-12-08",
            cash_inflow_id: null,
          },
        ],
      };
    },
    async patch(_url, body) {
      patchCount += 1;
      capturedPatch = body;
      return {
        data: [
          {
            id: "70000000-0000-4000-8000-000000000022",
            ...body,
          },
        ],
      };
    },
  });

  const { updateOrderPaymentMethod } = await loadOrdersService();
  await assert.rejects(
    () =>
      updateOrderPaymentMethod(
        "70000000-0000-4000-8000-000000000022",
        "Sistecredito",
      ),
    /recaudo ya figura como recibido.*Confirma el cambio/,
  );
  assert.equal(patchCount, 0);

  await updateOrderPaymentMethod(
    "70000000-0000-4000-8000-000000000022",
    "Sistecredito",
    {
      confirmReceivedChange: true,
    },
  );
  assert.equal(patchCount, 1);
  assert.equal(capturedPatch.gateway_fee, 3000);
  assert.equal(capturedPatch.net_amount, 97000);
  assert.equal(capturedPatch.payout_status, "Por cobrar");
  assert.equal(capturedPatch.payout_date, null);
});

test("updateOrderPaymentMethod bloquea pedidos ya conciliados en caja", async () => {
  let patchCount = 0;
  setMockRest({
    async get() {
      return {
        data: [
          {
            id: "70000000-0000-4000-8000-000000000022",
            status: "Pagado",
            payment_method: "Sistecredito",
            total_amount: 100000,
            order_date: "2026-12-07",
            payout_status: "Recibido",
            payout_date: "2026-12-08",
            cash_inflow_id: "70000000-0000-4000-8000-000000000024",
          },
        ],
      };
    },
    async patch() {
      patchCount += 1;
      return { data: [] };
    },
  });

  const { updateOrderPaymentMethod } = await loadOrdersService();
  await assert.rejects(
    () =>
      updateOrderPaymentMethod("70000000-0000-4000-8000-000000000022", "PSE", {
        confirmReceivedChange: true,
      }),
    /ya está conciliado en caja/,
  );
  assert.equal(patchCount, 0);
});

test("updateOrder actualiza datos operativos y recalcula financieros", async () => {
  let capturedPatch = null;
  let capturedConfig = null;
  setMockRest({
    async get() {
      return {
        data: [
          {
            id: "70000000-0000-4000-8000-000000000022",
            status: "Pagado",
            order_date: "2026-12-07",
            channel: "WhatsApp",
            payment_method: "Transferencia",
            shipping_company: null,
            tracking_number: null,
            shipping_cost: 0,
            shipping_cost_actual: 0,
            discount_amount: 0,
            total_amount: 100000,
            notes: "Nota inicial",
            payout_status: "Recibido",
            payout_date: "2026-12-07",
            expected_payout_date: "2026-12-07",
            cash_inflow_id: null,
          },
        ],
      };
    },
    async patch(_url, body, config) {
      capturedPatch = body;
      capturedConfig = config;
      return {
        data: [
          {
            id: "70000000-0000-4000-8000-000000000022",
            status: "Pagado",
            ...body,
          },
        ],
      };
    },
  });

  const { updateOrder } = await loadOrdersService();
  const updated = await updateOrder("70000000-0000-4000-8000-000000000022", {
    order_date: "2026-12-08",
    channel: "Instagram",
    payment_method: "PSE",
    shipping_cost: 8000,
    discount_amount: 5000,
    total_amount: 103000,
    notes: "Guía actualizada",
  });

  assert.equal(
    capturedConfig.params.id,
    "eq.70000000-0000-4000-8000-000000000022",
  );
  assert.equal(capturedConfig.params.cash_inflow_id, "is.null");
  assert.equal(capturedPatch.order_date, "2026-12-08");
  assert.equal(capturedPatch.channel, "Instagram");
  assert.equal(capturedPatch.payment_method, "PSE");
  assert.equal(capturedPatch.shipping_cost, 8000);
  assert.equal(capturedPatch.discount_amount, 5000);
  assert.equal(capturedPatch.total_amount, 103000);
  assert.equal(capturedPatch.notes, "Guía actualizada");
  assert.equal(capturedPatch.payout_status, "Por cobrar");
  assert.equal(updated.payment_method, "PSE");
  assert.equal(updated.total_amount, 103000);
});

test("updateOrder bloquea pedidos ya conciliados y rechaza montos negativos", async () => {
  let patchCount = 0;
  setMockRest({
    async get() {
      return {
        data: [
          {
            id: "70000000-0000-4000-8000-000000000022",
            status: "Pagado",
            payment_method: "Transferencia",
            total_amount: 100000,
            order_date: "2026-12-07",
            payout_status: "Recibido",
            payout_date: "2026-12-08",
            cash_inflow_id: "70000000-0000-4000-8000-000000000024",
          },
        ],
      };
    },
    async patch() {
      patchCount += 1;
      return { data: [] };
    },
  });

  const { updateOrder } = await loadOrdersService();
  await assert.rejects(
    () =>
      updateOrder("70000000-0000-4000-8000-000000000022", {
        notes: "Intento en pedido conciliado",
      }),
    /ya está conciliado en caja/,
  );

  setMockRest({
    async get() {
      return {
        data: [
          {
            id: "70000000-0000-4000-8000-000000000022",
            status: "Pagado",
            payment_method: "Transferencia",
            total_amount: 100000,
            order_date: "2026-12-07",
            payout_status: "Recibido",
            payout_date: "2026-12-08",
            cash_inflow_id: null,
          },
        ],
      };
    },
    async patch() {
      patchCount += 1;
      return { data: [] };
    },
  });

  await assert.rejects(() =>
    updateOrder("70000000-0000-4000-8000-000000000022", {
      total_amount: -500,
    }),
  );
  assert.equal(patchCount, 0);
});

test("updateOrderStatus falla si Supabase no devuelve una fila actualizada", async () => {
  setMockRest({
    async get() {
      return {
        data: [
          {
            id: "70000000-0000-4000-8000-000000000022",
            status: "Pendiente",
            total_amount: 10000,
            payment_method: "Transferencia",
            order_date: "2026-12-01",
          },
        ],
      };
    },
    async post() {
      return { data: [] };
    },
  });

  const { updateOrderStatus } = await loadOrdersService();
  await assert.rejects(
    () => updateOrderStatus("70000000-0000-4000-8000-000000000022", "Enviado"),
    /Supabase no confirmó el cambio de estado/,
  );
});

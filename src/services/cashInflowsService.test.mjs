import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const rawServiceCode = fs.readFileSync(
  path.resolve("src/services/cashInflowsService.js"),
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
const validationUrl = pathToFileURL(
  path.resolve("src/services/dataValidation.js"),
).href;
const serviceErrorsUrl = pathToFileURL(
  path.resolve("src/services/serviceErrors.js"),
).href;
const patchedServiceCode = rawServiceCode
  .replace("../lib/supabaseApi", mockSupabaseUrl)
  .replace("./dataValidation", validationUrl)
  .replace("./serviceErrors", serviceErrorsUrl);

let counter = 0;
async function loadCashInflowsService() {
  counter += 1;
  const serviceUrl = `data:text/javascript,${encodeURIComponent(
    `${patchedServiceCode}\nexport const __testId = ${counter};`,
  )}`;
  return import(serviceUrl);
}

test("getCashInflows consulta orden descendente y normaliza respuesta", async () => {
  let captured = null;
  setMockRest({
    async get(url, config) {
      captured = { url, config };
      return { data: [{ id: "inf-1", amount: 250000 }] };
    },
  });

  const { getCashInflows } = await loadCashInflowsService();
  const rows = await getCashInflows();

  assert.equal(captured.url, "/cash_inflows");
  assert.equal(
    captured.config.params.order,
    "inflow_date.desc,created_at.desc",
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, "inf-1");
});

test("createCashInflow aplica motivo por defecto y convierte amount a número", async () => {
  let posted = null;
  setMockRest({
    async post(url, body, config) {
      posted = { url, body, config };
      return { data: [{ id: "inf-10", ...body }] };
    },
  });

  const { createCashInflow } = await loadCashInflowsService();
  const created = await createCashInflow({
    inflow_date: "2026-12-09",
    amount: "185000",
    source_reason: "   ",
  });

  assert.equal(posted.url, "/cash_inflows");
  assert.equal(posted.body.amount, 185000);
  assert.equal(posted.body.source_reason, "Ingreso en caja");
  assert.equal(posted.body.inflow_date, "2026-12-09");
  assert.match(posted.config.headers.Prefer, /return=representation/);
  assert.equal(created.id, "inf-10");
});

test("createCashInflow normaliza texto y fecha, y rechaza montos inválidos", async () => {
  let postedBody = null;
  let postCalls = 0;
  setMockRest({
    async post(_url, body) {
      postCalls += 1;
      postedBody = body;
      return { data: [body] };
    },
  });

  const { createCashInflow } = await loadCashInflowsService();
  for (const amount of [Number.NaN, 0, -4]) {
    await assert.rejects(() =>
      createCashInflow({
        inflow_date: "2026-12-09",
        amount,
        source_reason: "Abono",
      }),
    );
  }
  assert.equal(postCalls, 0);

  await createCashInflow({
    inflow_date: "2026-12-09T08:30:00Z",
    amount: "24000",
    source_reason: "  Abono   pasarela  ",
  });
  assert.equal(postedBody.inflow_date, "2026-12-09");
  assert.equal(postedBody.amount, 24000);
  assert.equal(postedBody.source_reason, "Abono pasarela");
});

test("settleOrdersPayout crea entrada en caja y liquida órdenes asociadas", async () => {
  const calls = [];
  setMockRest({
    async post(url, body) {
      calls.push({ method: "post", url, body });
      return {
        data: [
          {
            id: "70000000-0000-4000-8000-000000000099",
            ...body,
          },
        ],
      };
    },
    async patch(url, body, config) {
      calls.push({ method: "patch", url, body, config });
      return { data: [] };
    },
  });

  const { settleOrdersPayout } = await loadCashInflowsService();
  const inflow = await settleOrdersPayout({
    orderIds: [
      "70000000-0000-4000-8000-000000000011",
      "70000000-0000-4000-8000-000000000012",
    ],
    inflow_date: "2026-12-09",
    amount: 320000,
    source_reason: "Liquidación Sistecrédito",
  });

  assert.equal(inflow.id, "70000000-0000-4000-8000-000000000099");
  assert.equal(calls.length, 2);
  assert.equal(calls[1].method, "patch");
  assert.equal(calls[1].url, "/orders");
  assert.equal(
    calls[1].config.params.id,
    'in.("70000000-0000-4000-8000-000000000011","70000000-0000-4000-8000-000000000012")',
  );
  assert.deepEqual(calls[1].body, {
    payout_status: "Recibido",
    payout_date: "2026-12-09",
    cash_inflow_id: "70000000-0000-4000-8000-000000000099",
  });
});

test("settleOrdersPayout normaliza inflow_date también en la liquidación", async () => {
  const calls = [];
  setMockRest({
    async post(url, body) {
      calls.push({ method: "post", url, body });
      return {
        data: [
          {
            id: "70000000-0000-4000-8000-000000000100",
            ...body,
          },
        ],
      };
    },
    async patch(url, body, config) {
      calls.push({ method: "patch", url, body, config });
      return { data: [] };
    },
  });

  const { settleOrdersPayout } = await loadCashInflowsService();
  await settleOrdersPayout({
    orderIds: ["70000000-0000-4000-8000-000000000013"],
    inflow_date: "2026-12-10T12:00:00Z",
    amount: 1000,
    source_reason: "  Abono  ",
  });
  assert.equal(calls[0].body.inflow_date, "2026-12-10");
  assert.equal(calls[1].body.payout_date, "2026-12-10");
});

test("settleOrdersPayout lanza error si no se obtiene id del ingreso", async () => {
  setMockRest({
    async post() {
      return { data: [{}] };
    },
  });

  const { settleOrdersPayout } = await loadCashInflowsService();
  await assert.rejects(
    () =>
      settleOrdersPayout({
        orderIds: ["ord-1"],
        inflow_date: "2026-12-09",
        amount: 50000,
        source_reason: "Abono",
      }),
    /No se pudo registrar el abono en entradas de efectivo\./,
  );
});

test("settleOrdersPayout propaga error si falla el PATCH a orders", async () => {
  setMockRest({
    async post(_url, body) {
      return {
        data: [
          {
            id: "70000000-0000-4000-8000-000000000099",
            ...body,
          },
        ],
      };
    },
    async patch() {
      throw new Error("PATCH failed");
    },
  });

  const { settleOrdersPayout } = await loadCashInflowsService();
  await assert.rejects(
    () =>
      settleOrdersPayout({
        orderIds: ["70000000-0000-4000-8000-000000000011"],
        inflow_date: "2026-12-09",
        amount: 50000,
        source_reason: "Abono",
      }),
    /PATCH failed/,
  );
});

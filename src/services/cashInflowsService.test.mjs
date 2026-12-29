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

  try {
    const { getCashInflows } = await loadCashInflowsService();
    const rows = await getCashInflows();

    assert.equal(captured.url, "/cash_inflows");
    assert.equal(
      captured.config.params.order,
      "inflow_date.desc,created_at.desc",
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].id, "inf-1");
  } finally {
    setMockRest(null);
  }
});

test("createCashInflow aplica motivo por defecto y convierte amount a número", async () => {
  let posted = null;
  setMockRest({
    async post(url, body, config) {
      posted = { url, body, config };
      return { data: [{ id: "inf-10", ...body }] };
    },
  });

  try {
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
  } finally {
    setMockRest(null);
  }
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

  try {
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
  } finally {
    setMockRest(null);
  }
});

test("settleOrdersPayout invoca RPC atómica con órdenes y monto normalizados", async () => {
  const calls = [];
  const orderIds = [
    "70000000-0000-4000-8000-000000000011",
    "70000000-0000-4000-8000-000000000012",
  ];
  setMockRest({
    async post(url, body) {
      calls.push({ method: "post", url, body });
      return {
        data: {
          id: "70000000-0000-4000-8000-000000000099",
          inflow_date: body.p_inflow_date,
          amount: body.p_amount,
          source_reason: body.p_source_reason,
          updated_orders_count: 2,
        },
      };
    },
  });

  try {
    const { settleOrdersPayout } = await loadCashInflowsService();
    const inflow = await settleOrdersPayout({
      orderIds,
      inflow_date: "2026-12-09",
      amount: "320000",
      source_reason: "Liquidación Sistecrédito",
    });

    assert.equal(inflow.id, "70000000-0000-4000-8000-000000000099");
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "/rpc/settle_orders_payout_atomic");
    assert.deepEqual(calls[0].body, {
      p_order_ids: orderIds,
      p_inflow_date: "2026-12-09",
      p_amount: 320000,
      p_source_reason: "Liquidación Sistecrédito",
    });
  } finally {
    setMockRest(null);
  }
});

test("settleOrdersPayout normaliza p_inflow_date y motivo por defecto", async () => {
  const calls = [];
  setMockRest({
    async post(url, body) {
      calls.push({ method: "post", url, body });
      return {
        data: [
          {
            id: "70000000-0000-4000-8000-000000000100",
            inflow_date: body.p_inflow_date,
            amount: body.p_amount,
            source_reason: body.p_source_reason,
          },
        ],
      };
    },
  });

  try {
    const { settleOrdersPayout } = await loadCashInflowsService();
    await settleOrdersPayout({
      orderIds: ["70000000-0000-4000-8000-000000000013"],
      inflow_date: "2026-12-10T12:00:00Z",
      amount: 1000,
      source_reason: "  ",
    });
    assert.equal(calls[0].body.p_inflow_date, "2026-12-10");
    assert.equal(calls[0].body.p_source_reason, "Ingreso en caja");
  } finally {
    setMockRest(null);
  }
});

test("settleOrdersPayout rechaza lista vacía o UUID inválido antes de llamar al RPC", async () => {
  let calls = 0;
  setMockRest({
    async post() {
      calls += 1;
      return { data: {} };
    },
  });

  try {
    const { settleOrdersPayout } = await loadCashInflowsService();
    await assert.rejects(
      () =>
        settleOrdersPayout({
          orderIds: [],
          inflow_date: "2026-12-09",
          amount: 50000,
          source_reason: "Abono",
        }),
      /Debes seleccionar al menos un pedido por cobrar\./,
    );
    await assert.rejects(
      () =>
        settleOrdersPayout({
          orderIds: ["ord-1"],
          inflow_date: "2026-12-09",
          amount: 50000,
          source_reason: "Abono",
        }),
      /El pedido 1 debe ser un UUID válido\./,
    );
    assert.equal(calls, 0);
  } finally {
    setMockRest(null);
  }
});

test("settleOrdersPayout lanza error si el RPC no devuelve id", async () => {
  setMockRest({
    async post() {
      return { data: {} };
    },
  });

  try {
    const { settleOrdersPayout } = await loadCashInflowsService();
    await assert.rejects(
      () =>
        settleOrdersPayout({
          orderIds: ["70000000-0000-4000-8000-000000000011"],
          inflow_date: "2026-12-09",
          amount: 50000,
          source_reason: "Abono",
        }),
      /No se pudo registrar el abono en entradas de efectivo\./,
    );
  } finally {
    setMockRest(null);
  }
});

test("settleOrdersPayout propaga error si falla el RPC atómico", async () => {
  setMockRest({
    async post() {
      throw new Error("RPC failed");
    },
  });

  try {
    const { settleOrdersPayout } = await loadCashInflowsService();
    await assert.rejects(
      () =>
        settleOrdersPayout({
          orderIds: ["70000000-0000-4000-8000-000000000011"],
          inflow_date: "2026-12-09",
          amount: 50000,
          source_reason: "Abono",
        }),
      /RPC failed/,
    );
  } finally {
    setMockRest(null);
  }
});

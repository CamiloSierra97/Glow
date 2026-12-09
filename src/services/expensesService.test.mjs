import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const rawServiceCode = fs.readFileSync(
    path.resolve("src/services/expensesService.js"),
    "utf8"
);

function setMockRest(handler) {
    globalThis.__MOCK_REST_HANDLER__ = handler;
}

function setMockProfile(profile) {
    globalThis.__MOCK_PROFILE__ = profile;
}

const mockSupabaseModuleCode = `
export const supabaseRest = {
  get: (...args) => globalThis.__MOCK_REST_HANDLER__.get(...args),
  post: (...args) => globalThis.__MOCK_REST_HANDLER__.post(...args),
  patch: (...args) => globalThis.__MOCK_REST_HANDLER__.patch(...args),
};
`;

const mockAuthModuleCode = `
export function getCurrentProfile() {
  return globalThis.__MOCK_PROFILE__ ?? null;
}
`;

const mockSupabaseUrl = `data:text/javascript,${encodeURIComponent(mockSupabaseModuleCode)}`;
const mockAuthUrl = `data:text/javascript,${encodeURIComponent(mockAuthModuleCode)}`;

const patchedServiceCode = rawServiceCode
    .replace("../lib/supabaseApi", mockSupabaseUrl)
    .replace("./authService", mockAuthUrl);

let counter = 0;
async function loadExpensesService() {
    counter += 1;
    const serviceUrl = `data:text/javascript,${encodeURIComponent(
        `${patchedServiceCode}\nexport const __testId = ${counter};`
    )}`;
    return import(serviceUrl);
}

test("getExpenses consulta gastos no eliminados ordenados por fecha", async () => {
    let captured = null;
    setMockRest({
        async get(url, config) {
            captured = { url, config };
            return { data: [{ id: "exp-1", amount: 45000 }] };
        },
    });

    const { getExpenses } = await loadExpensesService();
    const rows = await getExpenses();

    assert.equal(captured.url, "/expenses");
    assert.equal(captured.config.params.deleted, "eq.false");
    assert.equal(captured.config.params.order, "expense_date.desc,created_at.desc");
    assert.equal(rows.length, 1);
    assert.equal(rows[0].id, "exp-1");
});

test("createExpense adjunta created_by cuando hay perfil y convierte amount a número", async () => {
    const posts = [];
    setMockProfile({ id: "prof-99", role: "admin" });
    setMockRest({
        async post(url, body, config) {
            posts.push({ url, body, config });
            return { data: [{ id: "exp-10", ...body }] };
        },
    });

    const { createExpense } = await loadExpensesService();
    const created = await createExpense({
        expense_date: "2026-12-09",
        category: "Empaques",
        reason: "Bolsas Tracy Store",
        description: "Lote de bolsas de envío",
        amount: "78000",
    });

    assert.equal(posts[0].url, "/expenses");
    assert.equal(posts[0].body.amount, 78000);
    assert.equal(posts[0].body.created_by, "prof-99");
    assert.match(posts[0].config.headers.Prefer, /return=representation/);
    assert.equal(created.id, "exp-10");
});

test("createExpense omite created_by si no hay perfil activo", async () => {
    let sentBody = null;
    setMockProfile(null);
    setMockRest({
        async post(_url, body) {
            sentBody = body;
            return { data: [{ id: "exp-11", ...body }] };
        },
    });

    const { createExpense } = await loadExpensesService();
    await createExpense({
        expense_date: "2026-12-09",
        category: "Transporte",
        reason: "Mensajería",
        description: "Envío local",
        amount: 15000,
    });

    assert.equal("created_by" in sentBody, false);
    assert.equal(sentBody.amount, 15000);
});

test("updateExpense y deleteExpense envían PATCH con id correcto", async () => {
    const patches = [];
    setMockRest({
        async patch(url, body, config) {
            patches.push({ url, body, config });
            return { data: [{ id: "exp-22", ...body }] };
        },
    });

    const { updateExpense, deleteExpense } = await loadExpensesService();

    const updated = await updateExpense("exp-22", {
        expense_date: "2026-12-08",
        category: "Publicidad",
        reason: "Pauta",
        description: "Campaña diciembre",
        amount: "120000",
    });

    assert.equal(patches[0].url, "/expenses");
    assert.equal(patches[0].config.params.id, "eq.exp-22");
    assert.equal(patches[0].body.amount, 120000);
    assert.equal(updated.amount, 120000);

    const deleted = await deleteExpense("exp-22");
    assert.deepEqual(patches[1].body, { deleted: true });
    assert.equal(deleted.id, "exp-22");
});
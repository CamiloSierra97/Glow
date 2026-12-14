import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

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
const validationUrl = pathToFileURL(path.resolve("src/services/dataValidation.js")).href;
const serviceErrorsUrl = pathToFileURL(path.resolve("src/services/serviceErrors.js")).href;

const patchedServiceCode = rawServiceCode
    .replace("../lib/supabaseApi", mockSupabaseUrl)
    .replace("./authService", mockAuthUrl)
    .replace("./dataValidation", validationUrl)
    .replace("./serviceErrors", serviceErrorsUrl);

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
    setMockProfile({ id: "70000000-0000-4000-8000-000000000099", role: "admin" });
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
        reason: "  Bolsas Tracy Store ",
        description: " Lote de bolsas de envío ",
        amount: "78000",
    });

    assert.equal(posts[0].url, "/expenses");
    assert.equal(posts[0].body.expense_date, "2026-12-09");
    assert.equal(posts[0].body.amount, 78000);
    assert.equal(posts[0].body.reason, "Bolsas Tracy Store");
    assert.equal(posts[0].body.description, "Lote de bolsas de envío");
    assert.equal(posts[0].body.created_by, "70000000-0000-4000-8000-000000000099");
    assert.match(posts[0].config.headers.Prefer, /return=representation/);
    assert.equal(created.id, "exp-10");
});

test("createExpense rechaza montos no finitos, cero o negativos antes de enviar", async () => {
    let postCalls = 0;
    setMockProfile(null);
    setMockRest({
        async post() {
            postCalls += 1;
            return { data: [] };
        },
    });

    const { createExpense } = await loadExpensesService();
    for (const amount of [Number.NaN, 0, -1]) {
        await assert.rejects(() =>
            createExpense({
                expense_date: "2026-12-09",
                amount,
            })
        );
    }
    await assert.rejects(() =>
        createExpense({
            expense_date: "2026-02-31",
            amount: 10,
        })
    );
    assert.equal(postCalls, 0);
});

test("createExpense traduce errores HTTP de Supabase a un mensaje legible", async () => {
    setMockProfile(null);
    setMockRest({
        async post() {
            throw Object.assign(new Error("Request failed with status code 400"), {
                response: {
                    status: 400,
                    data: { msg: "La categoría no está permitida." },
                },
            });
        },
    });
    const { createExpense } = await loadExpensesService();

    await assert.rejects(
        () =>
            createExpense({
                expense_date: "2026-12-09",
                category: "Operativo",
                amount: 100,
            }),
        /La categoría no está permitida\./
    );
});

test("createExpense normaliza created_by a null si no hay perfil activo", async () => {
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

    assert.equal(sentBody.created_by, null);
    assert.equal(sentBody.amount, 15000);
});

test("updateExpense rechaza montos negativos y normaliza fechas ISO", async () => {
    let patchedBody = null;
    setMockRest({
        async patch(_url, body) {
            patchedBody = body;
            return { data: [body] };
        },
    });

    const { updateExpense } = await loadExpensesService();
    await assert.rejects(() =>
        updateExpense("exp-1", {
            expense_date: "2026-12-08",
            amount: -5,
        })
    );
    assert.equal(patchedBody, null);

    await updateExpense("exp-1", {
        expense_date: "2026-12-08T15:30:00Z",
        amount: "12.5",
        reason: "  Mensajería  ",
    });
    assert.equal(patchedBody.expense_date, "2026-12-08");
    assert.equal(patchedBody.amount, 12.5);
    assert.equal(patchedBody.reason, "Mensajería");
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
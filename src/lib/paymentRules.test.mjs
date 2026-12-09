import test from "node:test";
import assert from "node:assert/strict";
import {
    calculateSistecreditoPayoutDate,
    calculateOrderFinancials,
} from "./paymentRules.js";

test("Transferencia/Nequi entra el mismo día sin comisión", () => {
    const res = calculateOrderFinancials({
        totalAmount: 150000,
        paymentMethod: "Nequi",
        orderDate: "2026-12-09",
        status: "Pagado",
    });

    assert.deepEqual(res, {
        gross_amount: 150000,
        gateway_fee: 0,
        net_amount: 150000,
        payout_status: "Recibido",
        expected_payout_date: "2026-12-09",
        payout_date: "2026-12-09",
    });
});

test("ePayco calcula 2.64% + $690 y suma 2 días hábiles", () => {
    // 2026-12-04 es viernes -> +2 días hábiles => martes 2026-12-08
    const res = calculateOrderFinancials({
        totalAmount: 100000,
        paymentMethod: "PSE",
        orderDate: "2026-12-04",
        status: "Pagado",
    });

    assert.equal(res.gross_amount, 100000);
    assert.equal(res.gateway_fee, 3330);
    assert.equal(res.net_amount, 96670);
    assert.equal(res.payout_status, "Por cobrar");
    assert.equal(res.expected_payout_date, "2026-12-08");
    assert.equal(res.payout_date, null);
});

test("Sistecrédito aplica 3% y calcula fecha tras 8 días calendario", () => {
    // 2026-12-01 (martes) + 8 días = 2026-12-09 (miércoles) -> viernes 2026-12-18
    assert.equal(calculateSistecreditoPayoutDate("2026-12-01"), "2026-12-18");

    const res = calculateOrderFinancials({
        totalAmount: 200000,
        paymentMethod: "Sistecredito",
        orderDate: "2026-12-01",
        status: "Pagado",
    });

    assert.equal(res.gateway_fee, 6000);
    assert.equal(res.net_amount, 194000);
    assert.equal(res.payout_status, "Por cobrar");
    assert.equal(res.expected_payout_date, "2026-12-18");
});

test("Contraentrega suma 5 días calendario y queda por cobrar", () => {
    const res = calculateOrderFinancials({
        totalAmount: 95000,
        paymentMethod: "Contraentrega",
        orderDate: "2026-12-09",
        status: "Pagado",
    });

    assert.equal(res.gateway_fee, 0);
    assert.equal(res.net_amount, 95000);
    assert.equal(res.payout_status, "Por cobrar");
    assert.equal(res.expected_payout_date, "2026-12-14");
});

test("Pedido cancelado deja neto en 0 y cartera en No aplica", () => {
    const res = calculateOrderFinancials({
        totalAmount: 180000,
        paymentMethod: "Sistecredito",
        orderDate: "2026-12-01",
        status: "Cancelado",
    });

    assert.deepEqual(res, {
        gross_amount: 180000,
        gateway_fee: 0,
        net_amount: 0,
        payout_status: "No aplica",
        expected_payout_date: null,
        payout_date: null,
    });
});
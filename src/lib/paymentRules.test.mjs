import test from "node:test";
import assert from "node:assert/strict";
import {
    calculateSistecreditoPayoutDate,
    calculateOrderFinancials,
    isNonRevenueOrderStatus,
    shouldRestockOrder,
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

test("Cancelado y Devolución son estados sin ingresos", () => {
    assert.equal(isNonRevenueOrderStatus(" Cancelado "), true);
    assert.equal(isNonRevenueOrderStatus("Devolución"), true);
    assert.equal(isNonRevenueOrderStatus("devolucion"), true);
    assert.equal(isNonRevenueOrderStatus("Pagado"), false);

    const res = calculateOrderFinancials({
        totalAmount: 180000,
        paymentMethod: "PSE",
        orderDate: "2026-12-01",
        status: "Devolución",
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

test("Solo reintegra inventario al pasar de un estado activo a uno sin ingresos", () => {
    assert.equal(shouldRestockOrder("Enviado", "Devolución"), true);
    assert.equal(shouldRestockOrder("Pagado", "Cancelado"), true);
    assert.equal(shouldRestockOrder("Cancelado", "Devolución"), false);
    assert.equal(shouldRestockOrder("Devolución", "Cancelado"), false);
});

test("Casos borde: monto cero/negativo, cambio de año y fronteras de Sistecrédito", () => {
    // Monto negativo se clampa a 0 y ePayco no cobra $690 fijos sobre $0
    const zeroRes = calculateOrderFinancials({
        totalAmount: -50000,
        paymentMethod: "TarjetaCredito",
        orderDate: "2026-12-09",
        status: "Pagado",
    });
    assert.equal(zeroRes.gross_amount, 0);
    assert.equal(zeroRes.gateway_fee, 0);
    assert.equal(zeroRes.net_amount, 0);

    // Cambio de año con Contraentrega (+5 días calendario desde 2026-12-29 -> 2027-01-03)
    const yearWrap = calculateOrderFinancials({
        totalAmount: 120000,
        paymentMethod: "Contraentrega",
        orderDate: "2026-12-29",
        status: "Pagado",
    });
    assert.equal(yearWrap.expected_payout_date, "2027-01-03");

    // Sistecrédito: +8 días cae jueves (2026-12-02 + 8 = 2026-12-10 Jue -> dom 13 + 5 = vie 18)
    assert.equal(calculateSistecreditoPayoutDate("2026-12-02"), "2026-12-18");
    // Sistecrédito: +8 días cae sábado (2026-11-28 + 8 = 2026-12-06 Dom? No: 2026-11-27 Vie + 8 = 2026-12-05 Sáb -> vie 2026-12-11)
    assert.equal(calculateSistecreditoPayoutDate("2026-11-27"), "2026-12-11");
});
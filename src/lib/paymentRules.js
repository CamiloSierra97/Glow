function parseISODate(isoDateStr) {
    const clean = String(isoDateStr || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const [y, m, d] = clean.split("-").map(Number);
    return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

function toISODate(dateObj) {
    return dateObj.toISOString().slice(0, 10);
}

function addCalendarDays(isoDateStr, daysToAdd) {
    const dt = parseISODate(isoDateStr);
    dt.setUTCDate(dt.getUTCDate() + daysToAdd);
    return toISODate(dt);
}

function addBusinessDays(isoDateStr, daysToAdd) {
    const dt = parseISODate(isoDateStr);
    let added = 0;
    while (added < daysToAdd) {
        dt.setUTCDate(dt.getUTCDate() + 1);
        const day = dt.getUTCDay(); // 0 = Dom, 6 = Sáb
        if (day !== 0 && day !== 6) {
            added += 1;
        }
    }
    return toISODate(dt);
}

/**
 * Regla Sistecredito de Angie:
 * - El pedido debe cumplir 8 días calendario.
 * - Si al cumplir 8 días cae en Lun..Jue (1..4), entra al cierre dominical de esa semana y se paga el viernes siguiente (+5 días desde el domingo).
 * - Si al cumplir 8 días cae en Vie..Dom (5, 6, 0), entra al ciclo de la semana siguiente y se paga el viernes de esa semana.
 */
export function calculateSistecreditoPayoutDate(orderDateStr) {
    const matureDate = parseISODate(addCalendarDays(orderDateStr, 8));
    const dow = matureDate.getUTCDay(); // 0=Dom, 1=Lun, 2=Mar, 3=Mié, 4=Jue, 5=Vie, 6=Sáb

    if (dow >= 1 && dow <= 4) {
        // Domingo de esa semana + 5 días = viernes siguiente
        const daysToSunday = 7 - dow;
        return addCalendarDays(toISODate(matureDate), daysToSunday + 5);
    }

    // Viernes (5), Sábado (6) o Domingo (0) -> viernes de la semana siguiente
    const daysToNextFriday = dow === 0 ? 5 : dow === 6 ? 6 : 7;
    return addCalendarDays(toISODate(matureDate), daysToNextFriday);
}

export const EPAYCO_METHODS = ["PSE", "TarjetaCredito", "Efecty"];
export const RECEIVABLE_METHODS = ["Sistecredito", "Contraentrega", ...EPAYCO_METHODS];
export const PAYMENT_METHODS = [
    "Transferencia",
    "Nequi",
    "Bancolombia",
    "Daviplata",
    "Sistecredito",
    "Contraentrega",
    "TarjetaCredito",
    "PSE",
    "Efecty",
    "PayPal",
];

export function isNonRevenueOrderStatus(status) {
    const normalizedStatus = String(status || "").trim().toLowerCase();
    return ["cancelado", "devolución", "devolucion"].includes(normalizedStatus);
}

export function shouldRestockOrder(previousStatus, nextStatus) {
    return (
        isNonRevenueOrderStatus(nextStatus) &&
        !isNonRevenueOrderStatus(previousStatus)
    );
}

export function calculateOrderFinancials({ totalAmount, paymentMethod, orderDate, status }) {
    const gross = Math.max(0, Number(totalAmount || 0));
    const method = String(paymentMethod || "Transferencia");
    const dateStr = String(orderDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const orderStatus = String(status || "Pagado");

    if (isNonRevenueOrderStatus(orderStatus)) {
        return {
            gross_amount: gross,
            gateway_fee: 0,
            net_amount: 0,
            payout_status: "No aplica",
            expected_payout_date: null,
            payout_date: null,
        };
    }

    let gatewayFee = 0;
    if (method === "Sistecredito") {
        gatewayFee = Math.round(gross * 0.03);
    } else if (EPAYCO_METHODS.includes(method)) {
        gatewayFee = gross > 0 ? Math.round(gross * 0.0264) + 690 : 0;
    }

    const netAmount = Math.max(0, gross - gatewayFee);

    if (method === "Sistecredito") {
        return {
            gross_amount: gross,
            gateway_fee: gatewayFee,
            net_amount: netAmount,
            payout_status: "Por cobrar",
            expected_payout_date: calculateSistecreditoPayoutDate(dateStr),
            payout_date: null,
        };
    }

    if (EPAYCO_METHODS.includes(method)) {
        return {
            gross_amount: gross,
            gateway_fee: gatewayFee,
            net_amount: netAmount,
            payout_status: "Por cobrar",
            expected_payout_date: addBusinessDays(dateStr, 2),
            payout_date: null,
        };
    }

    if (method === "Contraentrega") {
        return {
            gross_amount: gross,
            gateway_fee: 0,
            net_amount: netAmount,
            payout_status: "Por cobrar",
            expected_payout_date: addCalendarDays(dateStr, 5),
            payout_date: null,
        };
    }

    // Transferencia, Nequi, Bancolombia, Daviplata, PayPal -> entra directo
    return {
        gross_amount: gross,
        gateway_fee: 0,
        net_amount: netAmount,
        payout_status: "Recibido",
        expected_payout_date: dateStr,
        payout_date: dateStr,
    };
}
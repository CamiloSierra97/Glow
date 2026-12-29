import { BUSINESS_RULES } from "./businessRules.js";

function parseISODate(isoDateStr) {
  const clean = String(
    isoDateStr || new Date().toISOString().slice(0, 10),
  ).slice(0, 10);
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
  const payoutRule = BUSINESS_RULES.sistecredito.payout;
  const matureDate = parseISODate(
    addCalendarDays(orderDateStr, payoutRule.maturityDays),
  );
  const dow = matureDate.getUTCDay(); // 0=Dom, 1=Lun, 2=Mar, 3=Mié, 4=Jue, 5=Vie, 6=Sáb

  if (dow <= payoutRule.cycleCutoffWeekday) {
    const daysUntilSettlement =
      (payoutRule.settlementWeekday - dow + payoutRule.cycleDays) %
      payoutRule.cycleDays;
    return addCalendarDays(
      toISODate(matureDate),
      daysUntilSettlement + payoutRule.cycleDays,
    );
  }

  const daysToNextSettlement =
    (payoutRule.settlementWeekday - dow + payoutRule.cycleDays) %
      payoutRule.cycleDays || payoutRule.cycleDays;
  return addCalendarDays(toISODate(matureDate), daysToNextSettlement);
}

export const EPAYCO_METHODS = BUSINESS_RULES.epayco.paymentMethods;
export const RECEIVABLE_METHODS = [
  ...BUSINESS_RULES.sistecredito.paymentMethods,
  ...BUSINESS_RULES.contraentrega.paymentMethods,
  ...EPAYCO_METHODS,
];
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
  const normalizedStatus = String(status || "")
    .trim()
    .toLowerCase();
  return ["cancelado", "devolución", "devolucion"].includes(normalizedStatus);
}

export function shouldRestockOrder(previousStatus, nextStatus) {
  return (
    isNonRevenueOrderStatus(nextStatus) &&
    !isNonRevenueOrderStatus(previousStatus)
  );
}

export function calculateOrderFinancials({
  totalAmount,
  paymentMethod,
  orderDate,
  status,
}) {
  const gross = Math.max(0, Number(totalAmount || 0));
  const method = String(paymentMethod || "Transferencia");
  const dateStr = String(
    orderDate || new Date().toISOString().slice(0, 10),
  ).slice(0, 10);
  const orderStatus = String(status || "Pagado");
  const isCancelled = orderStatus.trim().toLowerCase() === "cancelado";
  const providerRule =
    Object.values(BUSINESS_RULES).find((rule) =>
      rule.paymentMethods.includes(method),
    ) || BUSINESS_RULES.direct;

  if (isNonRevenueOrderStatus(orderStatus)) {
    return {
      gross_amount: gross,
      gateway_fee: 0,
      net_amount: isCancelled ? gross : 0,
      payout_status: "No aplica",
      expected_payout_date: null,
      payout_date: null,
    };
  }

  const gatewayFee =
    gross > 0
      ? Math.round(gross * providerRule.commission.rate) +
        providerRule.commission.fixedFee
      : 0;

  const netAmount = Math.max(0, gross - gatewayFee);

  if (providerRule.payout.type === "weekly_after_maturity") {
    return {
      gross_amount: gross,
      gateway_fee: gatewayFee,
      net_amount: netAmount,
      payout_status: "Por cobrar",
      expected_payout_date: calculateSistecreditoPayoutDate(dateStr),
      payout_date: null,
    };
  }

  if (providerRule.payout.type === "business_days") {
    return {
      gross_amount: gross,
      gateway_fee: gatewayFee,
      net_amount: netAmount,
      payout_status: "Por cobrar",
      expected_payout_date: addBusinessDays(dateStr, providerRule.payout.days),
      payout_date: null,
    };
  }

  if (providerRule.payout.type === "calendar_days") {
    return {
      gross_amount: gross,
      gateway_fee: 0,
      net_amount: netAmount,
      payout_status: "Por cobrar",
      expected_payout_date: addCalendarDays(dateStr, providerRule.payout.days),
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

export const BUSINESS_RULES = Object.freeze({
  direct: Object.freeze({
    name: "Recaudo directo",
    effectiveDateSource: "order_date",
    paymentMethods: ["Transferencia", "Nequi", "Bancolombia", "Daviplata", "PayPal"],
    commission: Object.freeze({ rate: 0, fixedFee: 0 }),
    payout: Object.freeze({ type: "same_day", days: 0 }),
  }),
  sistecredito: Object.freeze({
    name: "Sistecrédito",
    effectiveDateSource: "order_date",
    paymentMethods: ["Sistecredito"],
    commission: Object.freeze({ rate: 0.03, fixedFee: 0 }),
    payout: Object.freeze({
      type: "weekly_after_maturity",
      maturityDays: 8,
      settlementWeekday: 5,
      cycleCutoffWeekday: 4,
      cycleDays: 7,
    }),
  }),
  epayco: Object.freeze({
    name: "ePayco",
    effectiveDateSource: "order_date",
    paymentMethods: ["PSE", "TarjetaCredito", "Efecty"],
    commission: Object.freeze({ rate: 0.0264, fixedFee: 690 }),
    payout: Object.freeze({ type: "business_days", days: 2 }),
  }),
  contraentrega: Object.freeze({
    name: "Contraentrega",
    effectiveDateSource: "order_date",
    paymentMethods: ["Contraentrega"],
    commission: Object.freeze({ rate: 0, fixedFee: 0 }),
    payout: Object.freeze({ type: "calendar_days", days: 5 }),
  }),
});

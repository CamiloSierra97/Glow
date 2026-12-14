import { formatCOP } from "../orderUtils";

export default function OrderSettlementModal({ form }) {
    const {
        isSettleOpen, setIsSettleOpen, handleConfirmSettle, settleError,
    settleGateway, setSettleGateway, setSelectedOrderIdsToSettle, settleDate,
    setSettleDate, pendingOrdersForGateway, selectedOrderIdsToSettle,
    toggleOrderToSettle, settleAmountOverride, setSettleAmountOverride,
    suggestedSettleTotal, settleReason, setSettleReason, settling,
    } = form;

    return (
        <>
            {isSettleOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#222222]/45 p-4 backdrop-blur-[1px]">
                    <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#e2c6bc] bg-[#ffffff] shadow-2xl">
                        <div className="flex items-center justify-between border-b border-[#e2c6bc] bg-[#f2f2f2]/70 px-5 py-4">
                            <div>
                                <h2 className="text-lg font-bold text-[#222222]">Conciliar abono a caja</h2>
                                <p className="text-xs text-[#733a22]/80">
                                    Selecciona los pedidos que ya te pagaron para registrar el ingreso real en caja.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsSettleOpen(false)}
                                className="cursor-pointer rounded-xl border border-[#e2c6bc] bg-[#ffffff] px-2.5 py-1.5 text-xs font-bold text-[#733a22]"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleConfirmSettle} className="space-y-4 overflow-y-auto p-5" data-role="payout-settlement-form">
                            {settleError && (
                                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                                    {settleError}
                                </div>
                            )}

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-xs font-semibold">Pasarela / Medio</label>
                                    <select
                                        value={settleGateway}
                                        onChange={(e) => {
                                            setSettleGateway(e.target.value)
                                            setSelectedOrderIdsToSettle([])
                                        }}
                                        className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                                    >
                                        <option value="Sistecredito">Sistecredito</option>
                                        <option value="Contraentrega">Contraentrega</option>
                                        <option value="ePayco">ePayco (PSE / Tarjeta / Efecty)</option>
                                        <option value="ALL">Todos los pendientes</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-semibold">Fecha en que entró al banco</label>
                                    <input
                                        type="date"
                                        required
                                        value={settleDate}
                                        onChange={(e) => setSettleDate(e.target.value)}
                                        className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                                    />
                                </div>
                            </div>

                            <div className="rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/40 p-3">
                                <div className="mb-2 flex items-center justify-between">
                                    <span className="text-xs font-semibold text-[#222222]">
                                        Pedidos &ldquo;Por cobrar&rdquo; ({pendingOrdersForGateway.length})
                                    </span>
                                    {pendingOrdersForGateway.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (selectedOrderIdsToSettle.length === pendingOrdersForGateway.length) {
                                                    setSelectedOrderIdsToSettle([])
                                                } else {
                                                    setSelectedOrderIdsToSettle(pendingOrdersForGateway.map((o) => o.id))
                                                }
                                            }}
                                            className="cursor-pointer text-xs font-semibold text-[#a86d43] underline"
                                        >
                                            {selectedOrderIdsToSettle.length === pendingOrdersForGateway.length
                                                ? "Deseleccionar todos"
                                                : "Seleccionar todos"}
                                        </button>
                                    )}
                                </div>

                                {pendingOrdersForGateway.length === 0 ? (
                                    <p className="py-4 text-center text-xs text-[#733a22]/80">
                                        No hay pedidos pendientes de cobro para este filtro.
                                    </p>
                                ) : (
                                    <div className="max-h-52 divide-y divide-[#e2c6bc]/60 overflow-y-auto rounded-xl border border-[#e2c6bc] bg-white">
                                        {pendingOrdersForGateway.map((o) => {
                                            const checked = selectedOrderIdsToSettle.includes(o.id)
                                            const net = Number(
                                                o.net_amount ?? Number(o.total_amount || 0) - Number(o.gateway_fee || 0)
                                            )
                                            return (
                                                <label
                                                    key={o.id}
                                                    className="flex cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-xs hover:bg-[#e2c6bc]/15"
                                                >
                                                    <div className="flex items-center gap-2.5">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => toggleOrderToSettle(o.id)}
                                                            className="h-4 w-4 accent-[#733a22]"
                                                        />
                                                        <div>
                                                            <p className="font-semibold text-[#222222]">
                                                                {o.customers?.full_name || "Cliente"} • {o.order_date}
                                                            </p>
                                                            <p className="text-[11px] text-[#733a22]/80">
                                                                {o.payment_method} • Bruto {formatCOP(o.total_amount)}
                                                                {Number(o.gateway_fee || 0) > 0
                                                                    ? ` • Comisión -${formatCOP(o.gateway_fee)}`
                                                                    : ""}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <span className="font-bold text-emerald-800">
                                                        {formatCOP(net)}
                                                    </span>
                                                </label>
                                            )
                                        })}
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-xs font-semibold">
                                        Monto recibido en banco (sugerido: {formatCOP(suggestedSettleTotal)})
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        value={settleAmountOverride}
                                        onChange={(e) => setSettleAmountOverride(e.target.value)}
                                        placeholder={String(suggestedSettleTotal)}
                                        className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-semibold">
                                        Concepto en flujo de caja (opcional)
                                    </label>
                                    <input
                                        type="text"
                                        value={settleReason}
                                        onChange={(e) => setSettleReason(e.target.value)}
                                        placeholder={`Ej. Liquidación ${settleGateway}`}
                                        className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3 py-2 text-xs"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center justify-between border-t border-[#e2c6bc]/70 pt-3">
                                <span className="text-xs font-bold text-[#222222]">
                                    {selectedOrderIdsToSettle.length} pedido(s) • Total a registrar:{" "}
                                    {formatCOP(
                                        settleAmountOverride !== ""
                                            ? Number(settleAmountOverride)
                                            : suggestedSettleTotal
                                    )}
                                </span>
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setIsSettleOpen(false)}
                                        className="cursor-pointer rounded-xl border border-[#e2c6bc] px-4 py-2 text-xs font-semibold text-[#733a22]"
                                    >
                                        Cancelar
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={settling || selectedOrderIdsToSettle.length === 0}
                                        className="cursor-pointer rounded-xl bg-linear-to-r from-[#a86d43] to-[#733a22] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                                    >
                                        {settling ? "Conciliando..." : "Registrar abono en caja"}
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}

        </>
    );
}

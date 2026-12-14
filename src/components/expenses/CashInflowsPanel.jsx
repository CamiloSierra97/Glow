import { X } from "lucide-react";

export function CashInflowsTable({ inflows, loading, formatCOP }) {
    return (
        <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] shadow-xs overflow-hidden" data-component="cash-inflows-table">
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse" data-table="cash-inflows">
                    <thead>
                        <tr className="border-b border-[#e2c6bc] text-xs uppercase text-[#733a22] bg-[#e2c6bc]/25">
                            <th className="py-3.5 px-4">Fecha abono</th>
                            <th className="py-3.5 px-4">Origen / Motivo</th>
                            <th className="py-3.5 px-4 text-right">Monto recibido</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e2c6bc]/40 text-sm">
                        {loading ? (
                            <tr>
                                <td colSpan="3" className="py-10 text-center text-[#733a22]/80">
                                    Cargando entradas de caja...
                                </td>
                            </tr>
                        ) : inflows.length === 0 ? (
                            <tr>
                                <td colSpan="3" className="py-10 text-center text-[#733a22]/80">
                                    No hay entradas de caja registradas con este filtro.
                                </td>
                            </tr>
                        ) : (
                            inflows.map((inflow) => (
                                <tr key={inflow.id} className="hover:bg-[#d1c9c9]/40 transition">
                                    <td className="py-3 px-4 text-xs text-[#733a22] whitespace-nowrap">
                                        {inflow.inflow_date ||
                                            String(inflow.created_at || "").slice(0, 10) ||
                                            "—"}
                                    </td>
                                    <td className="py-3 px-4 font-medium text-[#222222]">
                                        {inflow.source_reason || "Ingreso en caja"}
                                    </td>
                                    <td className="py-3 px-4 text-right font-bold text-emerald-800 whitespace-nowrap">
                                        +{formatCOP(inflow.amount)}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export function CashInflowModal({
    isOpen,
    form,
    saving,
    onChangeForm,
    onClose,
    onSubmit,
}) {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" data-component="cash-inflow-modal">
            <div className="w-full max-w-md rounded-2xl border border-[#e2c6bc] bg-white p-6 shadow-xl space-y-4">
                <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-[#222222]">
                        Registrar entrada en caja
                    </h3>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1 rounded-lg text-[#733a22] hover:bg-[#e2c6bc]/30 cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <form onSubmit={onSubmit} className="space-y-3.5" data-role="cash-inflow-form">
                    <div>
                        <label className="block text-xs font-semibold text-[#733a22] mb-1">
                            Fecha de ingreso
                        </label>
                        <input
                            type="date"
                            data-field="inflow-date"
                            required
                            value={form.inflow_date}
                            onChange={(e) =>
                                onChangeForm({ ...form, inflow_date: e.target.value })
                            }
                            className="w-full border border-[#e2c6bc] rounded-xl px-3.5 py-2 text-sm text-[#222222]"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-[#733a22] mb-1">
                            Origen / Motivo
                        </label>
                        <input
                            type="text"
                            required
                            value={form.source_reason}
                            onChange={(e) =>
                                onChangeForm({ ...form, source_reason: e.target.value })
                            }
                            placeholder="Ej. Retiro ePayco, Aporte inicial, Cobro directo..."
                            className="w-full border border-[#e2c6bc] rounded-xl px-3.5 py-2 text-sm text-[#222222]"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-[#733a22] mb-1">
                            Monto recibido (COP)
                        </label>
                        <input
                            type="number"
                            min="1"
                            required
                            value={form.amount}
                            onChange={(e) => onChangeForm({ ...form, amount: e.target.value })}
                            placeholder="Ej. 150000"
                            className="w-full border border-[#e2c6bc] rounded-xl px-3.5 py-2 text-sm text-[#222222]"
                        />
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 rounded-xl border border-[#e2c6bc] text-xs font-semibold text-[#733a22] hover:bg-[#e2c6bc]/20 cursor-pointer"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                        >
                            {saving ? "Guardando..." : "Guardar entrada"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default function CashInflowsPanel({
    inflows,
    loading,
    formatCOP,
    isModalOpen,
    form,
    saving,
    onChangeForm,
    onCloseModal,
    onSubmitModal,
}) {
    return (
        <>
            <CashInflowsTable inflows={inflows} loading={loading} formatCOP={formatCOP} />
            <CashInflowModal
                isOpen={isModalOpen}
                form={form}
                saving={saving}
                onChangeForm={onChangeForm}
                onClose={onCloseModal}
                onSubmit={onSubmitModal}
            />
        </>
    );
}
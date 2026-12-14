import { X } from "lucide-react";

export default function ExpenseFormModal({
    isOpen,
    editingExpense,
    form,
    categories,
    saving,
    onChangeForm,
    onClose,
    onSubmit,
}) {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" data-component="expense-form-modal">
            <div className="w-full max-w-md rounded-2xl border border-[#e2c6bc] bg-white p-6 shadow-xl space-y-4">
                <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-[#222222]">
                        {editingExpense ? "Editar gasto" : "Registrar gasto"}
                    </h3>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1 rounded-lg text-[#733a22] hover:bg-[#e2c6bc]/30 cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <form onSubmit={onSubmit} className="space-y-3.5" data-role="expense-form">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-[#733a22] mb-1">
                                Categoría
                            </label>
                            <select
                                data-field="category"
                                value={form.category}
                                onChange={(e) => onChangeForm({ ...form, category: e.target.value })}
                                className="w-full border border-[#e2c6bc] rounded-xl px-3 py-2 text-sm text-[#222222] bg-white"
                            >
                                {categories.map((cat) => (
                                    <option key={cat} value={cat}>
                                        {cat}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-[#733a22] mb-1">
                                Fecha
                            </label>
                            <input
                                type="date"
                                data-field="expense-date"
                                required
                                value={form.expense_date}
                                onChange={(e) =>
                                    onChangeForm({ ...form, expense_date: e.target.value })
                                }
                                className="w-full border border-[#e2c6bc] rounded-xl px-3 py-2 text-sm text-[#222222]"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-[#733a22] mb-1">
                            Motivo / Proveedor
                        </label>
                        <input
                            type="text"
                            data-field="reason"
                            required
                            value={form.reason}
                            onChange={(e) => onChangeForm({ ...form, reason: e.target.value })}
                            placeholder="Ej. Domicilio, Sitio Web, Girly, Capcut..."
                            className="w-full border border-[#e2c6bc] rounded-xl px-3.5 py-2 text-sm text-[#222222]"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-[#733a22] mb-1">
                            Descripción detallada
                        </label>
                        <input
                            type="text"
                            data-field="description"
                            required
                            value={form.description}
                            onChange={(e) =>
                                onChangeForm({ ...form, description: e.target.value })
                            }
                            placeholder="Ej. Domicilio - Diciembre 2026"
                            className="w-full border border-[#e2c6bc] rounded-xl px-3.5 py-2 text-sm text-[#222222]"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-[#733a22] mb-1">
                            Monto (COP)
                        </label>
                        <input
                            type="number"
                            data-field="amount"
                            min="1"
                            required
                            value={form.amount}
                            onChange={(e) => onChangeForm({ ...form, amount: e.target.value })}
                            placeholder="Ej. 25000"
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
                            className="px-4 py-2 rounded-xl bg-[#733a22] hover:bg-[#5c2d19] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                        >
                            {saving
                                ? "Guardando..."
                                : editingExpense
                                    ? "Guardar cambios"
                                    : "Guardar gasto"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
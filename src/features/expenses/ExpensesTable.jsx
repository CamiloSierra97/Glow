import { Pencil, Trash2 } from "lucide-react";

export default function ExpensesTable({
    expenses,
    loading,
    formatCOP,
    onEdit,
    onDelete,
}) {
    return (
        <div className="rounded-2xl border border-[#e2c6bc] bg-[#ffffff] shadow-xs overflow-hidden" data-component="expenses-table">
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse" data-table="expenses">
                    <thead>
                        <tr className="border-b border-[#e2c6bc] text-xs uppercase text-[#733a22] bg-[#e2c6bc]/25">
                            <th className="py-3.5 px-4">Fecha</th>
                            <th className="py-3.5 px-4">Categoría</th>
                            <th className="py-3.5 px-4">Motivo</th>
                            <th className="py-3.5 px-4">Descripción</th>
                            <th className="py-3.5 px-4 text-right">Monto</th>
                            <th className="py-3.5 px-4 text-center">Acciones</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e2c6bc]/40 text-sm">
                        {loading ? (
                            <tr>
                                <td colSpan="6" className="py-10 text-center text-[#733a22]/80">
                                    Cargando gastos...
                                </td>
                            </tr>
                        ) : expenses.length === 0 ? (
                            <tr>
                                <td colSpan="6" className="py-10 text-center text-[#733a22]/80">
                                    No hay gastos registrados con este filtro.
                                </td>
                            </tr>
                        ) : (
                            expenses.map((item) => (
                                <tr key={item.id} className="hover:bg-[#d1c9c9]/40 transition">
                                    <td className="py-3 px-4 text-xs text-[#733a22] whitespace-nowrap">
                                        {item.expense_date || "—"}
                                    </td>
                                    <td className="py-3 px-4 whitespace-nowrap">
                                        <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#e2c6bc]/45 text-[#733a22]">
                                            {item.category || "Sin categoría"}
                                        </span>
                                    </td>
                                    <td className="py-3 px-4 font-semibold text-[#222222] whitespace-nowrap">
                                        {item.reason || "—"}
                                    </td>
                                    <td className="py-3 px-4 text-xs text-[#222222]/85">
                                        {item.description || "—"}
                                    </td>
                                    <td className="py-3 px-4 text-right font-semibold text-[#222222] whitespace-nowrap">
                                        {formatCOP(item.amount)}
                                    </td>
                                    <td className="py-3 px-4">
                                        <div className="flex items-center justify-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => onEdit(item)}
                                                title="Editar gasto"
                                                className="p-1.5 rounded-lg border border-[#e2c6bc] text-[#733a22] hover:bg-[#e2c6bc]/35 transition cursor-pointer"
                                            >
                                                <Pencil className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => onDelete(item)}
                                                title="Eliminar gasto"
                                                className="p-1.5 rounded-lg border border-[#e2c6bc] text-[#733a22] hover:bg-rose-50 hover:text-rose-700 transition cursor-pointer"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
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
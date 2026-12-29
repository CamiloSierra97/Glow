import { Pencil, Trash2 } from "lucide-react";
import GlowLoader from "../../components/ui/GlowLoader";
import { isInventoryPurchaseExpense } from "../dashboard/components/dashboardHelpers";

export default function ExpensesTable({
  expenses,
  loading,
  formatCOP,
  onEdit,
  onDelete,
}) {
  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-[#e2c6bc] bg-[#ffffff] shadow-xs"
      data-component="expenses-table"
    >
      <GlowLoader
        loading={loading}
        label="Cargando gastos..."
        size="sm"
        className="pointer-events-none absolute inset-x-0 top-12 bottom-0 z-10 min-h-0 justify-start bg-white/90 py-0"
      />
      <div className="overflow-x-auto">
        <table
          className="w-full text-left border-collapse"
          data-table="expenses"
        >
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
            {loading && expenses.length === 0 ? (
              <tr>
                <td colSpan="6" className="h-40" />
              </tr>
            ) : expenses.length === 0 ? (
              <tr>
                <td colSpan="6" className="py-10 text-center text-[#733a22]/80">
                  No hay gastos registrados con este filtro.
                </td>
              </tr>
            ) : (
              expenses.map((item) => {
                const isInventory = isInventoryPurchaseExpense(item);
                return (
                  <tr
                    key={item.id}
                    className="hover:bg-[#d1c9c9]/40 transition"
                  >
                    <td className="py-3 px-4 text-xs text-[#733a22] whitespace-nowrap">
                      {item.expense_date || "—"}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          isInventory
                            ? "bg-amber-100 text-amber-900"
                            : "bg-[#e2c6bc]/45 text-[#733a22]"
                        }`}
                      >
                        {item.category || "Sin categoría"}
                      </span>
                      {isInventory && (
                        <span className="ml-1.5 text-[10px] font-semibold uppercase text-amber-800">
                          Inv. stock
                        </span>
                      )}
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
                          aria-label={`Editar gasto ${item.reason || item.description || item.id}`}
                          className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-[#a86d43] p-1.5 text-white transition hover:bg-[#733a22]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(item)}
                          title="Eliminar gasto"
                          aria-label={`Eliminar gasto ${item.reason || item.description || item.id}`}
                          className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 transition hover:bg-rose-100"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

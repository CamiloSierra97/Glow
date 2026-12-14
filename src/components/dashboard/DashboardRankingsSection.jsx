import { useMemo, useState } from "react";
import { Award, Users } from "lucide-react";
import { formatCOP, formatNumber } from "./dashboardHelpers";

export default function DashboardRankingsSection({
    topItems,
    topCustomers,
    onOpenProduct,
    onOpenCustomer,
}) {
    const [customerSort, setCustomerSort] = useState("totalSpent");
    const sortedCustomers = useMemo(
        () =>
            [...topCustomers].sort((a, b) =>
                customerSort === "ordersCount"
                    ? b.ordersCount - a.ordersCount || b.totalSpent - a.totalSpent
                    : b.totalSpent - a.totalSpent || b.ordersCount - a.ordersCount
            ),
        [topCustomers, customerSort]
    );

    return (
        <div
            className="grid grid-cols-1 lg:grid-cols-2 gap-4"
            data-component="dashboard-rankings"
        >
            <div
                className="rounded-2xl border border-[#e2c6bc] bg-white p-5 shadow-xs"
                data-panel="top-items"
            >
                <h3 className="text-sm font-bold text-[#222222] mb-3 flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#a86d43]" />
                    Top 10 Artículos Vendidos
                </h3>
                <div className="overflow-x-auto">
                    <table
                        className="w-full text-left border-collapse text-xs"
                        data-table="item-ranking"
                    >
                        <thead>
                            <tr className="border-b border-[#e2c6bc] text-[#733a22] uppercase">
                                <th className="py-2 pr-2">#</th>
                                <th className="py-2 px-2">Artículo</th>
                                <th className="py-2 px-2 text-right">Cant.</th>
                                <th className="py-2 pl-2 text-right">Venta Neta</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#e2c6bc]/40">
                            {topItems.length === 0 ? (
                                <tr data-state="empty">
                                    <td colSpan="4" className="py-6 text-center text-[#733a22]/75">
                                        Sin ítems vendidos en este filtro.
                                    </td>
                                </tr>
                            ) : (
                                topItems.map((it, idx) => (
                                    <tr key={it.name} data-record="top-item" data-rank={idx + 1}>
                                        <td className="py-2 pr-2 font-semibold text-[#733a22]">
                                            {idx + 1}
                                        </td>
                                        <td className="py-2 px-2">
                                            {it.productIds?.length ? (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        onOpenProduct?.(
                                                            it.productId || { search: it.name }
                                                        )
                                                    }
                                                    aria-label={`Ver detalle de ${it.name}`}
                                                    className="text-left font-semibold text-[#222222] hover:text-[#733a22] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a86d43] cursor-pointer"
                                                >
                                                    {it.name}
                                                </button>
                                            ) : (
                                                <p className="font-semibold text-[#222222]">{it.name}</p>
                                            )}
                                            <p className="text-[11px] text-[#733a22]/75">{it.brand}</p>
                                        </td>
                                        <td className="py-2 px-2 text-right font-medium">
                                            {formatNumber(it.units)}
                                        </td>
                                        <td className="py-2 pl-2 text-right font-bold text-[#222222]">
                                            {formatCOP(it.netSales)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <div
                className="grid grid-rows-[auto_1fr_auto] space-y-1.5 h-full rounded-2xl border border-[#e2c6bc] bg-white p-5 shadow-xs"
                data-panel="top-customers"
            >
                <h3 className="text-sm font-bold text-[#222222] mb-3 flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#a86d43]" />
                    Principales Clientes (1 o más pedidos)
                </h3>
                <div className="max-h-127.25 min-h-0 overflow-x-auto overflow-y-auto">
                    <table
                        className="w-full text-left border-collapse text-xs"
                        data-table="customer-ranking"
                    >
                        <thead>
                            <tr className="border-b border-[#e2c6bc] text-[#733a22] uppercase">
                                <th className="py-2 pr-2">#</th>
                                <th className="py-2 px-2">Cliente</th>
                                <th className="py-2 px-2 text-right">Pedidos</th>
                                <th className="py-2 pl-2 text-right">Total Gastado</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#e2c6bc]/40">
                            {sortedCustomers.length === 0 ? (
                                <tr data-state="empty">
                                    <td colSpan="4" className="py-6 text-center text-[#733a22]/75">
                                        Sin clientes registrados en este filtro.
                                    </td>
                                </tr>
                            ) : (
                                sortedCustomers.map((c, idx) => (
                                    <tr key={c.id} data-record="top-customer" data-rank={idx + 1}>
                                        <td className="py-2 pr-2 font-semibold text-[#733a22]">
                                            {idx + 1}
                                        </td>
                                        <td className="py-2 px-2">
                                            {c.id ? (
                                                <button
                                                    type="button"
                                                    onClick={() => onOpenCustomer?.(c.id)}
                                                    aria-label={`Ver detalle de ${c.name}`}
                                                    className="text-left font-semibold text-[#222222] hover:text-[#733a22] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a86d43] cursor-pointer"
                                                >
                                                    {c.name}
                                                </button>
                                            ) : (
                                                <p className="font-semibold text-[#222222]">{c.name}</p>
                                            )}
                                            <p className="text-[11px] text-[#733a22]/75">{c.city}</p>
                                        </td>
                                        <td className="py-2 px-2 text-right font-medium">
                                            {c.ordersCount}
                                        </td>
                                        <td className="py-2 pl-2 text-right font-bold text-[#222222]">
                                            {formatCOP(c.totalSpent)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e2c6bc]/50 pt-3">
                    <span className="text-[11px] font-medium text-[#733a22]/75">
                        Ordenar clientes por
                    </span>
                    <div
                        className="inline-flex rounded-lg border border-[#e2c6bc] bg-[#f8f6f5] p-0.5 hover:cursor-pointer"
                        role="group"
                        aria-label="Ordenar principales clientes"
                        data-control="customer-sort"
                    >
                        <button
                            type="button"
                            aria-pressed={customerSort === "totalSpent"}
                            onClick={() => setCustomerSort("totalSpent")}
                            data-sort="total-spent"
                            className={`rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition ${customerSort === "totalSpent"
                                ? "bg-[#733a22] text-white shadow-xs"
                                : "text-[#733a22] hover:bg-[#e2c6bc] cursor-pointer"
                                }`}
                        >
                            Total gastado
                        </button>
                        <button
                            type="button"
                            aria-pressed={customerSort === "ordersCount"}
                            onClick={() => setCustomerSort("ordersCount")}
                            data-sort="orders-count"
                            className={`rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition ${customerSort === "ordersCount"
                                ? "bg-[#733a22] text-white shadow-xs"
                                : "text-[#733a22] hover:bg-[#e2c6bc] cursor-pointer"
                                }`}
                        >
                            Cantidad de pedidos
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
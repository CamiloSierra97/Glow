import { Award, Users } from "lucide-react";
import { formatCOP, formatNumber } from "./dashboardHelpers";

export default function DashboardRankingsSection({ topItems, topCustomers }) {
    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-[#e2c6bc] bg-white p-5 shadow-xs">
                <h3 className="text-sm font-bold text-[#222222] mb-3 flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#a86d43]" />
                    Top 10 Artículos Vendidos
                </h3>
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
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
                                <tr>
                                    <td colSpan="4" className="py-6 text-center text-[#733a22]/75">
                                        Sin ítems vendidos en este filtro.
                                    </td>
                                </tr>
                            ) : (
                                topItems.map((it, idx) => (
                                    <tr key={it.name}>
                                        <td className="py-2 pr-2 font-semibold text-[#733a22]">
                                            {idx + 1}
                                        </td>
                                        <td className="py-2 px-2">
                                            <p className="font-semibold text-[#222222]">{it.name}</p>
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

            <div className="rounded-2xl border border-[#e2c6bc] bg-white p-5 shadow-xs">
                <h3 className="text-sm font-bold text-[#222222] mb-3 flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#a86d43]" />
                    Principales Clientes (1 o más pedidos)
                </h3>
                <div className="overflow-x-auto max-h-96 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                        <thead>
                            <tr className="border-b border-[#e2c6bc] text-[#733a22] uppercase">
                                <th className="py-2 pr-2">#</th>
                                <th className="py-2 px-2">Cliente</th>
                                <th className="py-2 px-2 text-right">Pedidos</th>
                                <th className="py-2 pl-2 text-right">Total Gastado</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#e2c6bc]/40">
                            {topCustomers.length === 0 ? (
                                <tr>
                                    <td colSpan="4" className="py-6 text-center text-[#733a22]/75">
                                        Sin clientes registrados en este filtro.
                                    </td>
                                </tr>
                            ) : (
                                topCustomers.map((c, idx) => (
                                    <tr key={c.id}>
                                        <td className="py-2 pr-2 font-semibold text-[#733a22]">
                                            {idx + 1}
                                        </td>
                                        <td className="py-2 px-2">
                                            <p className="font-semibold text-[#222222]">{c.name}</p>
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
            </div>
        </div>
    );
}
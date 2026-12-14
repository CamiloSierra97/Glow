import { useMemo, useState } from "react";
import { Calculator, Download, GitMerge } from "lucide-react";
import { formatCOP } from "./dashboardHelpers";

export default function DashboardJoinsAndUtilsSection({
    joinedRows,
    todayISO,
    onOpenProduct,
    onOpenCustomer,
    onOpenOrder,
}) {
    const [calcCost, setCalcCost] = useState("");
    const [calcPrice, setCalcPrice] = useState("");

    const calcPreview = useMemo(() => {
        const cost = Number(calcCost || 0);
        const price = Number(calcPrice || 0);
        const profit = price - cost;
        const markupPct = cost > 0 ? (profit / cost) * 100 : 0;
        const marginPct = price > 0 ? (profit / price) * 100 : 0;
        return { profit, markupPct, marginPct };
    }, [calcCost, calcPrice]);

    const handleExportCSV = () => {
        const headers = [
            "Fecha",
            "Pedido",
            "Cliente",
            "Marca",
            "Producto",
            "Cantidad",
            "Venta Neta",
            "Estado",
        ];
        const rows = joinedRows.map((r) => [
            r.date,
            r.orderNumber,
            `"${String(r.customerName).replace(/"/g, '""')}"`,
            `"${String(r.brandName).replace(/"/g, '""')}"`,
            `"${String(r.productName).replace(/"/g, '""')}"`,
            r.qty,
            r.netValue,
            r.status,
        ]);
        const csvContent =
            "data:text/csv;charset=utf-8," +
            [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `glow_dashboard_${todayISO}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4" data-component="dashboard-joins-and-utils">
            <div className="lg:col-span-2 rounded-2xl border border-[#e2c6bc] bg-white p-5 shadow-xs space-y-3" data-panel="joined-data">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h3 className="text-sm font-bold text-[#222222] flex items-center gap-2">
                            <GitMerge className="w-4 h-4 text-[#a86d43]" />
                            Cruce visual: Pedidos ↔ Clientes ↔ Productos ↔ Marcas
                        </h3>
                        <p className="text-[11px] text-[#733a22]/80">
                            Vista unificada (JOIN) de los últimos movimientos según tus filtros activos.
                        </p>
                    </div>

                    <button
                        data-role="export-joined-data"
                        type="button"
                        onClick={handleExportCSV}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#e2c6bc] text-xs font-semibold text-[#733a22] hover:bg-[#e2c6bc]/25 cursor-pointer"
                    >
                        <Download className="w-3.5 h-3.5" />
                        Exportar CSV
                    </button>
                </div>

                <div className="overflow-x-auto max-h-72 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs" data-table="joined-orders">
                        <thead>
                            <tr className="border-b border-[#e2c6bc] text-[#733a22] uppercase">
                                <th className="py-2 pr-2">Fecha</th>
                                <th className="py-2 px-2">Pedido</th>
                                <th className="py-2 px-2">Cliente</th>
                                <th className="py-2 px-2">Marca</th>
                                <th className="py-2 px-2">Producto</th>
                                <th className="py-2 px-2 text-right">Cant.</th>
                                <th className="py-2 pl-2 text-right">Valor</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#e2c6bc]/40">
                            {joinedRows.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="py-6 text-center text-[#733a22]/75">
                                        Sin filas cruzadas en este filtro.
                                    </td>
                                </tr>
                            ) : (
                                joinedRows.map((row) => (
                                    <tr key={row.id}>
                                        <td className="py-2 pr-2 text-[#733a22]">{row.date}</td>
                                        <td className="py-2 px-2 font-medium">
                                            {row.orderId ? (
                                                <button
                                                    type="button"
                                                    onClick={() => onOpenOrder?.(row.orderId)}
                                                    aria-label={`Ver detalle del pedido ${row.orderNumber}`}
                                                    className="text-[#733a22] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a86d43] cursor-pointer"
                                                >
                                                    #{row.orderNumber}
                                                </button>
                                            ) : (
                                                `#${row.orderNumber}`
                                            )}
                                        </td>
                                        <td className="py-2 px-2 font-medium text-[#222222]">
                                            {row.customerId ? (
                                                <button
                                                    type="button"
                                                    onClick={() => onOpenCustomer?.(row.customerId)}
                                                    aria-label={`Ver detalle de ${row.customerName}`}
                                                    className="text-left hover:text-[#733a22] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a86d43] cursor-pointer"
                                                >
                                                    {row.customerName}
                                                </button>
                                            ) : (
                                                row.customerName
                                            )}
                                        </td>
                                        <td className="py-2 px-2">
                                            <span className="rounded-full bg-[#e2c6bc]/40 px-2 py-0.5 text-[10px] font-semibold text-[#733a22]">
                                                {row.brandName}
                                            </span>
                                        </td>
                                        <td className="py-2 px-2 text-[#222222]">
                                            {row.productId ? (
                                                <button
                                                    type="button"
                                                    onClick={() => onOpenProduct?.(row.productId)}
                                                    aria-label={`Ver detalle de ${row.productName}`}
                                                    className="text-left hover:text-[#733a22] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a86d43] cursor-pointer"
                                                >
                                                    {row.productName}
                                                </button>
                                            ) : (
                                                row.productName
                                            )}
                                        </td>
                                        <td className="py-2 px-2 text-right">{row.qty}</td>
                                        <td className="py-2 pl-2 text-right font-bold text-[#222222]">
                                            {formatCOP(row.netValue)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className="rounded-2xl border border-[#e2c6bc] bg-white p-5 shadow-xs space-y-3">
                <h3 className="text-sm font-bold text-[#222222] flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-[#a86d43]" />
                    Calculadora Rápida de Margen
                </h3>
                <p className="text-xs text-[#733a22]/80">
                    Simula costo y precio de venta para revisar ganancia neta e incremento.
                </p>

                <div className="space-y-2.5 text-xs">
                    <div>
                        <label className="block font-semibold text-[#733a22] mb-1">
                            Costo unitario (COP)
                        </label>
                        <input
                            type="number"
                            min="0"
                            value={calcCost}
                            onChange={(e) => setCalcCost(e.target.value)}
                            placeholder="Ej: 18000"
                            className="w-full border border-[#e2c6bc] rounded-xl px-3 py-2 text-[#222222]"
                        />
                    </div>

                    <div>
                        <label className="block font-semibold text-[#733a22] mb-1">
                            Precio de venta PVP (COP)
                        </label>
                        <input
                            type="number"
                            min="0"
                            value={calcPrice}
                            onChange={(e) => setCalcPrice(e.target.value)}
                            placeholder="Ej: 32000"
                            className="w-full border border-[#e2c6bc] rounded-xl px-3 py-2 text-[#222222]"
                        />
                    </div>

                    <div className="rounded-xl bg-[#f8f6f5] border border-[#e2c6bc]/70 p-3 space-y-1">
                        <div className="flex justify-between">
                            <span className="text-[#733a22]">Ganancia por unidad:</span>
                            <span className="font-bold text-[#222222]">
                                {formatCOP(calcPreview.profit)}
                            </span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-[#733a22]">Incremento sobre costo:</span>
                            <span className="font-bold text-[#733a22]">
                                {calcPreview.markupPct.toFixed(1)}%
                            </span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-[#733a22]">Margen sobre venta:</span>
                            <span className="font-bold text-[#a86d43]">
                                {calcPreview.marginPct.toFixed(1)}%
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
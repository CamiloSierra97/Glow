import { AlertTriangle } from "lucide-react";
import { formatCOP } from "./dashboardHelpers";

export default function DashboardAlertsSection({ alerts, onNavigateTab }) {
    return (
        <div className="rounded-2xl border border-[#e2c6bc] bg-white p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-[#222222] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#a86d43]" />
                Alertas de operación
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <button
                    type="button"
                    onClick={() => onNavigateTab?.("inventory")}
                    className="text-left rounded-xl border border-rose-200 bg-rose-50/60 p-3 hover:bg-rose-50 transition cursor-pointer"
                >
                    <p className="font-bold text-rose-900">
                        {alerts.outOfStockCount} productos agotados
                    </p>
                    <p className="text-rose-800/80 mt-0.5">
                        Stock en 0 unidades • Ir a Inventario
                    </p>
                </button>

                <button
                    type="button"
                    onClick={() => onNavigateTab?.("inventory")}
                    className="text-left rounded-xl border border-amber-200 bg-amber-50/70 p-3 hover:bg-amber-50 transition cursor-pointer"
                >
                    <p className="font-bold text-amber-900">
                        {alerts.lowStockCount} productos con stock bajo (1–3 u.)
                    </p>
                    <p className="text-amber-800/80 mt-0.5">Revisar reposición pronta</p>
                </button>

                <button
                    type="button"
                    onClick={() => onNavigateTab?.("orders")}
                    className="text-left rounded-xl border border-[#e2c6bc] bg-[#e2c6bc]/20 p-3 hover:bg-[#e2c6bc]/35 transition cursor-pointer"
                >
                    <p className="font-bold text-[#733a22]">
                        {alerts.pendingPayoutCount} pedidos por cobrar
                    </p>
                    <p className="text-[#733a22]/80 mt-0.5">
                        {formatCOP(alerts.pendingPayoutAmount)} en tránsito
                    </p>
                </button>

                <button
                    type="button"
                    onClick={() => onNavigateTab?.("inventory")}
                    className="text-left rounded-xl border border-[#e2c6bc] bg-[#f8f6f5] p-3 hover:bg-[#e2c6bc]/20 transition cursor-pointer"
                >
                    <p className="font-bold text-[#222222]">
                        {alerts.missingPricingWithStockCount} productos con stock sin costo o precio
                    </p>
                    <p className="text-[#733a22]/80 mt-0.5">
                        ({alerts.zeroStockNoPriceCount} productos agotados sin precio/inversión $0)
                    </p>
                </button>
            </div>
        </div>
    );
}
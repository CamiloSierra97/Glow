import { AlertTriangle, DatabaseZap } from "lucide-react";
import { formatCOP } from "./dashboardHelpers";

export default function DashboardAlertsSection({
    alerts,
    onNavigateTab,
    onSelectConsistencyAlert,
}) {
    const c = alerts?.consistencyAlerts ?? {
        missingUnitPriceCount: 0,
        missingUnitCostCount: 0,
        duplicateNameCount: 0,
        badMarginCount: 0,
    };

    const handleConsistencyClick = (filterKey) => {
        if (typeof onSelectConsistencyAlert === "function") {
            onSelectConsistencyAlert(filterKey);
            return;
        }
        onNavigateTab?.("inventory");
    };

    return (
        <div className="rounded-2xl border border-[#e2c6bc] bg-white p-5 shadow-xs space-y-4" data-component="dashboard-alerts">
            <h2 className="text-sm font-bold text-[#222222] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#a86d43]" />
                Alertas de operación
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <button
                data-alert="out-of-stock"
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
                data-alert="low-stock"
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
                data-alert="pending-payouts"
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
                data-alert="missing-pricing"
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

            {/* Consistencia de datos */}
            <div className="border-t border-[#e2c6bc]/70 pt-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#733a22] flex items-center gap-1.5">
                        <DatabaseZap className="w-3.5 h-3.5 text-[#a86d43]" />
                        Consistencia de datos
                    </span>
                    <span className="text-[11px] text-[#733a22]/75">
                        Clic para filtrar y corregir en Inventario
                    </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <button
                        type="button"
                        onClick={() => handleConsistencyClick("missing_price")}
                        className="text-left rounded-xl border border-rose-200/90 bg-rose-50/40 p-3 hover:bg-rose-50/80 transition cursor-pointer"
                    >
                        <p className="font-bold text-rose-900">
                            {c.missingUnitPriceCount} sin precio de venta
                        </p>
                        <p className="text-rose-800/80 mt-0.5">
                            unit_price en $0 o vacío
                        </p>
                    </button>

                    <button
                        type="button"
                        onClick={() => handleConsistencyClick("missing_cost")}
                        className="text-left rounded-xl border border-amber-200/90 bg-amber-50/40 p-3 hover:bg-amber-50/80 transition cursor-pointer"
                    >
                        <p className="font-bold text-amber-900">
                            {c.missingUnitCostCount} sin costo unitario
                        </p>
                        <p className="text-amber-800/80 mt-0.5">
                            unit_cost en $0 o vacío
                        </p>
                    </button>

                    <button
                        type="button"
                        onClick={() => handleConsistencyClick("duplicate_name")}
                        className="text-left rounded-xl border border-[#e2c6bc] bg-[#f8f6f5] p-3 hover:bg-[#e2c6bc]/25 transition cursor-pointer"
                    >
                        <p className="font-bold text-[#222222]">
                            {c.duplicateNameCount} con nombre repetido
                        </p>
                        <p className="text-[#733a22]/80 mt-0.5">
                            Revisar variantes o referencias
                        </p>
                    </button>

                    <button
                        type="button"
                        onClick={() => handleConsistencyClick("bad_margin")}
                        className="text-left rounded-xl border border-orange-200/90 bg-orange-50/40 p-3 hover:bg-orange-50/80 transition cursor-pointer"
                    >
                        <p className="font-bold text-orange-950">
                            {c.badMarginCount} con costo ≥ precio
                        </p>
                        <p className="text-orange-900/80 mt-0.5">
                            Margen unitario nulo o negativo
                        </p>
                    </button>
                </div>
            </div>
        </div>
    );
}
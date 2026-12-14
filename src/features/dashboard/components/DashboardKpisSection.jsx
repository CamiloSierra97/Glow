import {
    DollarSign,
    Percent,
    Receipt,
    RotateCcw,
    ShoppingBag,
    TrendingUp,
    Users,
} from "lucide-react";
import { formatCOP, formatNumber } from "./dashboardHelpers";

export function KpiCard({
    title,
    value,
    subtitle,
    icon: Icon,
    valueTone = "default",
}) {
    const toneClass =
        valueTone === "positive"
            ? "text-emerald-700"
            : valueTone === "negative"
                ? "text-rose-700"
                : "text-[#222222]";

    return (
        <div className="rounded-2xl border border-[#e2c6bc] bg-white p-5 shadow-xs" data-component="dashboard-kpi">
            <div className="flex items-center justify-between text-[#733a22]">
                <span className="text-xs font-semibold uppercase tracking-wide">{title}</span>
                <div className="p-2 rounded-lg bg-[#e2c6bc]/35 text-[#a86d43]">
                    <Icon className="w-4 h-4" />
                </div>
            </div>
            <p className={`text-2xl font-bold mt-3 ${toneClass}`}>{value}</p>
            <p className="text-xs text-[#733a22]/80 mt-1 truncate">{subtitle}</p>
        </div>
    );
}

export function DashboardMainKpis({ metrics }) {
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" data-component="dashboard-main-kpis">
            <KpiCard
                title="Ventas Netas"
                value={formatCOP(metrics.netSales)}
                subtitle={`Brutas: ${formatCOP(metrics.grossSales)}`}
                icon={DollarSign}
            />
            <KpiCard
                title="Pedidos"
                value={formatNumber(metrics.totalOrders)}
                subtitle={
                    metrics.statusBreakdown
                        .map(([st, cnt]) => `${st}: ${cnt}`)
                        .join(" • ") || "Sin pedidos"
                }
                icon={ShoppingBag}
            />
            <KpiCard
                title="Ticket Promedio"
                value={formatCOP(metrics.avgTicket)}
                subtitle={`${formatNumber(metrics.unitsSold)} productos vendidos`}
                icon={TrendingUp}
            />
            <KpiCard
                title="Devoluciones / Cancel."
                value={formatCOP(metrics.returnedOrCancelledAmount)}
                subtitle={`${formatNumber(metrics.returnedOrCancelledCount)} pedidos cancelados/devueltos`}
                valueTone={metrics.returnedOrCancelledAmount > 0 ? "negative" : "default"}
                icon={RotateCcw}
            />
        </div>
    );
}

export function DashboardDiscountsAndProfitKpis({ metrics }) {
    const grossTone =
        metrics.grossProfitEst > 0
            ? "positive"
            : metrics.grossProfitEst < 0
                ? "negative"
                : "default";

    const operatingTone =
        metrics.operatingProfitEst > 0
            ? "positive"
            : metrics.operatingProfitEst < 0
                ? "negative"
                : "default";

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" data-component="dashboard-profit-kpis">
            <KpiCard
                title="Descuentos Otorgados"
                value={formatCOP(metrics.totalDiscounts)}
                subtitle={`${metrics.discountedOrdersCount} pedidos con dto (${metrics.discountRatePct.toFixed(1)}% bruto)`}
                icon={Percent}
            />
            <KpiCard
                title="Gastos del Periodo"
                value={formatCOP(metrics.totalExpenses)}
                subtitle={
                    metrics.totalInventoryPurchases > 0
                        ? `Entradas caja: ${formatCOP(metrics.totalInflows)} • Inv.: ${formatCOP(metrics.totalInventoryPurchases)}`
                        : `Entradas caja: ${formatCOP(metrics.totalInflows)}`
                }
                valueTone={metrics.totalExpenses > 0 ? "negative" : "default"}
                icon={Receipt}
            />
            <KpiCard
                title="Margen Bruto Est."
                value={formatCOP(metrics.grossProfitEst)}
                subtitle={
                    metrics.missingCostUnitsCount > 0
                        ? `${formatNumber(metrics.missingCostUnitsCount)} und sin costo`
                        : "Venta neta menos costo unitario"
                }
                valueTone={grossTone}
                icon={TrendingUp}
            />
            <KpiCard
                title="Utilidad Operativa Est."
                value={formatCOP(metrics.operatingProfitEst)}
                subtitle={`${metrics.recurringCustomersCount} clientes recurrentes • Op. gastos: ${formatCOP(metrics.totalOperatingExpenses)}`}
                valueTone={operatingTone}
                icon={Users}
            />
        </div>
    );
}
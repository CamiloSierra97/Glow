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

export function KpiCard({ title, value, subtitle, icon: Icon }) {
    return (
        <div className="rounded-2xl border border-[#e2c6bc] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-[#733a22]">
                <span className="text-xs font-semibold uppercase tracking-wide">{title}</span>
                <div className="p-2 rounded-lg bg-[#e2c6bc]/35 text-[#a86d43]">
                    <Icon className="w-4 h-4" />
                </div>
            </div>
            <p className="text-2xl font-bold text-[#222222] mt-3">{value}</p>
            <p className="text-xs text-[#733a22]/80 mt-1 truncate">{subtitle}</p>
        </div>
    );
}

export function DashboardMainKpis({ metrics }) {
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
                icon={RotateCcw}
            />
        </div>
    );
}

export function DashboardDiscountsAndProfitKpis({ metrics }) {
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
                title="Descuentos Otorgados"
                value={formatCOP(metrics.totalDiscounts)}
                subtitle={`${metrics.discountedOrdersCount} pedidos con dto (${metrics.discountRatePct.toFixed(1)}% bruto)`}
                icon={Percent}
            />
            <KpiCard
                title="Gastos del Periodo"
                value={formatCOP(metrics.totalExpenses)}
                subtitle={`Entradas caja: ${formatCOP(metrics.totalInflows)}`}
                icon={Receipt}
            />
            <KpiCard
                title="Margen Bruto Est."
                value={formatCOP(metrics.grossProfitEst)}
                subtitle="Venta neta menos costo unitario"
                icon={TrendingUp}
            />
            <KpiCard
                title="Utilidad Operativa Est."
                value={formatCOP(metrics.operatingProfitEst)}
                subtitle={`${metrics.recurringCustomersCount} clientes recurrentes (2+ pedidos)`}
                icon={Users}
            />
        </div>
    );
}
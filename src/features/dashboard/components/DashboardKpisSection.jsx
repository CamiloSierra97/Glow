import {
  Boxes,
  DollarSign,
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
    <div
      className="rounded-2xl border border-[#e2c6bc] bg-white p-5 shadow-xs"
      data-component="dashboard-kpi"
    >
      <div className="flex items-center justify-between text-[#733a22]">
        <span className="text-xs font-semibold uppercase tracking-wide">
          {title}
        </span>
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
  const discountNote =
    metrics.totalDiscounts > 0
      ? ` • Dtos: -${formatCOP(metrics.totalDiscounts)}`
      : "";

  return (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      data-component="dashboard-main-kpis"
    >
      <KpiCard
        title="Ventas Netas"
        value={formatCOP(metrics.netSales)}
        subtitle={`Brutas: ${formatCOP(metrics.grossSales)}${discountNote}`}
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
        valueTone={
          metrics.returnedOrCancelledAmount > 0 ? "negative" : "default"
        }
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

  const expensesSubtitleParts = [
    `Entradas caja: ${formatCOP(metrics.totalInflows)}`,
  ];
  if (metrics.totalInventoryPurchases > 0) {
    expensesSubtitleParts.push(
      `Compras hist.: ${formatCOP(metrics.totalInventoryPurchases)}`,
    );
  }
  if (metrics.totalExpenses !== metrics.totalOperatingExpenses) {
    expensesSubtitleParts.push(
      `Salida total: ${formatCOP(metrics.totalExpenses)}`,
    );
  }

  const missingCostNote =
    metrics.alerts?.consistencyAlerts?.missingUnitCostCount > 0
      ? ` • ${formatNumber(metrics.alerts.consistencyAlerts.missingUnitCostCount)} SKUs sin costo`
      : "";

  return (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      data-component="dashboard-profit-kpis"
    >
      <KpiCard
        title="Capital en Stock"
        value={formatCOP(metrics.stockValueCost)}
        subtitle={`${formatNumber(metrics.stockUnitsTotal)} und • Retail: ${formatCOP(metrics.stockValueRetail)}${missingCostNote}`}
        icon={Boxes}
      />
      <KpiCard
        title="Gastos Operativos"
        value={formatCOP(metrics.totalOperatingExpenses)}
        subtitle={expensesSubtitleParts.join(" • ")}
        valueTone={metrics.totalOperatingExpenses > 0 ? "negative" : "default"}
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
        subtitle={`${metrics.recurringCustomersCount} clientes recurrentes • Dtos: ${formatCOP(metrics.totalDiscounts)}`}
        valueTone={operatingTone}
        icon={Users}
      />
    </div>
  );
}

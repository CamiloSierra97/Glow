import {
    ResponsiveContainer,
    BarChart,
    Bar,
    LineChart,
    Line,
    AreaChart,
    Area,
    XAxis,
    YAxis,
    Tooltip,
    CartesianGrid,
    Legend,
} from "recharts";
import {
    AreaChart as AreaChartIcon,
    BarChart3,
    LineChart as LineChartIcon,
} from "lucide-react";
import { formatCOP } from "./dashboardHelpers";

function ChartTypeSwitcher({ value, onChange }) {
    const options = [
        { id: "bar", label: "Barras", icon: BarChart3 },
        { id: "line", label: "Línea", icon: LineChartIcon },
        { id: "area", label: "Área", icon: AreaChartIcon },
    ];

    return (
        <div className="inline-flex rounded-xl border border-[#e2c6bc] p-0.5 bg-[#f8f6f5]" data-control="chart-type">
            {options.map((opt) => {
                const Icon = opt.icon;
                const active = value === opt.id;
                return (
                    <button
                        key={opt.id}
                        data-chart-type={opt.id}
                        type="button"
                        onClick={() => onChange(opt.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${active
                            ? "bg-[#733a22] text-white shadow-2xs"
                            : "text-[#733a22] hover:bg-[#e2c6bc]/30"
                            }`}
                    >
                        <Icon className="w-3 h-3" />
                        {opt.label}
                    </button>
                );
            })}
        </div>
    );
}

export default function DashboardChartsSection({
    chartData,
    topBrands,
    chartTypes,
    setChartTypes,
}) {
    const renderTimelineChart = () => {
        const type = chartTypes.timeline;
        const commonProps = { data: chartData };
        const incomeColor = "#4d9a6a";
        const expenseColor = "#d9776c";

        if (type === "line") {
            return (
                <LineChart {...commonProps}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2c6bc" opacity={0.5} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#733a22" }} />
                    <YAxis
                        tick={{ fontSize: 11, fill: "#733a22" }}
                        tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                    />
                    <Tooltip formatter={(val) => formatCOP(val)} />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Line
                        type="monotone"
                        dataKey="ventasNetas"
                        name="Ventas Netas"
                        stroke={incomeColor}
                        strokeWidth={2.5}
                        dot={{ r: 4, fill: incomeColor }}
                    />
                    <Line
                        type="monotone"
                        dataKey="gastos"
                        name="Gastos"
                        stroke={expenseColor}
                        strokeWidth={2.5}
                        dot={{ r: 4, fill: expenseColor }}
                    />
                </LineChart>
            );
        }

        if (type === "area") {
            return (
                <AreaChart {...commonProps}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2c6bc" opacity={0.5} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#733a22" }} />
                    <YAxis
                        tick={{ fontSize: 11, fill: "#733a22" }}
                        tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                    />
                    <Tooltip formatter={(val) => formatCOP(val)} />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Area
                        type="monotone"
                        dataKey="ventasNetas"
                        name="Ventas Netas"
                        stroke={incomeColor}
                        fill={incomeColor}
                        fillOpacity={0.22}
                    />
                    <Area
                        type="monotone"
                        dataKey="gastos"
                        name="Gastos"
                        stroke={expenseColor}
                        fill={expenseColor}
                        fillOpacity={0.22}
                    />
                </AreaChart>
            );
        }

        return (
            <BarChart {...commonProps}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2c6bc" opacity={0.5} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#733a22" }} />
                <YAxis
                    tick={{ fontSize: 11, fill: "#733a22" }}
                    tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                />
                <Tooltip formatter={(val) => formatCOP(val)} />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="ventasNetas" name="Ventas Netas" fill={incomeColor} radius={[6, 6, 0, 0]} />
                <Bar dataKey="gastos" name="Gastos" fill={expenseColor} radius={[6, 6, 0, 0]} />
            </BarChart>
        );
    };

    const renderBrandChart = () => {
        const type = chartTypes.brands;
        const data = topBrands.slice(0, 8);

        if (type === "line") {
            return (
                <LineChart data={data}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2c6bc" opacity={0.5} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#733a22" }} />
                    <YAxis
                        tick={{ fontSize: 11, fill: "#733a22" }}
                        tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                    />
                    <Tooltip formatter={(val) => formatCOP(val)} />
                    <Line
                        type="monotone"
                        dataKey="netSales"
                        name="Venta Neta"
                        stroke="#a86d43"
                        strokeWidth={2.5}
                        dot={{ r: 4 }}
                    />
                </LineChart>
            );
        }

        if (type === "area") {
            return (
                <AreaChart data={data}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2c6bc" opacity={0.5} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#733a22" }} />
                    <YAxis
                        tick={{ fontSize: 11, fill: "#733a22" }}
                        tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                    />
                    <Tooltip formatter={(val) => formatCOP(val)} />
                    <Area
                        type="monotone"
                        dataKey="netSales"
                        name="Venta Neta"
                        stroke="#a86d43"
                        fill="#a86d43"
                        fillOpacity={0.25}
                    />
                </AreaChart>
            );
        }

        return (
            <BarChart data={data} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2c6bc" opacity={0.5} />
                <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: "#733a22" }}
                    tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                />
                <YAxis
                    type="category"
                    dataKey="name"
                    width={110}
                    tick={{ fontSize: 11, fill: "#222222" }}
                />
                <Tooltip formatter={(val) => formatCOP(val)} />
                <Bar dataKey="netSales" name="Venta Neta" fill="#a86d43" radius={[0, 6, 6, 0]} />
            </BarChart>
        );
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4" data-component="dashboard-charts">
            <div className="rounded-2xl border border-[#e2c6bc] bg-white p-5 shadow-xs" data-chart="timeline">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <h3 className="text-sm font-bold text-[#222222]">
                        Ventas Netas vs. Gastos
                    </h3>
                    <ChartTypeSwitcher
                        value={chartTypes.timeline}
                        onChange={(type) =>
                            setChartTypes((prev) => ({ ...prev, timeline: type }))
                        }
                    />
                </div>
                <div className="h-72 w-full" data-role="timeline-chart-canvas">
                    <ResponsiveContainer width="100%" height="100%">
                        {renderTimelineChart()}
                    </ResponsiveContainer>
                </div>
            </div>

            <div className="rounded-2xl border border-[#e2c6bc] bg-white p-5 shadow-xs" data-chart="brands">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <h3 className="text-sm font-bold text-[#222222]">
                        Venta Neta por Marca / Línea
                    </h3>
                    <ChartTypeSwitcher
                        value={chartTypes.brands}
                        onChange={(type) =>
                            setChartTypes((prev) => ({ ...prev, brands: type }))
                        }
                    />
                </div>
                <div className="h-72 w-full" data-role="brand-chart-canvas">
                    <ResponsiveContainer width="100%" height="100%">
                        {renderBrandChart()}
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    );
}
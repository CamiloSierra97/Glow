export const STORAGE_LAYOUT_KEY = "glow_dashboard_layout_v2";
export const STORAGE_CHARTS_KEY = "glow_dashboard_charts_v2";
export const STORAGE_VISIBILITY_KEY = "glow_dashboard_visibility_v2";

export const DEFAULT_SECTION_ORDER = [
    "kpis",
    "discounts",
    "alerts",
    "charts",
    "rankings",
    "joins",
];

export const SECTION_LABELS = {
    kpis: "KPIs principales (Ventas, Pedidos, Ticket, Devoluciones)",
    discounts: "Descuentos, Gastos y Utilidad",
    alerts: "Alertas de operación",
    charts: "Gráficas comparativas",
    rankings: "Top 10 Artículos y Principales Clientes",
    joins: "Cruce visual de tablas (Joins) y Utilidades",
};

export const formatCOP = (value) =>
    new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0,
    }).format(Number.isFinite(Number(value)) ? Number(value) : 0);

export const formatNumber = (value) =>
    new Intl.NumberFormat("es-CO", {
        maximumFractionDigits: 0,
    }).format(Number.isFinite(Number(value)) ? Number(value) : 0);

export function parseDiscountAmount(order) {
    const raw =
        order?.discount_amount ??
        order?.discount ??
        order?.total_discount ??
        0;
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : 0;
}

export function getDateOnly(rawDate) {
    return String(rawDate || "").slice(0, 10);
}

export function getISOWeekString(dateStr) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return "";
    const [y, m, d] = dateStr.split("-").map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    const dayNum = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil(((date - yearStart) / 86400000 + 1) / 7);
    return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function matchesDateFilter(dateStr, filterConfig) {
    const clean = getDateOnly(dateStr);
    const {
        periodType,
        dayValue,
        weekValue,
        monthValue,
        yearValue,
        rangeFrom,
        rangeTo,
    } = filterConfig;

    if (periodType === "ALL") return true;
    if (!clean) return false;

    if (periodType === "DAY") {
        return !dayValue || clean === dayValue;
    }
    if (periodType === "WEEK") {
        return !weekValue || getISOWeekString(clean) === weekValue;
    }
    if (periodType === "MONTH") {
        return !monthValue || clean.startsWith(monthValue);
    }
    if (periodType === "YEAR") {
        return !yearValue || clean.startsWith(yearValue);
    }
    if (periodType === "RANGE") {
        if (rangeFrom && clean < rangeFrom) return false;
        if (rangeTo && clean > rangeTo) return false;
        return true;
    }
    return true;
}

export function readStoredJSON(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch {
        return fallback;
    }
}
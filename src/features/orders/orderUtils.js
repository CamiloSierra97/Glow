export const EMPTY_LABEL = "No proporciona";

export const formatCOP = (value) =>
    new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0,
    }).format(Number.isFinite(Number(value)) ? Number(value) : 0);

export const ORDER_STATUSES = [
    { value: "Pendiente", label: "Pendiente" },
    { value: "Pagado", label: "Pagado" },
    { value: "Enviado", label: "Enviado" },
    { value: "Entregado", label: "Entregado" },
    { value: "Cancelado", label: "Cancelado" },
    { value: "Devolución", label: "Devolución" },
];

export const CHANNELS = ["WhatsApp", "Instagram", "Facebook", "TikTok", "Página Web"];

export const PAYMENT_METHODS = [
    "Transferencia",
    "Nequi",
    "Bancolombia",
    "Daviplata",
    "Sistecredito",
    "Contraentrega",
    "TarjetaCredito",
    "PSE",
    "Efecty",
    "PayPal",
];

export function formatProductLabel(product) {
    if (!product) return "";
    const base = product.name || "Producto";
    const variant = product.variant_name ? ` - ${product.variant_name}` : "";
    return `${base}${variant}`;
}

export function compactText(value, maxLength = 48) {
    const text = String(value || "").trim();
    return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

export function getOrderIdFromHash() {
    if (typeof window === "undefined") return null;
    const match = window.location.hash.match(/^#orders\/([^/]+)$/);
    return match ? decodeURIComponent(match[1]) : null;
}

export const SELECT_CLASS =
    "h-10 w-full cursor-pointer rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/65 px-3 text-xs font-medium text-[#222222] outline-none transition focus:border-[#a86d43] focus:bg-[#ffffff]";

export const DATE_INPUT_CLASS =
    "h-10 rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/65 px-2.5 text-xs text-[#222222] outline-none transition focus:border-[#a86d43] focus:bg-[#ffffff]";

import { useEffect, useState } from "react";
import { isMissingValue } from "./customerHelpers";

const formatCOP = (value) =>
    new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0,
    }).format(Number(value) || 0);

function formatOrderDate(value) {
    if (!value) return "Fecha no disponible";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Fecha no disponible";
    return new Intl.DateTimeFormat("es-CO", {
        dateStyle: "medium",
    }).format(date);
}

function getOrderStatusStyle(status) {
    switch (String(status || "").trim().toLowerCase()) {
        case "pagado":
            return "bg-emerald-50 text-emerald-700";
        case "entregado":
            return "bg-blue-50 text-blue-700";
        case "enviado":
            return "bg-amber-50 text-amber-700";
        case "cancelado":
            return "bg-red-50 text-red-700";
        case "devolución":
        case "devolucion":
            return "bg-orange-50 text-orange-700";
        default:
            return "bg-[#e2c6bc]/35 text-[#733a22]";
    }
}

function CustomerDetail({ label, value }) {
    return (
        <p className="text-sm text-[#733a22]">
            <span className="font-medium text-[#222222]">{label}: </span>
            {isMissingValue(value) ? (
                <span className="italic text-[#733a22]/60">No proporciona</span>
            ) : (
                <span>{value}</span>
            )}
        </p>
    );
}

function normalizeNotes(value) {
    return isMissingValue(value) ? "" : String(value).trim();
}

export default function CustomerDetailDrawer({
    isOpen,
    customer,
    fetchCustomerOrders,
    onSaveNotes,
    onCreateOrderForCustomer,
    onClose,
}) {
    const [notesState, setNotesState] = useState(() => ({
        customerId: customer?.id,
        value: normalizeNotes(customer?.notes),
    }));
    const [savingNotes, setSavingNotes] = useState(false);
    const [feedbackState, setFeedbackState] = useState({
        customerId: customer?.id,
        type: "",
        message: "",
    });
    const [ordersState, setOrdersState] = useState(() => ({
        customerId: customer?.id,
        orders: [],
        loading: Boolean(isOpen && customer?.id && fetchCustomerOrders),
        error: "",
    }));

    useEffect(() => {
        if (!isOpen || !customer?.id || !fetchCustomerOrders) return;

        let cancelled = false;

        fetchCustomerOrders(customer.id)
            .then((data) => {
                if (cancelled) return;
                setOrdersState({
                    customerId: customer.id,
                    orders: Array.isArray(data) ? data : [],
                    loading: false,
                    error: "",
                });
            })
            .catch((err) => {
                if (cancelled) return;
                setOrdersState({
                    customerId: customer.id,
                    orders: [],
                    loading: false,
                    error: err?.message || "No se pudieron cargar los pedidos.",
                });
            });

        return () => {
            cancelled = true;
        };
    }, [isOpen, customer?.id, fetchCustomerOrders]);

    useEffect(() => {
        if (!isOpen) return undefined;
        const handleKeyDown = (event) => {
            if (event.key === "Escape") onClose?.();
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen || !customer) return null;

    const notesDraft =
        notesState.customerId === customer.id
            ? notesState.value
            : normalizeNotes(customer.notes);
    const notesFeedback =
        feedbackState.customerId === customer.id
            ? feedbackState
            : { type: "", message: "" };
    const currentOrders =
        ordersState.customerId === customer.id
            ? ordersState
            : {
                  orders: [],
                  loading: Boolean(fetchCustomerOrders),
                  error: "",
              };

    async function handleSaveNotes(event) {
        event.preventDefault();
        if (savingNotes || !hasPendingNotes || !onSaveNotes) return;

        setSavingNotes(true);
        setFeedbackState({ customerId: customer.id, type: "", message: "" });
        try {
            await onSaveNotes(customer.id, notesDraft);
            setFeedbackState({
                customerId: customer.id,
                type: "success",
                message: "Notas guardadas correctamente.",
            });
        } catch (err) {
            setFeedbackState({
                customerId: customer.id,
                type: "error",
                message: err?.message || "No se pudieron guardar las notas. Intenta de nuevo.",
            });
        } finally {
            setSavingNotes(false);
        }
    }

    const hasPendingNotes =
        normalizeNotes(notesDraft) !== normalizeNotes(customer.notes);
    const orderTotal = currentOrders.orders.reduce(
        (total, order) => total + (Number(order.total_amount) || 0),
        0
    );

    return (
        <div
            className="fixed inset-0 z-50"
            data-component="customer-detail-drawer"
        >
            <button
                type="button"
                aria-label="Cerrar detalle del cliente"
                onClick={onClose}
                className="absolute inset-0 h-full w-full cursor-default bg-black/35 backdrop-blur-[1px]"
            />
            <aside
                role="dialog"
                aria-modal="true"
                aria-labelledby="customer-detail-title"
                className="absolute inset-y-0 right-0 z-10 w-full max-w-md overflow-y-auto border-l border-[#e2c6bc] bg-white p-5 text-[#222222] shadow-2xl sm:p-6"
            >
                <div className="flex items-start justify-between gap-3 border-b border-[#e2c6bc] pb-4">
                    <div className="min-w-0">
                        <h2
                            id="customer-detail-title"
                            className="text-lg font-semibold text-[#222222]"
                        >
                            {isMissingValue(customer.full_name)
                                ? "Cliente sin nombre"
                                : customer.full_name}
                        </h2>
                        <div className="mt-2 space-y-1">
                            <CustomerDetail label="Cédula" value={customer.document_id} />
                            <CustomerDetail label="Teléfono" value={customer.phone} />
                            <CustomerDetail label="Ciudad" value={customer.city} />
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="shrink-0 rounded-lg border border-[#e2c6bc] px-3 py-1.5 text-sm font-medium text-[#733a22] transition hover:bg-[#e2c6bc]/25"
                    >
                        Cerrar
                    </button>
                </div>

                {typeof onCreateOrderForCustomer === "function" && (
                    <button
                        type="button"
                        onClick={() => onCreateOrderForCustomer(customer)}
                        className="mt-4 w-full rounded-xl bg-[#733a22] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#a86d43]"
                    >
                        + Nuevo pedido
                    </button>
                )}

                <form
                    onSubmit={handleSaveNotes}
                    className="mt-5 space-y-2"
                    data-role="customer-notes-form"
                >
                    <label
                        htmlFor="customer-notes"
                        className="block text-sm font-semibold text-[#222222]"
                    >
                        Notas internas
                    </label>
                    <textarea
                        id="customer-notes"
                        rows={4}
                        value={notesDraft}
                        onChange={(event) => {
                            setNotesState({
                                customerId: customer.id,
                                value: event.target.value,
                            });
                            setFeedbackState({
                                customerId: customer.id,
                                type: "",
                                message: "",
                            });
                        }}
                        placeholder="Escribe aquí información interna útil sobre este cliente..."
                        className="w-full rounded-xl border border-[#e2c6bc] p-3 text-sm text-[#222222] placeholder:text-[#733a22]/50 focus:border-[#a86d43] focus:outline-none focus:ring-2 focus:ring-[#e2c6bc]/50"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                            role={notesFeedback.type === "error" ? "alert" : "status"}
                            aria-live="polite"
                            data-role="form-feedback"
                            className={`text-xs ${
                                notesFeedback.type === "error"
                                    ? "text-red-700"
                                    : notesFeedback.type === "success"
                                      ? "font-medium text-emerald-700"
                                      : "text-[#733a22]/75"
                            }`}
                        >
                            {notesFeedback.message}
                        </span>
                        <button
                            type="submit"
                            disabled={savingNotes || !hasPendingNotes || !onSaveNotes}
                            className="rounded-lg bg-[#733a22] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#a86d43] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                            {savingNotes ? "Guardando..." : "Guardar notas"}
                        </button>
                    </div>
                </form>

                <section className="mt-6" aria-labelledby="customer-orders-title">
                    <div className="flex items-center justify-between gap-3">
                        <h3
                            id="customer-orders-title"
                            className="text-sm font-semibold text-[#222222]"
                        >
                            Historial de pedidos
                        </h3>
                        {!currentOrders.loading && !currentOrders.error && (
                            <span className="text-right text-xs text-[#733a22]">
                                {currentOrders.orders.length}{" "}
                                {currentOrders.orders.length === 1 ? "pedido" : "pedidos"}
                                {" · "}
                                {formatCOP(orderTotal)}
                            </span>
                        )}
                    </div>
                    {currentOrders.loading ? (
                        <p className="mt-3 text-sm text-[#733a22]/75">
                            Cargando pedidos...
                        </p>
                    ) : currentOrders.error ? (
                        <p className="mt-3 text-sm text-red-700" role="alert">
                            {currentOrders.error}
                        </p>
                    ) : currentOrders.orders.length === 0 ? (
                        <p className="mt-3 text-sm text-[#733a22]/75">
                            Sin pedidos registrados.
                        </p>
                    ) : (
                        <ul
                            className="mt-2 divide-y divide-[#e2c6bc]/70"
                            data-role="customer-orders"
                        >
                            {currentOrders.orders.map((order) => {
                                const identifier =
                                    order.wc_order_number ||
                                    String(order.id || "").slice(0, 8) ||
                                    "Sin identificador";
                                const status = isMissingValue(order.status)
                                    ? "Sin estado"
                                    : String(order.status);

                                return (
                                    <li
                                        key={order.id}
                                        className="flex items-center justify-between gap-3 py-3"
                                    >
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-semibold text-[#222222]">
                                                #{identifier}
                                            </p>
                                            <p className="mt-0.5 text-xs text-[#733a22]/75">
                                                {formatOrderDate(
                                                    order.order_date || order.created_at
                                                )}
                                            </p>
                                        </div>
                                        <div className="shrink-0 text-right">
                                            <p className="text-sm font-semibold text-[#222222]">
                                                {formatCOP(order.total_amount)}
                                            </p>
                                            <span
                                                className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${getOrderStatusStyle(
                                                    status
                                                )}`}
                                            >
                                                {status}
                                            </span>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </section>
            </aside>
        </div>
    );
}

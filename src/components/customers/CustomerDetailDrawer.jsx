import { useEffect, useState } from "react";
import { isMissingValue } from "./customerHelpers";

export default function CustomerDetailDrawer({
    isOpen,
    customer,
    fetchCustomerOrders,
    onSaveNotes,
    onClose,
}) {
    const [notesDraft, setNotesDraft] = useState(() =>
        isMissingValue(customer?.notes) ? "" : String(customer.notes)
    );
    const [savingNotes, setSavingNotes] = useState(false);
    const [notesFeedback, setNotesFeedback] = useState("");

    const [orders, setOrders] = useState([]);
    const [loadingOrders, setLoadingOrders] = useState(() =>
        Boolean(isOpen && customer?.id)
    );
    const [ordersError, setOrdersError] = useState("");

    useEffect(() => {
        if (!isOpen || !customer?.id || !fetchCustomerOrders) return;

        let cancelled = false;

        fetchCustomerOrders(customer.id)
            .then((data) => {
                if (cancelled) return;
                setOrders(Array.isArray(data) ? data : []);
                setOrdersError("");
            })
            .catch((err) => {
                if (cancelled) return;
                setOrdersError(err?.message || "No se pudieron cargar los pedidos.");
            })
            .finally(() => {
                if (!cancelled) {
                    setLoadingOrders(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [isOpen, customer?.id, fetchCustomerOrders]);

    if (!isOpen || !customer) return null;

    async function handleSaveNotes(e) {
        e.preventDefault();
        setSavingNotes(true);
        setNotesFeedback("");
        try {
            await onSaveNotes?.(customer.id, notesDraft);
            setNotesFeedback("Notas guardadas.");
        } catch (err) {
            setNotesFeedback(err?.message || "Error al guardar notas.");
        } finally {
            setSavingNotes(false);
        }
    }

    return (
        <aside className="fixed inset-y-0 right-0 z-40 w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl" data-component="customer-detail-drawer">
            <div className="flex items-center justify-between border-b pb-3">
                <h2 className="text-lg font-semibold text-gray-900">
                    {customer.full_name}
                </h2>
                <button
                    type="button"
                    onClick={onClose}
                    className="rounded-md px-2 py-1 text-sm text-gray-600 hover:bg-gray-100"
                >
                    Cerrar
                </button>
            </div>

            <form onSubmit={handleSaveNotes} className="mt-4 space-y-2" data-role="customer-notes-form">
                <label className="block text-sm font-medium text-gray-700">
                    Notas internas
                </label>
                <textarea
                    rows={3}
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 p-2 text-sm"
                />
                <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500" data-role="form-feedback">{notesFeedback}</span>
                    <button
                        type="submit"
                        disabled={savingNotes}
                        className="rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                    >
                        {savingNotes ? "Guardando..." : "Guardar notas"}
                    </button>
                </div>
            </form>

            <div className="mt-6">
                <h3 className="text-sm font-semibold text-gray-900">Pedidos</h3>
                {loadingOrders ? (
                    <p className="mt-2 text-sm text-gray-500">Cargando pedidos...</p>
                ) : ordersError ? (
                    <p className="mt-2 text-sm text-red-600">{ordersError}</p>
                ) : orders.length === 0 ? (
                    <p className="mt-2 text-sm text-gray-500">Sin pedidos registrados.</p>
                ) : (
                    <ul className="mt-2 divide-y text-sm" data-role="customer-orders">
                        {orders.map((order) => (
                            <li key={order.id} className="py-2 flex justify-between">
                                <span>#{order.id}</span>
                                <span>{order.status}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </aside>
    );
}
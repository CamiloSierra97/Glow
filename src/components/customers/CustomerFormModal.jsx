import { useState } from "react";
import { isMissingValue } from "./customerHelpers";

const INITIAL_FORM = {
    full_name: "",
    phone: "",
    email: "",
    city: "",
    segment: "",
    notes: "",
};

function buildFormFromCustomer(customer) {
    if (!customer) return INITIAL_FORM;
    return {
        full_name: isMissingValue(customer.full_name) ? "" : String(customer.full_name),
        phone: isMissingValue(customer.phone) ? "" : String(customer.phone),
        email: isMissingValue(customer.email) ? "" : String(customer.email),
        city: isMissingValue(customer.city) ? "" : String(customer.city),
        segment: isMissingValue(customer.segment) ? "" : String(customer.segment),
        notes: isMissingValue(customer.notes) ? "" : String(customer.notes),
    };
}

export default function CustomerFormModal({
    isOpen,
    customer = null,
    onSave,
    onClose,
}) {
    const [form, setForm] = useState(() => buildFormFromCustomer(customer));
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    if (!isOpen) return null;

    function updateField(field, value) {
        setForm((prev) => ({ ...prev, [field]: value }));
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setError("");
        setSaving(true);
        try {
            await onSave?.(form, customer?.id ?? null);
            onClose?.();
        } catch (err) {
            setError(err?.message || "No se pudo guardar el cliente.");
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" data-component="customer-form-modal">
            <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
                <h2 className="text-lg font-semibold text-gray-900">
                    {customer ? "Editar cliente" : "Nuevo cliente"}
                </h2>

                <form onSubmit={handleSubmit} className="mt-4 space-y-3" data-role="customer-form">
                    <div>
                        <label className="block text-sm font-medium text-gray-700">
                            Nombre completo
                        </label>
                        <input
                            type="text"
                            data-field="full-name"
                            required
                            value={form.full_name}
                            onChange={(e) => updateField("full_name", e.target.value)}
                            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                            <label className="block text-sm font-medium text-gray-700">
                                Teléfono
                            </label>
                            <input
                                type="text"
                                data-field="phone"
                                value={form.phone}
                                onChange={(e) => updateField("phone", e.target.value)}
                                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700">
                                Correo
                            </label>
                            <input
                                type="email"
                                data-field="email"
                                value={form.email}
                                onChange={(e) => updateField("email", e.target.value)}
                                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                            <label className="block text-sm font-medium text-gray-700">
                                Ciudad
                            </label>
                            <input
                                type="text"
                                data-field="city"
                                value={form.city}
                                onChange={(e) => updateField("city", e.target.value)}
                                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700">
                                Segmento
                            </label>
                            <input
                                type="text"
                                data-field="segment"
                                value={form.segment}
                                onChange={(e) => updateField("segment", e.target.value)}
                                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700">
                            Notas
                        </label>
                        <textarea
                            data-field="notes"
                            rows={3}
                            value={form.notes}
                            onChange={(e) => updateField("notes", e.target.value)}
                            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        />
                    </div>

                    {error && <p className="text-sm text-red-600" data-role="form-error">{error}</p>}

                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                        >
                            {saving ? "Guardando..." : "Guardar"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
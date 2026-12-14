import { useState } from "react";
import GooglePlacesAddressInput from "../../components/GooglePlacesAddressInput";
import GoogleMapPreview from "../../components/GoogleMapPreview";
import { isMissingValue } from "./customerHelpers";

const INITIAL_FORM = {
    full_name: "",
    phone: "",
    email: "",
    city: "",
    address: "",
    notes: "",
};

function buildFormFromCustomer(customer) {
    if (!customer) return INITIAL_FORM;
    return {
        full_name: isMissingValue(customer.full_name) ? "" : String(customer.full_name),
        phone: isMissingValue(customer.phone) ? "" : String(customer.phone),
        email: isMissingValue(customer.email) ? "" : String(customer.email),
        city: isMissingValue(customer.city) ? "" : String(customer.city),
        address: isMissingValue(customer.address) ? "" : String(customer.address),
        notes: isMissingValue(customer.notes) ? "" : String(customer.notes),
    };
}

export default function CustomerFormPage({
    customer = null,
    onSave,
    onClose,
}) {
    const [form, setForm] = useState(() => buildFormFromCustomer(customer));
    const [location, setLocation] = useState(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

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
        <section
            className="mx-auto max-w-[1400px] space-y-5 text-[#222222]"
            data-component="customer-form-page"
        >
            <header className="flex flex-col gap-3 border-b border-[#e2c6bc] pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#a86d43]">
                        Clientes / {customer ? "Edición" : "Nuevo registro"}
                    </p>
                    <h1 className="mt-1 text-xl font-bold text-[#222222]">
                        {customer ? "Editar cliente" : "Nuevo cliente"}
                    </h1>
                    <p className="mt-1 text-sm text-[#733a22]/80">
                        Datos de contacto y ubicación para el historial de pedidos.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    disabled={saving}
                    className="w-fit cursor-pointer rounded-xl border border-[#e2c6bc] bg-white px-4 py-2 text-sm font-semibold text-[#733a22] transition hover:bg-[#e2c6bc]/20 disabled:opacity-50"
                >
                    ← Volver a clientes
                </button>
            </header>

            <form onSubmit={handleSubmit} data-role="customer-form">
                {error && (
                    <div
                        className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                        data-role="form-error"
                    >
                        {error}
                    </div>
                )}
                <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(380px,0.95fr)]">
                    <div className="space-y-5 rounded-2xl border border-[#e2c6bc] bg-white p-5 shadow-sm">
                        <div>
                            <h2 className="text-sm font-bold text-[#222222]">
                                Información del cliente
                            </h2>
                            <p className="mt-1 text-xs text-[#733a22]/75">
                                El nombre es obligatorio; los demás datos pueden completarse después.
                            </p>
                        </div>

                    <div>
                        <label htmlFor="customer-full-name" className="block text-xs font-semibold text-[#733a22]">
                            Nombre completo
                        </label>
                        <input
                            id="customer-full-name"
                            type="text"
                            data-field="full-name"
                            required
                            value={form.full_name}
                            onChange={(e) => updateField("full_name", e.target.value)}
                            placeholder="Nombre y apellido"
                            className="mt-1 w-full rounded-xl border border-[#e2c6bc] bg-white px-3.5 py-2.5 text-sm text-[#222222] outline-none transition focus:border-[#a86d43] focus:ring-2 focus:ring-[#e2c6bc]/60"
                        />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                            <label htmlFor="customer-phone" className="block text-xs font-semibold text-[#733a22]">
                                Teléfono
                            </label>
                            <input
                                id="customer-phone"
                                type="text"
                                data-field="phone"
                                value={form.phone}
                                onChange={(e) => updateField("phone", e.target.value)}
                                placeholder="Celular o WhatsApp"
                                className="mt-1 w-full rounded-xl border border-[#e2c6bc] bg-white px-3.5 py-2.5 text-sm text-[#222222] outline-none transition focus:border-[#a86d43] focus:ring-2 focus:ring-[#e2c6bc]/60"
                            />
                        </div>

                        <div>
                            <label htmlFor="customer-email" className="block text-xs font-semibold text-[#733a22]">
                                Correo
                            </label>
                            <input
                                id="customer-email"
                                type="email"
                                data-field="email"
                                value={form.email}
                                onChange={(e) => updateField("email", e.target.value)}
                                placeholder="correo@ejemplo.com"
                                className="mt-1 w-full rounded-xl border border-[#e2c6bc] bg-white px-3.5 py-2.5 text-sm text-[#222222] outline-none transition focus:border-[#a86d43] focus:ring-2 focus:ring-[#e2c6bc]/60"
                            />
                        </div>
                    </div>

                    <div>
                        <label htmlFor="customer-city" className="block text-xs font-semibold text-[#733a22]">
                            Ciudad
                        </label>
                        <input
                            id="customer-city"
                            type="text"
                            data-field="city"
                            value={form.city}
                            onChange={(e) => {
                                updateField("city", e.target.value);
                                setLocation(null);
                            }}
                            placeholder="Ciudad o municipio"
                            className="mt-1 w-full rounded-xl border border-[#e2c6bc] bg-white px-3.5 py-2.5 text-sm text-[#222222] outline-none transition focus:border-[#a86d43] focus:ring-2 focus:ring-[#e2c6bc]/60"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-[#733a22]">
                            Notas
                        </label>
                        <textarea
                            data-field="notes"
                            rows={4}
                            value={form.notes}
                            onChange={(e) => updateField("notes", e.target.value)}
                            placeholder="Información útil para próximos pedidos o contacto."
                            className="mt-1 w-full resize-y rounded-xl border border-[#e2c6bc] bg-white px-3.5 py-2.5 text-sm text-[#222222] outline-none transition focus:border-[#a86d43] focus:ring-2 focus:ring-[#e2c6bc]/60"
                        />
                    </div>

                        <GooglePlacesAddressInput
                            id="customer-address"
                            value={form.address}
                            onChange={(value) => {
                                updateField("address", value);
                                setLocation(null);
                            }}
                            onPlaceSelected={({ address, city, location: selectedLocation }) => {
                                if (address) updateField("address", address);
                                if (city) updateField("city", city);
                                setLocation(selectedLocation);
                            }}
                            inputClassName="w-full rounded-xl border border-[#e2c6bc] bg-white px-3.5 py-2.5 text-sm text-[#222222] outline-none transition focus:border-[#a86d43] focus:ring-2 focus:ring-[#e2c6bc]/60"
                        />
                    </div>

                    <aside className="space-y-5">
                        <GoogleMapPreview location={location} />
                        <div className="rounded-2xl border border-[#e2c6bc] bg-white p-5 shadow-sm">
                            <p className="text-sm font-semibold text-[#222222]">
                                {customer ? "Actualiza la información" : "¿Todo listo?"}
                            </p>
                            <p className="mt-1 text-xs text-[#733a22]/75">
                                La ubicación se guarda en la ficha del cliente y estará disponible en sus pedidos.
                            </p>
                            <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-[#e2c6bc]/70 pt-4">
                                <button
                                    type="button"
                                    onClick={onClose}
                                    disabled={saving}
                                    className="cursor-pointer rounded-xl border border-[#e2c6bc] px-4 py-2.5 text-sm font-semibold text-[#733a22] transition hover:bg-[#e2c6bc]/20 disabled:opacity-50"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="cursor-pointer rounded-xl bg-[#733a22] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#a86d43] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {saving ? "Guardando..." : customer ? "Guardar cambios" : "Crear cliente"}
                                </button>
                            </div>
                        </div>
                    </aside>
                </div>
            </form>
        </section>
    );
}
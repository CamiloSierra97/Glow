import { useEffect, useState } from "react"
import { supabaseRest } from "../../lib/supabaseApi"
import { isMissingValue } from "./CustomersPage"

const EMPTY_LABEL = "No proporciona"

const INITIAL_FORM = {
    full_name: "",
    document_id: "",
    phone: "",
    email: "",
    city: "",
    address: "",
    notes: "",
}

function toEditableInput(value) {
    return isMissingValue(value) ? "" : String(value).trim()
}

function toStoredField(value) {
    const cleaned = String(value || "").trim()
    return cleaned === "" ? EMPTY_LABEL : cleaned
}

export default function CustomerFormModal({
    isOpen,
    customer,
    onClose,
    onSaved,
}) {
    const isEditing = Boolean(customer?.id)

    const [form, setForm] = useState(INITIAL_FORM)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState("")

    useEffect(() => {
        if (!isOpen) return

        setError("")
        if (customer) {
            setForm({
                full_name: toEditableInput(customer.full_name),
                document_id: toEditableInput(customer.document_id),
                phone: toEditableInput(customer.phone),
                email: toEditableInput(customer.email),
                city: toEditableInput(customer.city),
                address: toEditableInput(customer.address),
                notes: toEditableInput(customer.notes),
            })
        } else {
            setForm(INITIAL_FORM)
        }
    }, [isOpen, customer])

    if (!isOpen) return null

    const handleChange = (field) => (e) => {
        setForm((prev) => ({
            ...prev,
            [field]: e.target.value,
        }))
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError("")

        const trimmedName = form.full_name.trim()
        if (!trimmedName) {
            setError("El nombre completo del cliente es obligatorio.")
            return
        }

        const payload = {
            full_name: trimmedName,
            document_id: toStoredField(form.document_id),
            phone: toStoredField(form.phone),
            email: toStoredField(form.email).toLowerCase() === EMPTY_LABEL.toLowerCase()
                ? EMPTY_LABEL
                : toStoredField(form.email).toLowerCase(),
            city: toStoredField(form.city),
            address: toStoredField(form.address),
            notes: toStoredField(form.notes),
        }

        setSaving(true)
        try {
            if (isEditing) {
                await supabaseRest.patch("/customers", payload, {
                    params: { id: `eq.${customer.id}` },
                    headers: { Prefer: "return=representation" },
                })
            } else {
                await supabaseRest.post("/customers", payload, {
                    headers: { Prefer: "return=representation" },
                })
            }

            if (onSaved) {
                await onSaved()
            }
        } catch (err) {
            const apiMsg =
                err?.response?.data?.message ||
                err?.message ||
                "No se pudo guardar el cliente."
            setError(apiMsg)
        } finally {
            setSaving(false)
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#222222]/45 p-4 backdrop-blur-[1px]">
            <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#e2c6bc] bg-[#ffffff] text-[#222222] shadow-2xl">
                {/* Cabecera */}
                <div className="flex items-center justify-between border-b border-[#e2c6bc] bg-[#f2f2f2]/70 px-5 py-4">
                    <div>
                        <span className="text-[11px] font-semibold tracking-wider text-[#a86d43] uppercase">
                            {isEditing ? "Actualizar registro" : "Nuevo registro"}
                        </span>
                        <h2 className="text-lg font-bold text-[#222222]">
                            {isEditing ? "Editar cliente" : "Agregar cliente"}
                        </h2>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        aria-label="Cerrar modal"
                        className="cursor-pointer rounded-xl border border-[#e2c6bc] bg-[#ffffff] px-2.5 py-1.5 text-xs font-bold text-[#733a22] transition hover:bg-[#e2c6bc]/35 disabled:opacity-50"
                    >
                        ✕
                    </button>
                </div>

                {/* Formulario */}
                <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
                    <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
                        {error && (
                            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                                {error}
                            </div>
                        )}

                        {/* Nombre completo (Obligatorio por CHECK constraint) */}
                        <div>
                            <label className="mb-1 block text-xs font-semibold text-[#222222]">
                                Nombre completo <span className="text-[#a86d43]">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                value={form.full_name}
                                onChange={handleChange("full_name")}
                                placeholder="Ej. Laura Camila Rodríguez"
                                className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3.5 py-2.5 text-sm text-[#222222] outline-none transition focus:border-[#a86d43] focus:bg-[#ffffff]"
                            />
                        </div>

                        {/* Cédula + Celular */}
                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-[#222222]">
                                    Documento / Cédula
                                </label>
                                <input
                                    type="text"
                                    value={form.document_id}
                                    onChange={handleChange("document_id")}
                                    placeholder={EMPTY_LABEL}
                                    className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3.5 py-2.5 text-sm text-[#222222] placeholder-[#733a22]/45 outline-none transition focus:border-[#a86d43] focus:bg-[#ffffff]"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-[#222222]">
                                    Celular / WhatsApp
                                </label>
                                <input
                                    type="text"
                                    value={form.phone}
                                    onChange={handleChange("phone")}
                                    placeholder={EMPTY_LABEL}
                                    className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3.5 py-2.5 text-sm text-[#222222] placeholder-[#733a22]/45 outline-none transition focus:border-[#a86d43] focus:bg-[#ffffff]"
                                />
                            </div>
                        </div>

                        {/* Correo + Ciudad */}
                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-[#222222]">
                                    Correo electrónico
                                </label>
                                <input
                                    type="text"
                                    value={form.email}
                                    onChange={handleChange("email")}
                                    placeholder={EMPTY_LABEL}
                                    className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3.5 py-2.5 text-sm text-[#222222] placeholder-[#733a22]/45 outline-none transition focus:border-[#a86d43] focus:bg-[#ffffff]"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-[#222222]">
                                    Ciudad
                                </label>
                                <input
                                    type="text"
                                    value={form.city}
                                    onChange={handleChange("city")}
                                    placeholder={EMPTY_LABEL}
                                    className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3.5 py-2.5 text-sm text-[#222222] placeholder-[#733a22]/45 outline-none transition focus:border-[#a86d43] focus:bg-[#ffffff]"
                                />
                            </div>
                        </div>

                        {/* Dirección */}
                        <div>
                            <label className="mb-1 block text-xs font-semibold text-[#222222]">
                                Dirección
                            </label>
                            <input
                                type="text"
                                value={form.address}
                                onChange={handleChange("address")}
                                placeholder={EMPTY_LABEL}
                                className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3.5 py-2.5 text-sm text-[#222222] placeholder-[#733a22]/45 outline-none transition focus:border-[#a86d43] focus:bg-[#ffffff]"
                            />
                        </div>

                        {/* Notas / Historial */}
                        <div>
                            <label className="mb-1 block text-xs font-semibold text-[#222222]">
                                Historial de productos / Notas
                            </label>
                            <textarea
                                rows={3}
                                value={form.notes}
                                onChange={handleChange("notes")}
                                placeholder={EMPTY_LABEL}
                                className="w-full resize-y rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3.5 py-2.5 text-sm text-[#222222] placeholder-[#733a22]/45 outline-none transition focus:border-[#a86d43] focus:bg-[#ffffff]"
                            />
                            <p className="mt-1 text-[11px] text-[#733a22]/75">
                                Los campos opcionales que dejes vacíos se guardarán automáticamente como &ldquo;No proporciona&rdquo;.
                            </p>
                        </div>
                    </div>

                    {/* Botones */}
                    <div className="flex items-center justify-end gap-2.5 border-t border-[#e2c6bc] bg-[#f2f2f2]/70 px-5 py-3.5">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            className="cursor-pointer rounded-xl border border-[#e2c6bc] bg-[#ffffff] px-4 py-2 text-xs font-semibold text-[#733a22] transition hover:bg-[#e2c6bc]/30 disabled:opacity-50 sm:text-sm"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="cursor-pointer rounded-xl bg-linear-to-r from-[#a86d43] to-[#733a22] px-4 py-2 text-xs font-semibold text-[#ffffff] shadow-xs transition hover:opacity-95 disabled:opacity-60 sm:text-sm"
                        >
                            {saving
                                ? "Guardando..."
                                : isEditing
                                    ? "Guardar cambios"
                                    : "Crear cliente"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}
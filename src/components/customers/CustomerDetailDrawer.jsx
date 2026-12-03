import { useState } from "react"
import { isMissingValue } from "./CustomersPage"

function DetailField({ label, value, copyable = false }) {
    const [copied, setCopied] = useState(false)
    const missing = isMissingValue(value)

    const handleCopy = async () => {
        if (missing) return
        try {
            await navigator.clipboard.writeText(String(value).trim())
            setCopied(true)
            setTimeout(() => setCopied(false), 1600)
        } catch {
            // Ignorar si no hay permiso de portapapeles
        }
    }

    return (
        <div className="rounded-xl border border-[#e2c6bc]/70 bg-[#f2f2f2]/55 p-3">
            <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold tracking-wide text-[#733a22] uppercase">
                    {label}
                </span>

                {copyable && !missing && (
                    <button
                        type="button"
                        onClick={handleCopy}
                        className="cursor-pointer rounded-md border border-[#e2c6bc] bg-[#ffffff] px-2 py-0.5 text-[11px] font-medium text-[#733a22] transition hover:bg-[#e2c6bc]/35"
                    >
                        {copied ? "Copiado" : "Copiar"}
                    </button>
                )}
            </div>

            <p className="mt-1 text-sm break-words text-[#222222]">
                {missing ? (
                    <span className="italic text-[#733a22]/50">No proporciona</span>
                ) : (
                    value
                )}
            </p>
        </div>
    )
}

function formatCreatedAt(dateStr) {
    if (!dateStr) return "No registrada"
    const date = new Date(dateStr)
    if (Number.isNaN(date.getTime())) return String(dateStr)
    return date.toLocaleString("es-CO", {
        dateStyle: "medium",
        timeStyle: "short",
    })
}

export default function CustomerDetailDrawer({
    customer,
    isOpen,
    onClose,
    onEdit,
}) {
    if (!isOpen || !customer) return null

    const rawNotes = String(customer.notes || "").trim()
    const hasNotes = !isMissingValue(rawNotes)
    const cleanNotes = hasNotes
        ? rawNotes.replace(/^Historial\/Productos:\s*/i, "").trim()
        : ""

    return (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#222222]/40 backdrop-blur-[1px]">
            {/* Fondo clicable para cerrar */}
            <div
                onClick={onClose}
                className="flex-1 cursor-pointer"
                aria-hidden="true"
            />

            {/* Panel lateral */}
            <aside className="relative flex h-full w-full max-w-lg flex-col border-l border-[#e2c6bc] bg-[#ffffff] text-[#222222] shadow-2xl">
                {/* Cabecera */}
                <div className="flex items-start justify-between gap-3 border-b border-[#e2c6bc] bg-[#f2f2f2]/65 px-5 py-4">
                    <div>
                        <span className="text-[11px] font-semibold tracking-wider text-[#a86d43] uppercase">
                            Ficha del cliente
                        </span>
                        <h2 className="mt-0.5 text-lg font-bold text-[#222222]">
                            {isMissingValue(customer.full_name) ? (
                                <span className="italic text-[#733a22]/50">No proporciona</span>
                            ) : (
                                customer.full_name
                            )}
                        </h2>
                        <p className="mt-0.5 text-xs text-[#733a22]/80">
                            Registrado: {formatCreatedAt(customer.created_at)}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Cerrar panel"
                        className="cursor-pointer rounded-xl border border-[#e2c6bc] bg-[#ffffff] px-2.5 py-1.5 text-xs font-bold text-[#733a22] transition hover:bg-[#e2c6bc]/35"
                    >
                        ✕
                    </button>
                </div>

                {/* Cuerpo con scroll */}
                <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <DetailField
                            label="Documento / Cédula"
                            value={customer.document_id}
                            copyable
                        />
                        <DetailField
                            label="Celular"
                            value={customer.phone}
                            copyable
                        />
                    </div>

                    <DetailField
                        label="Correo electrónico"
                        value={customer.email}
                        copyable
                    />

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <DetailField
                            label="Ciudad"
                            value={customer.city}
                        />
                        <DetailField
                            label="Dirección"
                            value={customer.address}
                            copyable
                        />
                    </div>

                    {/* Historial de productos / Notas */}
                    <div className="rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/45 p-3.5">
                        <span className="text-[11px] font-semibold tracking-wide text-[#733a22] uppercase">
                            Historial de productos / Notas
                        </span>

                        {hasNotes ? (
                            <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-[#222222]">
                                {cleanNotes}
                            </p>
                        ) : (
                            <p className="mt-2 text-sm italic text-[#733a22]/50">
                                No proporciona
                            </p>
                        )}
                    </div>
                </div>

                {/* Pie de panel */}
                <div className="flex items-center justify-end gap-2.5 border-t border-[#e2c6bc] bg-[#f2f2f2]/65 px-5 py-3.5">
                    <button
                        type="button"
                        onClick={onClose}
                        className="cursor-pointer rounded-xl border border-[#e2c6bc] bg-[#ffffff] px-4 py-2 text-xs font-semibold text-[#733a22] transition hover:bg-[#e2c6bc]/30 sm:text-sm"
                    >
                        Cerrar
                    </button>
                    <button
                        type="button"
                        onClick={() => onEdit(customer)}
                        className="cursor-pointer rounded-xl bg-linear-to-r from-[#a86d43] to-[#733a22] px-4 py-2 text-xs font-semibold text-[#ffffff] shadow-xs transition hover:opacity-95 sm:text-sm"
                    >
                        Editar cliente
                    </button>
                </div>
            </aside>
        </div>
    )
}
import { AlertTriangle, Loader2, Trash2, X } from "lucide-react";

export default function ConfirmDeleteModal({
    isOpen,
    title = "Confirmar eliminación",
    description = "Este registro se marcará como eliminado y dejará de mostrarse en la operación activa.",
    itemLabel = "",
    confirmText = "Marcar como eliminado",
    cancelText = "Cancelar",
    loading = false,
    onConfirm,
    onCancel,
}) {
    if (!isOpen) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
            data-component="confirm-delete-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-delete-title"
        >
            <div className="w-full max-w-md rounded-2xl border border-[#e2c6bc] bg-white shadow-xl overflow-hidden">
                {/* Encabezado */}
                <div className="px-5 py-4 border-b border-[#e2c6bc] bg-[#f8f6f5] flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-xl bg-rose-100 text-rose-700">
                            <AlertTriangle className="w-4 h-4" />
                        </div>
                        <h3
                            id="confirm-delete-title"
                            className="text-sm font-bold text-[#222222]"
                        >
                            {title}
                        </h3>
                    </div>

                    <button
                        type="button"
                        disabled={loading}
                        onClick={onCancel}
                        aria-label="Cerrar modal"
                        className="p-1.5 rounded-lg text-[#733a22]/80 hover:bg-[#e2c6bc]/35 transition cursor-pointer disabled:opacity-50"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Cuerpo */}
                <div className="p-5 space-y-3 text-xs">
                    <p className="text-[#733a22] leading-relaxed">{description}</p>

                    {itemLabel && (
                        <div className="rounded-xl border border-[#e2c6bc] bg-[#f8f6f5] px-3.5 py-2.5">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#733a22]/75">
                                Registro seleccionado
                            </span>
                            <span className="font-semibold text-[#222222] wrap-break-word">
                                {itemLabel}
                            </span>
                        </div>
                    )}
                </div>

                {/* Acciones */}
                <div className="px-5 py-3.5 border-t border-[#e2c6bc]/70 bg-white flex items-center justify-end gap-2" data-role="modal-actions">
                    <button
                        type="button"
                        disabled={loading}
                        onClick={onCancel}
                        className="px-3.5 py-2 rounded-xl border border-[#e2c6bc] text-xs font-semibold text-[#733a22] hover:bg-[#e2c6bc]/25 transition cursor-pointer disabled:opacity-50"
                    >
                        {cancelText}
                    </button>

                    <button
                        type="button"
                        disabled={loading}
                        onClick={onConfirm}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                    >
                        {loading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                        )}
                        <span>{loading ? "Eliminando..." : confirmText}</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
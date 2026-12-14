import { useState } from "react";
import { formatAuthError } from "../../../services/authService";

export default function SessionExpiredModal({
    isOpen,
    defaultEmail = "",
    onReauthSuccess,
    onClose,
}) {
    const [email, setEmail] = useState(defaultEmail || "");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    if (!isOpen) return null;

    async function handleSubmit(e) {
        e.preventDefault();
        setError("");
        setLoading(true);
        try {
            await onReauthSuccess?.({ email: email.trim(), password });
            setPassword("");
            onClose?.();
        } catch (err) {
            setError(
                formatAuthError(
                    err,
                    "No se pudo reautenticar la sesión. Inténtalo de nuevo."
                )
            );
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" data-component="session-expired-modal">
            <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
                <h2 className="text-lg font-semibold text-gray-900">Sesión expirada</h2>
                <p className="mt-1 text-sm text-gray-600">
                    Ingresa tus credenciales para continuar en Glow sin perder tu trabajo.
                </p>

                <form onSubmit={handleSubmit} className="mt-4 space-y-4" data-role="reauthentication-form">
                    <div>
                        <label className="block text-sm font-medium text-gray-700">
                            Correo electrónico
                        </label>
                        <input
                            type="email"
                            data-field="email"
                            required
                            value={email}
                            onChange={(e) => {
                                setEmail(e.target.value);
                                setError("");
                            }}
                            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700">
                            Contraseña
                        </label>
                        <input
                            type="password"
                            data-field="password"
                            required
                            value={password}
                            onChange={(e) => {
                                setPassword(e.target.value);
                                setError("");
                            }}
                            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        />
                    </div>

                    {error && <p className="text-sm text-red-600" data-role="authentication-error">{error}</p>}

                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={loading}
                            className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700"
                        >
                            Cerrar
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                        >
                            {loading ? "Validando..." : "Continuar"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
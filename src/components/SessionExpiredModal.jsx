import { useEffect, useState } from "react";
import { loginWithEmail } from "../services/authService";

export default function SessionExpiredModal({
    isOpen,
    reason,
    defaultEmail = "",
    onReauthenticated,
    onFullLogout,
}) {
    const [email, setEmail] = useState(defaultEmail);
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setEmail(defaultEmail || "");
            setPassword("");
            setError("");
        }
    }, [isOpen, defaultEmail]);

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setLoading(true);

        try {
            const { profile } = await loginWithEmail(email, password);
            onReauthenticated?.(profile);
        } catch (err) {
            setError(
                err?.response?.data?.error_description ||
                err?.message ||
                "No se pudo reanudar la sesión. Verifica tus credenciales."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#222222]/55 p-4 backdrop-blur-[2px]">
            <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#e2c6bc] bg-[#ffffff] text-[#222222] shadow-2xl">
                <div className="border-b border-[#e2c6bc] bg-[#f2f2f2]/80 px-5 py-4">
                    <span className="text-[11px] font-semibold tracking-wider text-[#a86d43] uppercase">
                        Sesión finalizada
                    </span>
                    <h2 className="mt-0.5 text-lg font-bold text-[#222222]">
                        Tu sesión ha expirado
                    </h2>
                    <p className="mt-1 text-xs text-[#733a22]">
                        {reason ||
                            "Por seguridad, el token de acceso venció. Vuelve a ingresar tu contraseña para continuar."}
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4 p-5">
                    {error && (
                        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                            {error}
                        </div>
                    )}

                    <div>
                        <label className="mb-1 block text-xs font-semibold text-[#222222]">
                            Correo electrónico
                        </label>
                        <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            disabled={loading}
                            className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#a86d43] focus:bg-[#ffffff]"
                        />
                    </div>

                    <div>
                        <label className="mb-1 block text-xs font-semibold text-[#222222]">
                            Contraseña
                        </label>
                        <input
                            type="password"
                            required
                            autoFocus
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            disabled={loading}
                            placeholder="••••••••"
                            className="w-full rounded-xl border border-[#e2c6bc] bg-[#f2f2f2]/60 px-3.5 py-2 text-sm outline-none focus:border-[#a86d43] focus:bg-[#ffffff]"
                        />
                    </div>

                    <div className="flex items-center justify-end gap-2.5 pt-2">
                        <button
                            type="button"
                            onClick={onFullLogout}
                            disabled={loading}
                            className="cursor-pointer rounded-xl border border-[#e2c6bc] bg-[#ffffff] px-4 py-2 text-xs font-semibold text-[#733a22] hover:bg-[#e2c6bc]/30"
                        >
                            Ir al login
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="cursor-pointer rounded-xl bg-linear-to-r from-[#a86d43] to-[#733a22] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:opacity-95 disabled:opacity-60"
                        >
                            {loading ? "Verificando..." : "Volver a iniciar sesión"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
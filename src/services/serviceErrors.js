const RAW_HTTP_ERROR = /^Request failed with status code \d+$/i;
const ACCESS_DENIED_MESSAGE =
    "Acceso denegado (403). Verifica que tu perfil esté activo y tenga permisos de administrador.";

export async function requestSupabase(request, fallbackMessage) {
    try {
        return await request();
    } catch (err) {
        const status = Number(err?.response?.status);
        const messages = [
            err?.response?.data?.message,
            err?.response?.data?.msg,
            err?.response?.data?.details,
            err?.response?.data?.hint,
            err?.message,
        ];
        const networkError =
            !err?.response &&
            (["ERR_NETWORK", "ECONNABORTED", "ECONNREFUSED", "ECONNRESET", "ENOTFOUND"].includes(
                err?.code
            ) ||
                /network error|failed to fetch|fetch failed|network request failed/i.test(
                    String(err?.message || "")
                ));
        const userMessage = messages.find(
            (candidate) =>
                typeof candidate === "string" &&
                candidate.trim() &&
                !RAW_HTTP_ERROR.test(candidate.trim()) &&
                candidate !== "Network Error"
        );
        const searchableMessage = messages
            .filter((candidate) => typeof candidate === "string")
            .join(" ")
            .toLowerCase();

        let message;
        if (networkError) {
            message = "No se pudo conectar con Supabase. Revisa tu conexión a internet.";
        } else if (
            status === 403 ||
            /row[- ]level security|permission denied|private\.is_active_admin|access denied/.test(
                searchableMessage
            )
        ) {
            message = ACCESS_DENIED_MESSAGE;
        } else if (status === 401 || /jwt expired|invalid jwt|unauthorized/.test(searchableMessage)) {
            message = "Tu sesión no es válida o expiró. Inicia sesión nuevamente.";
        } else if (status === 429) {
            message = "Demasiadas solicitudes. Espera un momento e inténtalo de nuevo.";
        } else if (
            (status === 400 || status === 422) &&
            (!userMessage || !/[\u00c0-\u017f]|(el |la |los |las |no se |debe |error)/i.test(userMessage))
        ) {
            message = "Los datos enviados no cumplen el esquema de Supabase. Revisa los tipos y campos requeridos.";
        } else if (status === 409) {
            message = "El registro entra en conflicto con datos existentes.";
        } else if (userMessage) {
            message = userMessage.trim();
        } else if (Number.isFinite(status) && status > 0) {
            message = `${fallbackMessage} (error HTTP ${status}).`;
        } else {
            message = fallbackMessage;
        }

        throw new Error(message, { cause: err });
    }
}

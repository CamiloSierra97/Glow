const RAW_HTTP_ERROR = /^Request failed with status code \d+$/i;

export async function requestSupabase(request, fallbackMessage) {
    try {
        return await request();
    } catch (err) {
        const status = Number(err?.response?.status);
        const messages = [
            err?.response?.data?.message,
            err?.response?.data?.msg,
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

        let message;
        if (networkError) {
            message = "No se pudo conectar con Supabase. Revisa tu conexión a internet.";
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

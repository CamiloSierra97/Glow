import { useState } from "react";
import { Sparkles, X, Send, Loader2, Trash2 } from "lucide-react";
import { askGlowAssistant } from "../services/assistantService";

const QUICK_CHIPS = [
    "¿Qué productos debo reponer urgente hoy?",
    "Dame un resumen de ventas netas vs. gastos recientes",
    "¿Tengo pedidos por cobrar o clientes top?",
    "¿Qué productos tienen stock pero les falta costo o precio?",
];

export default function GlowAssistantModal() {
    const [isOpen, setIsOpen] = useState(false);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const [messages, setMessages] = useState([
        {
            role: "assistant",
            text: "Hola 👋 Soy ✨ Asistente Glow. Pregúntame sobre ventas, stock crítico, clientes, caja o márgenes.",
        },
    ]);

    const handleSend = async (customText) => {
        const question = String(customText ?? input).trim();
        if (!question || loading) return;

        const nextMessages = [...messages, { role: "user", text: question }];
        setMessages(nextMessages);
        if (!customText) setInput("");
        setLoading(true);

        try {
            const reply = await askGlowAssistant({
                prompt: question,
                history: nextMessages,
            });
            setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
        } catch (err) {
            const msg =
                err?.response?.data?.error ||
                err?.message ||
                "No se pudo conectar con Asistente Glow.";
            setMessages((prev) => [
                ...prev,
                { role: "assistant", text: `⚠️ ${msg}` },
            ]);
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <style>{`
        @keyframes glowModalPop {
          0% {
            opacity: 0;
            transform: translateY(10px) scale(0.97);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .glow-modal-enter {
          animation: glowModalPop 240ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>

            {/* Botón flotante contraído: solo estrellitas, despliegue fluido al hover */}
            <button
                type="button"
                data-role="assistant-launcher"
                onClick={() => setIsOpen(true)}
                aria-label="Abrir Asistente Glow"
                title="Asistente Glow"
                className="group fixed bottom-5 right-5 z-40 inline-flex items-center h-11 rounded-full border border-[#e2c6bc] bg-white/95 backdrop-blur px-3.5 text-xs font-semibold text-[#733a22] shadow-md hover:border-[#a86d43] hover:bg-[#f8f6f5] hover:shadow-lg active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a86d43] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer"
            >
                <Sparkles className="w-4 h-4 shrink-0 text-[#a86d43] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:rotate-12 group-hover:scale-110" />

                <span className="grid grid-cols-[0fr] group-hover:grid-cols-[1fr] group-focus-visible:grid-cols-[1fr] transition-[grid-template-columns] duration-350 ease-[cubic-bezier(0.22,1,0.36,1)]">
                    <span className="overflow-hidden whitespace-nowrap opacity-0 translate-x-1.5 group-hover:ml-2 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:ml-2 group-focus-visible:opacity-100 group-focus-visible:translate-x-0 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]">
                        Asistente Glow
                    </span>
                </span>
            </button>

            {/* Modal con entrada suave */}
            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/35 backdrop-blur-xs p-4 transition-opacity duration-200" data-component="assistant-modal">
                    <div className="glow-modal-enter w-full max-w-lg rounded-2xl border border-[#e2c6bc] bg-white shadow-xl flex flex-col max-h-[85vh] overflow-hidden">
                        {/* Header */}
                        <div className="px-5 py-3.5 border-b border-[#e2c6bc] flex items-center justify-between bg-[#f8f6f5]">
                            <div className="flex items-center gap-2">
                                <div className="p-1.5 rounded-lg bg-[#e2c6bc]/50 text-[#733a22]">
                                    <Sparkles className="w-4 h-4 text-[#a86d43]" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-[#222222]">
                                        Asistente Glow
                                    </h3>
                                    <p className="text-[11px] text-[#733a22]/80">
                                        Consultas puntuales y recomendaciones en tiempo real
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-1">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setMessages([
                                            {
                                                role: "assistant",
                                                text: "Conversación limpia. ¿Qué quieres revisar ahora?",
                                            },
                                        ])
                                    }
                                    title="Limpiar chat"
                                    className="p-1.5 rounded-lg text-[#733a22]/70 hover:bg-[#e2c6bc]/30 transition cursor-pointer"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsOpen(false)}
                                    className="p-1.5 rounded-lg text-[#733a22] hover:bg-[#e2c6bc]/30 transition cursor-pointer"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        {/* Chips de consulta rápida */}
                        <div className="px-4 py-2.5 border-b border-[#e2c6bc]/60 bg-white flex flex-wrap gap-1.5">
                            {QUICK_CHIPS.map((chip) => (
                                <button
                                    key={chip}
                                    type="button"
                                    disabled={loading}
                                    onClick={() => handleSend(chip)}
                                    className="rounded-full border border-[#e2c6bc] bg-[#f8f6f5] px-2.5 py-1 text-[11px] font-medium text-[#733a22] hover:bg-[#e2c6bc]/35 active:scale-[0.98] transition cursor-pointer disabled:opacity-50"
                                >
                                    {chip}
                                </button>
                            ))}
                        </div>

                        {/* Historial de mensajes */}
                        <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs bg-[#fdfcfb]" data-role="assistant-conversation">
                            {messages.map((m, idx) => (
                                <div
                                    key={idx}
                                    className={`flex ${m.role === "user" ? "justify-end" : "justify-start"
                                        }`}
                                >
                                    <div
                                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 whitespace-pre-wrap leading-relaxed ${m.role === "user"
                                                ? "bg-[#733a22] text-white"
                                                : "bg-white border border-[#e2c6bc] text-[#222222]"
                                            }`}
                                    >
                                        {m.text}
                                    </div>
                                </div>
                            ))}

                            {loading && (
                                <div className="flex items-center gap-2 text-xs text-[#733a22]">
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#a86d43]" />
                                    Analizando datos de Glow...
                                </div>
                            )}
                        </div>

                        {/* Input libre */}
                        <form
                            data-role="assistant-prompt"
                            onSubmit={(e) => {
                                e.preventDefault();
                                handleSend();
                            }}
                            className="p-3 border-t border-[#e2c6bc] bg-white flex items-center gap-2"
                        >
                            <input
                                data-field="assistant-prompt"
                                type="text"
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder="Ej: ¿Cuánto vendimos de Bloomshell este mes?"
                                className="flex-1 rounded-xl border border-[#e2c6bc] px-3 py-2 text-xs text-[#222222] focus:outline-none focus:border-[#a86d43] transition"
                            />
                            <button
                                type="submit"
                                disabled={loading || !input.trim()}
                                className="inline-flex items-center justify-center rounded-xl bg-[#733a22] hover:bg-[#5c2d19] active:scale-[0.97] text-white p-2.5 transition cursor-pointer disabled:opacity-50"
                            >
                                <Send className="w-4 h-4" />
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}
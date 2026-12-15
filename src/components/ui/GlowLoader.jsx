import { ClipLoader } from "react-spinners";
import { cn } from "../../lib/utils";

const SPINNER_SIZES = {
  xs: 14,
  sm: 18,
  md: 28,
  lg: 40,
};

const LOADER_SIZES = {
  sm: { letter: "text-3xl", ring: "h-12 w-12", surface: "h-20 w-20" },
  md: { letter: "text-4xl", ring: "h-16 w-16", surface: "h-28 w-28" },
  lg: { letter: "text-5xl", ring: "h-20 w-20", surface: "h-32 w-32" },
};

export function GlowSpinner({ size = "sm", className = "" }) {
  return (
    <span aria-hidden="true" className={cn("inline-flex shrink-0", className)}>
      <ClipLoader
        color="#733a22"
        size={SPINNER_SIZES[size] || SPINNER_SIZES.sm}
        speedMultiplier={0.9}
      />
    </span>
  );
}

export default function GlowLoader({
  label = "Cargando...",
  size = "md",
  className = "",
}) {
  const { letter, ring, surface } = LOADER_SIZES[size] || LOADER_SIZES.md;

  return (
    <div
      className={cn(
        "flex min-h-32 flex-col items-center justify-center gap-3 py-6 text-sm font-medium text-[#733a22]",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <style>{`
        @keyframes glowOrbit {
          0% {
            transform: rotate(0deg);
          }
          100% {
            transform: rotate(360deg);
          }
        }
        @keyframes glowLetterPulse {
          0%, 100% {
            transform: scale(0.98);
            opacity: 0.85;
          }
          50% {
            transform: scale(1.03);
            opacity: 1;
          }
        }
        .glow-orbit-ring {
          animation: glowOrbit 1.35s linear infinite;
        }
        .glow-letter-g {
          font-family: "Google Sans", "Plus Jakarta Sans", sans-serif;
          animation: glowLetterPulse 1.8s ease-in-out infinite;
        }
      `}</style>

      <div
        className={cn(
          "relative grid place-items-center rounded-full bg-[#fffaf7] shadow-[0_8px_24px_rgba(115,58,34,0.12)] ring-1 ring-[#e2c6bc]/70 motion-reduce:[&_*]:!animate-none",
          surface,
        )}
      >
        <span className="absolute inset-2 rounded-full bg-linear-to-br from-white via-[#fbf2ed] to-[#f2ded3]" />
        <span className="absolute inset-0 rounded-full bg-[#a86d43]/15 blur-xl motion-safe:animate-pulse" />

        {/* Anillo sutil girando alrededor de la G (nunca deforma la letra) */}
        <span
          aria-hidden="true"
          className={cn(
            "glow-orbit-ring relative z-10 rounded-full border-2 border-transparent border-t-[#a86d43] border-r-[#e2c6bc]",
            ring,
          )}
        />

        {/* Letra G limpia y centrada */}
        <span
          aria-hidden="true"
          className={cn(
            "glow-letter-g pointer-events-none absolute z-20 select-none font-semibold leading-none text-[#733a22]",
            letter,
          )}
        >
          G
        </span>
      </div>

      {label && <span className="tracking-wide">{label}</span>}
    </div>
  );
}
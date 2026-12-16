import { useEffect, useRef, useState } from "react";
import { ClipLoader } from "react-spinners";
import { cn } from "../../lib/utils";

const SPINNER_SIZES = {
  xs: 14,
  sm: 18,
  md: 28,
  lg: 40,
};

const LOADER_SIZES = {
  sm: { icon: 32, ring: 64, surface: 112 },
  md: { icon: 44, ring: 80, surface: 112 },
  lg: { icon: 56, ring: 92, surface: 128 },
};

// Arco simétrico centrado en (50, 50) con radio 28 y travesaño horizontal exacto en y=50
const G_ARC_PATH = "M 70.5 30.2 A 28 28 0 1 0 78 50";
const G_BAR_PATH = "M 53 50 H 78";
const EXIT_DURATION_MS = 200;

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
  visible,
  loading,
  label = "Cargando...",
  size = "md",
  className = "",
}) {
  const isVisible = visible ?? loading ?? true;
  const [shouldRender, setShouldRender] = useState(isVisible);
  const [isClosing, setIsClosing] = useState(false);
  const shouldRenderRef = useRef(isVisible);
  const { icon, ring, surface } = LOADER_SIZES[size] || LOADER_SIZES.md;

  useEffect(() => {
    let frame;
    let closeTimer;

    if (isVisible) {
      frame = requestAnimationFrame(() => {
        shouldRenderRef.current = true;
        setShouldRender(true);
        setIsClosing(false);
      });
    } else if (shouldRenderRef.current) {
      frame = requestAnimationFrame(() => {
        setIsClosing(true);
        closeTimer = setTimeout(() => {
          shouldRenderRef.current = false;
          setShouldRender(false);
          setIsClosing(false);
        }, EXIT_DURATION_MS);
      });
    }

    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      if (closeTimer !== undefined) clearTimeout(closeTimer);
    };
  }, [isVisible]);

  if (!shouldRender) return null;

  return (
    <div
      className={cn(
        "flex min-h-32 flex-col items-center justify-center gap-3 py-3 text-sm font-medium text-[#733a22] transition-all duration-200 ease-out motion-reduce:transition-none",
        isClosing ? "scale-95 opacity-0" : "scale-100 opacity-100",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <style>{`
        @keyframes glowRingSpin {
          0% {
            transform: rotate(0deg);
          }
          100% {
            transform: rotate(360deg);
          }
        }
        @keyframes glowGTrace {
          0% {
            stroke-dashoffset: 100;
          }
          50% {
            stroke-dashoffset: 0;
          }
          100% {
            stroke-dashoffset: -100;
          }
        }
        @keyframes glowBarPulse {
          0%, 100% {
            opacity: 0.45;
          }
          50% {
            opacity: 1;
          }
        }
        .glow-ring-spin {
          animation: glowRingSpin 0.95s linear infinite;
        }
        .glow-g-active {
          stroke-dasharray: 62 38;
          animation: glowGTrace 1.5s cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }
        .glow-g-bar-active {
          animation: glowBarPulse 1.5s cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }
      `}</style>

      <div
        className={cn(
          "relative grid aspect-square shrink-0 place-items-center rounded-full bg-[#fbf2ed]/75 ring-1 ring-[#e2c6bc]/75 motion-reduce:**:animate-none!",
        )}
        style={{ width: surface, height: surface, minWidth: surface, minHeight: surface }}
      >
        {/* Anillo que gira hacia la derecha entre el centro y el borde */}
        <span
          aria-hidden="true"
          className="glow-ring-spin pointer-events-none absolute rounded-full border-[2.5px] border-[#e2c6bc]/75 border-t-[#733a22] border-r-[#a86d43]"
          style={{ width: ring, height: ring }}
        />

        <svg
          viewBox="0 0 100 100"
          width={icon}
          height={icon}
          className="relative z-10 shrink-0 overflow-visible"
          fill="none"
          aria-hidden="true"
        >
          <path
            d={G_ARC_PATH}
            pathLength="100"
            stroke="#e2c6bc"
            strokeWidth="8.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d={G_BAR_PATH} stroke="#e2c6bc" strokeWidth="8.5" strokeLinecap="round" />

          <path
            d={G_ARC_PATH}
            pathLength="100"
            stroke="#733a22"
            strokeWidth="8.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="glow-g-active"
          />
          <path
            d={G_BAR_PATH}
            stroke="#733a22"
            strokeWidth="8.5"
            strokeLinecap="round"
            className="glow-g-bar-active"
          />
        </svg>
      </div>

      {label && <span className="tracking-wide">{label}</span>}
    </div>
  );
}

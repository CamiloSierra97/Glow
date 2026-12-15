import { useState } from "react";
import { GlowSpinner } from "../../../components/ui/GlowLoader";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatAuthError, loginWithEmail } from "@/services/authService";

const LogInChart = ({ onLoginSuccess }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const { profile } = await loginWithEmail(email, password);
      onLoginSuccess?.(profile);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card
      data-component="login-panel"
      className="w-full border-[#e2c6bc] bg-[#ffffff] shadow-xl shadow-[#733a22]/10"
    >
      <CardHeader>
        <CardTitle className="text-lg text-[#222222]">Iniciar sesión</CardTitle>
        <CardDescription className="text-[#733a22]/80">
          Ingresa tus credenciales del equipo para continuar
        </CardDescription>
        <CardAction>
          <span className="text-right text-xs text-[#733a22]/75">
            ¿Necesitas acceso? Contacta al administrador.
          </span>
        </CardAction>
      </CardHeader>

      <CardContent>
        <form id="login-form" onSubmit={handleSubmit} data-role="authentication-form">
          <div className="flex flex-col gap-5">
            {error && (
              <div
                className="rounded-md border border-[#733a22]/30 bg-[#e2c6bc]/35 px-3 py-2 text-xs font-medium text-[#733a22]"
                data-role="authentication-error"
              >
                {error}
              </div>
            )}

            <div className="grid gap-2">
              <label htmlFor="email" className="text-sm font-medium leading-none text-[#222222]">
                Correo electrónico
              </label>
              <input
                id="email"
                data-field="email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
                placeholder="admin@glowcosmeticoscol.com"
                disabled={isLoading}
                required
                className="flex h-9 w-full rounded-md border border-[#e2c6bc] bg-[#ffffff] px-3 py-1 text-sm text-[#222222] shadow-2xs transition-colors placeholder:text-[#733a22]/45 focus-visible:border-[#a86d43] focus-visible:ring-2 focus-visible:ring-[#a86d43]/25 focus-visible:outline-none disabled:opacity-50"
              />
            </div>

            <div className="grid gap-2">
              <div className="flex items-center">
                <label
                  htmlFor="password"
                  className="text-sm font-medium leading-none text-[#222222]"
                >
                  Contraseña
                </label>
                <span className="ml-auto text-right text-xs text-[#733a22]/75">
                  ¿Olvidaste tu contraseña? Contacta al administrador.
                </span>
              </div>
              <input
                id="password"
                data-field="password"
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError("");
                }}
                placeholder="••••••••"
                disabled={isLoading}
                required
                className="flex h-9 w-full rounded-md border border-[#e2c6bc] bg-[#ffffff] px-3 py-1 text-sm text-[#222222] shadow-2xs transition-colors placeholder:text-[#733a22]/45 focus-visible:border-[#a86d43] focus-visible:ring-2 focus-visible:ring-[#a86d43]/25 focus-visible:outline-none disabled:opacity-50"
              />
            </div>
          </div>
        </form>
      </CardContent>

      <CardFooter className="flex-col gap-2.5 border-t border-[#e2c6bc]/70 bg-[#f2f2f2]/80">
        <button
          data-role="submit-login"
          type="submit"
          form="login-form"
          disabled={isLoading}
          className="inline-flex h-9 w-full cursor-pointer items-center justify-center rounded-md bg-[#a86d43] px-4 py-2 text-sm font-medium text-[#ffffff] shadow-xs transition-colors hover:bg-[#733a22] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? (
            <span className="inline-flex items-center gap-2">
              <GlowSpinner size="xs" />
              Verificando...
            </span>
          ) : (
            "Ingresar"
          )}
        </button>
      </CardFooter>
    </Card>
  );
};

export default LogInChart;

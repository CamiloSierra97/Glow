import { useState } from 'react'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { formatAuthError, loginWithEmail } from "@/services/authService"

const LogInChart = ({ onLoginSuccess }) => {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError("")
    setIsLoading(true)

    try {
      const { profile } = await loginWithEmail(email, password)
      onLoginSuccess?.(profile)
    } catch (err) {
      setError(formatAuthError(err))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card data-component="login-panel" className="w-full border-[#e2c6bc] bg-[#ffffff] shadow-xl shadow-[#733a22]/10">
      <CardHeader>
        <CardTitle className="text-lg text-[#222222]">Iniciar sesión</CardTitle>
        <CardDescription className="text-[#733a22]/80">
          Ingresa tus credenciales del equipo para continuar
        </CardDescription>
        <CardAction>
          <a
            href="#"
            className="text-xs font-medium text-[#a86d43] underline-offset-4 hover:text-[#733a22] hover:underline"
          >
            Solicitar acceso
          </a>
        </CardAction>
      </CardHeader>

      <CardContent>
        <form id="login-form" onSubmit={handleSubmit} data-role="authentication-form">
          <div className="flex flex-col gap-5">
            {error && (
              <div className="rounded-md border border-[#733a22]/30 bg-[#e2c6bc]/35 px-3 py-2 text-xs font-medium text-[#733a22]" data-role="authentication-error">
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
                  setEmail(e.target.value)
                  setError("")
                }}
                placeholder="admin@glowcosmeticoscol.com"
                disabled={isLoading}
                required
                className="flex h-9 w-full rounded-md border border-[#e2c6bc] bg-[#ffffff] px-3 py-1 text-sm text-[#222222] shadow-2xs transition-colors placeholder:text-[#733a22]/45 focus-visible:border-[#a86d43] focus-visible:ring-2 focus-visible:ring-[#a86d43]/25 focus-visible:outline-none disabled:opacity-50"
              />
            </div>

            <div className="grid gap-2">
              <div className="flex items-center">
                <label htmlFor="password" className="text-sm font-medium leading-none text-[#222222]">
                  Contraseña
                </label>
                <a
                  href="#"
                  className="ml-auto inline-block text-xs text-[#a86d43] underline-offset-4 hover:text-[#733a22] hover:underline"
                >
                  ¿Olvidaste tu contraseña?
                </a>
              </div>
              <input
                id="password"
                data-field="password"
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  setError("")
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
          {isLoading ? "Verificando..." : "Ingresar"}
        </button>
        <button
          data-role="login-with-google"
          type="button"
          disabled={isLoading}
          className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-[#e2c6bc] bg-[#ffffff] px-4 py-2 text-sm font-medium text-[#222222] shadow-2xs transition-colors hover:bg-[#e2c6bc]/25 disabled:opacity-50"
        >
          <svg className="h-4 w-4 text-[#733a22]" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z" />
          </svg>
          Continuar con Google
        </button>
      </CardFooter>
    </Card>
  )
}

export default LogInChart
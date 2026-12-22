
"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LockKeyhole, Mail, ShieldCheck } from "lucide-react";

// Por qué se llegó al login (lo pone la app en la dirección).
const MOTIVOS: Record<string, string> = {
  inactividad:
    "Tu sesión se cerró por inactividad. Vuelve a iniciar sesión para continuar.",
};

const ERRORES: Record<string, string> = {
  inactive:
    "Tu cuenta está desactivada. Comunícate con el administrador.",
};

function MensajeMotivo() {
  const params = useSearchParams();
  const texto =
    MOTIVOS[params.get("motivo") ?? ""] ?? ERRORES[params.get("error") ?? ""];

  if (!texto) return null;

  return (
    <div
      role="status"
      className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800"
    >
      {texto}
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [bloqueado, setBloqueado] = useState(false);

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBloqueado(false);
    setLoading(true);

    try {
      // El servidor controla el límite de 3 intentos y deja la sesión
      // en las cookies si el inicio de sesión es correcto.
      const respuesta = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const resultado = await respuesta.json().catch(() => ({}));

      if (!respuesta.ok) {
        setBloqueado(Boolean(resultado.bloqueado));
        setError(
          resultado.error ?? "Correo electrónico o contraseña incorrectos."
        );
        setPassword("");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError("Ocurrió un error al iniciar sesión. Inténtalo nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-lg shadow-teal-600/20">
            <ShieldCheck size={34} />
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Órdenes de Movilización
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Sistema de gestión institucional
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-7">
            <h2 className="text-xl font-semibold text-slate-900">
              Iniciar sesión
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Ingresa tus credenciales para continuar.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Correo electrónico
              </label>

              <div className="relative">
                <Mail
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nombre@institucion.gob.ec"
                  autoComplete="username"
                  required
                  className="campo w-full pl-10 pr-4"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Contraseña
              </label>

              <div className="relative">
                <LockKeyhole
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ingresa tu contraseña"
                  autoComplete="current-password"
                  required
                  className="campo w-full pl-10 pr-4"
                />
              </div>

              <p className="mt-2 text-xs text-slate-500">
                ¿No la recuerdas? Pide a un administrador que la restablezca.
              </p>
            </div>

            {/* Solo mientras no haya un error del intento actual. */}
            {!error && (
              <Suspense fallback={null}>
                <MensajeMotivo />
              </Suspense>
            )}

            {error && (
              <div
                role="alert"
                className={
                  bloqueado
                    ? "rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
                    : "rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                }
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primario w-full"
            >
              {loading ? "Verificando..." : "Ingresar al sistema"}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          Sistema institucional de gestión de órdenes de movilización
        </p>
      </div>
    </main>
  );
}

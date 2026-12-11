
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  LockKeyhole,
  Eye,
  EyeOff,
  ShieldCheck,
  LoaderCircle,
  CheckCircle2,
  LogOut,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";

export default function CambiarPasswordPage() {
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirmarPassword, setConfirmarPassword] = useState("");
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");

  const cambiarPassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setError("");
    setExito("");

    if (password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }

    if (password.length > 72) {
      setError("La contraseña no puede superar los 72 caracteres.");
      return;
    }

    if (password !== confirmarPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setCargando(true);

    try {
      const response = await fetch("/api/auth/cambiar-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ password }),
      });

      const resultado = await response.json();

      if (!response.ok) {
        throw new Error(
          resultado.error || "No se pudo actualizar la contraseña."
        );
      }

      setExito("Tu contraseña se actualizó correctamente.");

      // Actualizar el estado de sesión antes de entrar al sistema.
      const supabase = createClient();
      await supabase.auth.getUser();

      setTimeout(() => {
        router.replace("/");
        router.refresh();
      }, 1500);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al cambiar la contraseña."
      );
    } finally {
      setCargando(false);
    }
  };

  const cerrarSesion = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-5">
      <section className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

        <div className="flex flex-col items-center border-b border-slate-100 px-6 py-8 text-center">
          <div className="mb-4 rounded-2xl bg-teal-50 p-4 text-teal-600">
            <ShieldCheck size={32} />
          </div>

          <h1 className="text-2xl font-bold text-slate-800">
            Cambia tu contraseña
          </h1>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            Por seguridad, debes establecer una contraseña personal
            antes de acceder al sistema.
          </p>
        </div>

        <form onSubmit={cambiarPassword} className="space-y-5 p-6">

          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Nueva contraseña
            </label>

            <div className="relative">
              <LockKeyhole
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type={mostrarPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 8 caracteres"
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
                required
                disabled={cargando}
                className="campo w-full pl-10 pr-12"
              />

              <button
                type="button"
                onClick={() => setMostrarPassword(!mostrarPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label={
                  mostrarPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                }
              >
                {mostrarPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Confirmar nueva contraseña
            </label>

            <input
              type={mostrarPassword ? "text" : "password"}
              value={confirmarPassword}
              onChange={(e) => setConfirmarPassword(e.target.value)}
              placeholder="Repite tu nueva contraseña"
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              required
              disabled={cargando}
              className="campo w-full"
            />
          </div>

          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-semibold text-slate-600">
              Recomendaciones de seguridad
            </p>
            <ul className="mt-2 space-y-1 text-xs text-slate-500">
              <li>• Utiliza al menos 8 caracteres.</li>
              <li>• Combina letras, números y símbolos.</li>
              <li>• Evita utilizar contraseñas de otras cuentas.</li>
            </ul>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {exito && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
              <CheckCircle2 size={18} />
              {exito}
            </div>
          )}

          <button
            type="submit"
            disabled={cargando}
            className="btn btn-primario w-full"
          >
            {cargando ? (
              <>
                <LoaderCircle size={18} className="animate-spin" />
                Actualizando contraseña...
              </>
            ) : (
              <>
                <ShieldCheck size={18} />
                Guardar nueva contraseña
              </>
            )}
          </button>

          <button
            type="button"
            onClick={cerrarSesion}
            disabled={cargando}
            className="flex w-full items-center justify-center gap-2 py-2 text-sm font-medium text-slate-500 transition hover:text-slate-800 disabled:opacity-50"
          >
            <LogOut size={16} />
            Cerrar sesión
          </button>
        </form>
      </section>
    </main>
  );
}

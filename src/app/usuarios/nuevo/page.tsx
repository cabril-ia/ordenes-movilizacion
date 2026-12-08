"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  UserPlus,
  Mail,
  UserRound,
  ShieldCheck,
  LoaderCircle,
  Info,
  LockKeyhole,
  Eye,
  EyeOff,
} from "lucide-react";

type Rol = "administrador" | "operador";

export default function NuevoUsuarioPage() {
  const router = useRouter();
  const [verificandoAcceso, setVerificandoAcceso] = useState(true);

  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [rol, setRol] = useState<Rol>("operador");
  const [password, setPassword] = useState("");
  const [confirmarPassword, setConfirmarPassword] = useState("");
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");

  useEffect(() => {
    async function verificarAcceso() {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("rol, activo")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError || !profile || !profile.activo) {
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      if (profile.rol !== "administrador") {
        router.replace("/");
        return;
      }

      setVerificandoAcceso(false);
    }

    void verificarAcceso();
  }, [router]);

  const crearUsuario = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setError("");
    setExito("");

    if (nombre.trim().length < 2) {
      setError("Ingresa un nombre válido.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Ingresa un correo electrónico válido.");
      return;
    }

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
      const response = await fetch("/api/usuarios", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          nombre: nombre.trim(),
          email: email.trim(),
          rol,
          password,
        }),
      });

      const resultado = await response.json();

      if (!response.ok) {
        throw new Error(
          resultado.error || "No se pudo crear el usuario."
        );
      }

      setExito(
        "Usuario creado correctamente. Ya puedes encontrarlo en el listado."
      );

      setNombre("");
      setEmail("");
      setRol("operador");
      setPassword("");
      setConfirmarPassword("");

      setTimeout(() => {
        router.push("/usuarios");
        router.refresh();
      }, 2000);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al crear el usuario."
      );
    } finally {
      setCargando(false);
    }
  };

  if (verificandoAcceso) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-teal-600 border-t-transparent" />
          <p className="text-sm font-medium text-slate-500">
            Verificando permisos...
          </p>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mx-auto max-w-4xl space-y-4">
        <Breadcrumbs />

        {/* Encabezado compacto */}
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-800 md:text-2xl">
              Registrar nuevo usuario
            </h1>
            <p className="text-xs text-slate-500">
              Crea una cuenta y configura sus permisos de acceso.
            </p>
          </div>
        </div>

        {/* Formulario compacto */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-2.5 border-b border-slate-100 px-5 py-3.5">
            <div className="rounded-lg bg-teal-50 p-2 text-teal-600">
              <UserPlus size={18} />
            </div>

            <div>
              <h2 className="text-sm font-semibold text-slate-800">
                Información de la cuenta
              </h2>
              <p className="text-xs text-slate-500">
                Completa los datos del nuevo usuario.
              </p>
            </div>
          </div>

          <form onSubmit={crearUsuario} className="space-y-4 p-5">
            {/* Nombre y Correo en 2 columnas */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nombre completo
                </label>

                <div className="relative">
                  <UserRound
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    type="text"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Ej. Juan Pérez"
                    maxLength={100}
                    required
                    disabled={cargando}
                    className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-50"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Correo electrónico
                </label>

                <div className="relative">
                  <Mail
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="usuario@institucion.gob.ec"
                    maxLength={254}
                    required
                    disabled={cargando}
                    className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-50"
                  />
                </div>
              </div>
            </div>

            {/* Contraseña temporal en 2 columnas */}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <LockKeyhole size={15} className="text-teal-600" />
                  Contraseña temporal
                </h3>
                <span className="text-[11px] text-slate-500">
                  Entre 8 y 72 caracteres
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Contraseña
                  </label>

                  <div className="relative">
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
                      className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-3 pr-10 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-50"
                    />

                    <button
                      type="button"
                      onClick={() => setMostrarPassword(!mostrarPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      aria-label={
                        mostrarPassword
                          ? "Ocultar contraseña"
                          : "Mostrar contraseña"
                      }
                    >
                      {mostrarPassword ? (
                        <EyeOff size={16} />
                      ) : (
                        <Eye size={16} />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Confirmar contraseña
                  </label>

                  <input
                    type={mostrarPassword ? "text" : "password"}
                    value={confirmarPassword}
                    onChange={(e) => setConfirmarPassword(e.target.value)}
                    placeholder="Repite la contraseña"
                    minLength={8}
                    maxLength={72}
                    autoComplete="new-password"
                    required
                    disabled={cargando}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-50"
                  />
                </div>
              </div>
            </div>

            {/* Rol y Permisos */}
            <div className="grid gap-3 sm:grid-cols-12 sm:items-center">
              <div className="sm:col-span-5">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Rol del usuario
                </label>

                <div className="relative">
                  <ShieldCheck
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <select
                    value={rol}
                    onChange={(e) => setRol(e.target.value as Rol)}
                    disabled={cargando}
                    className="w-full appearance-none rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-50"
                  >
                    <option value="operador">Operador</option>
                    <option value="administrador">Administrador</option>
                  </select>
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 px-3.5 py-2.5 sm:col-span-7">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Permisos del rol
                </p>

                {rol === "administrador" ? (
                  <p className="mt-0.5 text-xs text-slate-600">
                    Acceso completo: gestiona usuarios, conductores, vehículos y
                    órdenes; puede aprobar órdenes.
                  </p>
                ) : (
                  <p className="mt-0.5 text-xs text-slate-600">
                    Crea y consulta sus órdenes; corrige borradores y órdenes
                    rechazadas.
                  </p>
                )}
              </div>
            </div>

            {/* Aviso compacto */}
            <div className="flex items-start gap-2.5 rounded-lg border border-blue-100 bg-blue-50 px-3.5 py-2.5">
              <Info size={16} className="mt-0.5 shrink-0 text-blue-600" />
              <p className="text-xs text-blue-800">
                La cuenta quedará habilitada y el usuario deberá cambiar esta
                contraseña temporal en su primer inicio de sesión. Entrégala por
                un medio seguro.
              </p>
            </div>

            {/* Mensajes */}
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {error}
              </div>
            )}

            {exito && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700">
                {exito}
              </div>
            )}

            {/* Botones */}
            <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-3.5 sm:flex-row sm:justify-end">
              <Link
                href="/usuarios"
                className="rounded-lg border border-slate-200 px-4 py-2 text-center text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                Cancelar
              </Link>

              <button
                type="submit"
                disabled={cargando}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-5 py-2 text-xs font-semibold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {cargando ? (
                  <>
                    <LoaderCircle size={15} className="animate-spin" />
                    Creando usuario...
                  </>
                ) : (
                  <>
                    <UserPlus size={15} />
                    Crear usuario
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
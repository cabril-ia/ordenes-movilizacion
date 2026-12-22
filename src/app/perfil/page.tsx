"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  CircleUserRound,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Save,
} from "lucide-react";

import Breadcrumbs from "@/components/Breadcrumbs";
import EmpezarLimpio from "@/components/EmpezarLimpio";
import {
  obtenerSesion,
  olvidarSesion,
  type SesionCliente,
} from "@/lib/sesion-cliente";

const SIN_DATOS = { actual: "", nueva: "", confirmar: "" };

const CAMPOS = [
  {
    nombre: "actual",
    etiqueta: "Contraseña actual",
    ayuda: "La que usas para entrar",
    autoComplete: "current-password",
    minimo: 1,
  },
  {
    nombre: "nueva",
    etiqueta: "Nueva contraseña",
    ayuda: "Mínimo 8 caracteres",
    autoComplete: "new-password",
    minimo: 8,
  },
  {
    nombre: "confirmar",
    etiqueta: "Confirmar nueva contraseña",
    ayuda: "Repite la nueva contraseña",
    autoComplete: "new-password",
    minimo: 8,
  },
] as const;

function ContenidoPerfil() {
  const router = useRouter();

  const [sesion, setSesion] = useState<SesionCliente | null>(null);
  const [datos, setDatos] = useState(SIN_DATOS);
  const [mostrar, setMostrar] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");
  // Demasiados intentos: el servidor ya cerró la sesión.
  const [bloqueado, setBloqueado] = useState(false);

  useEffect(() => {
    let activo = true;

    void obtenerSesion().then((actual) => {
      if (!activo) return;
      if (actual) setSesion(actual);
      else router.replace("/login");
    });

    return () => {
      activo = false;
    };
  }, [router]);

  const guardar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setExito("");

    if (datos.nueva !== datos.confirmar) {
      setError("Las contraseñas nuevas no coinciden.");
      return;
    }

    setGuardando(true);

    try {
      const respuesta = await fetch("/api/perfil/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actual: datos.actual, nueva: datos.nueva }),
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        setBloqueado(Boolean(resultado.bloqueado));
        throw new Error(resultado.error || "No se pudo cambiar la contraseña.");
      }

      setDatos(SIN_DATOS);
      setMostrar(false);
      setExito("Tu contraseña se cambió correctamente.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al cambiar la contraseña."
      );
    } finally {
      setGuardando(false);
    }
  };

  const irALogin = () => {
    olvidarSesion();
    router.replace("/login");
    router.refresh();
  };

  const informacion = [
    { etiqueta: "Nombre", valor: sesion?.nombre },
    { etiqueta: "Correo electrónico", valor: sesion?.email },
    {
      etiqueta: "Rol",
      valor: sesion
        ? sesion.rol === "administrador"
          ? "Administrador"
          : "Operador"
        : undefined,
    },
  ];

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <Breadcrumbs />

        {/* ENCABEZADO */}
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
            <CircleUserRound size={25} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-slate-900">Mi perfil</h1>
            <p className="text-sm text-slate-500">
              Consulta tus datos y cambia tu contraseña.
            </p>
          </div>
        </div>

        {/* DATOS */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-bold text-slate-800">Mis datos</h2>

          <dl className="mt-4 grid gap-4 sm:grid-cols-3">
            {informacion.map((dato) => (
              <div key={dato.etiqueta} className="min-w-0">
                <dt className="text-xs font-semibold text-slate-500">
                  {dato.etiqueta}
                </dt>
                <dd className="mt-1 break-words text-sm font-medium text-slate-800">
                  {dato.valor || "—"}
                </dd>
              </div>
            ))}
          </dl>

          <p className="mt-4 text-xs text-slate-500">
            Si algún dato está mal, pide a un administrador que lo corrija.
          </p>
        </section>

        {/* CONTRASEÑA */}
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-5">
            <h2 className="flex items-center gap-2 font-bold text-slate-800">
              <LockKeyhole size={18} className="text-teal-600" />
              Cambiar contraseña
            </h2>

            <button
              type="button"
              onClick={() => setMostrar(!mostrar)}
              className="flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-800"
            >
              {mostrar ? <EyeOff size={16} /> : <Eye size={16} />}
              {mostrar ? "Ocultar" : "Mostrar"}
            </button>
          </div>

          <form onSubmit={guardar} className="space-y-5 p-6">
            {/* Para que el navegador sepa de qué cuenta es la contraseña. */}
            <input
              type="text"
              name="username"
              autoComplete="username"
              value={sesion?.email ?? ""}
              readOnly
              hidden
            />

            {CAMPOS.map((campo) => (
              <div key={campo.nombre}>
                <label
                  htmlFor={`password-${campo.nombre}`}
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  {campo.etiqueta}
                </label>
                <input
                  id={`password-${campo.nombre}`}
                  type={mostrar ? "text" : "password"}
                  value={datos[campo.nombre]}
                  onChange={(e) =>
                    setDatos({ ...datos, [campo.nombre]: e.target.value })
                  }
                  placeholder={campo.ayuda}
                  autoComplete={campo.autoComplete}
                  minLength={campo.minimo}
                  maxLength={72}
                  required
                  disabled={guardando || bloqueado}
                  className="campo w-full sm:max-w-md"
                />
                {campo.nombre === "actual" && (
                  <p className="mt-2 text-xs text-slate-500">
                    ¿No la recuerdas? Pide a un administrador que la restablezca.
                  </p>
                )}
              </div>
            ))}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            {exito && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"
              >
                <CheckCircle2 size={18} className="shrink-0" />
                {exito}
              </div>
            )}

            {bloqueado ? (
              <button
                type="button"
                onClick={irALogin}
                className="btn btn-primario"
              >
                Ir al inicio de sesión
              </button>
            ) : (
              <button
                type="submit"
                disabled={guardando}
                className="btn btn-primario"
              >
                {guardando ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : (
                  <Save size={17} />
                )}
                {guardando ? "Guardando..." : "Cambiar contraseña"}
              </button>
            )}
          </form>
        </section>
      </div>
    </main>
  );
}

// Al salir se borra lo escrito: las contraseñas no quedan en memoria.
export default function PerfilPage() {
  return (
    <EmpezarLimpio>
      <ContenidoPerfil />
    </EmpezarLimpio>
  );
}

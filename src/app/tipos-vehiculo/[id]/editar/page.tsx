"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft,
  Save,
  Tags,
  Loader2,
  AlertCircle,
} from "lucide-react";
import Breadcrumbs from "@/components/Breadcrumbs";

type TipoVehiculo = {
  id: string;
  nombre: string;
  activo: boolean;
};

function EditarTipoVehiculoContenido() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;

  const [verificandoAcceso, setVerificandoAcceso] = useState(true);
  const [tipo, setTipo] = useState<TipoVehiculo | null>(null);
  const [nombre, setNombre] = useState("");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelado = false;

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

      if (!cancelado) {
        setVerificandoAcceso(false);
      }
    }

    void verificarAcceso();

    return () => {
      cancelado = true;
    };
  }, [router]);

  useEffect(() => {
    let cancelado = false;

    async function cargarTipo() {
      if (verificandoAcceso) {
        return;
      }

      try {
        setCargando(true);
        setError("");

        const respuesta = await fetch("/api/tipos-vehiculo", {
          cache: "no-store",
        });

        const datos = await respuesta.json();

        if (!respuesta.ok) {
          throw new Error(datos.error || "No se pudo consultar el registro.");
        }

        const tipoEncontrado = (datos.tipos ?? []).find(
          (item: TipoVehiculo) => item.id === id
        );

        if (!tipoEncontrado) {
          throw new Error("No se encontró el tipo de vehículo.");
        }

        if (!cancelado) {
          setTipo(tipoEncontrado);
          setNombre(tipoEncontrado.nombre);
        }
      } catch (err) {
        if (!cancelado) {
          setError(
            err instanceof Error
              ? err.message
              : "Ocurrió un error al cargar el registro."
          );
        }
      } finally {
        if (!cancelado) {
          setCargando(false);
        }
      }
    }

    void cargarTipo();

    return () => {
      cancelado = true;
    };
  }, [id, verificandoAcceso]);

  async function guardarCambios(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const nombreLimpio = nombre.trim().toUpperCase();

    if (nombreLimpio.length < 2) {
      setError("El nombre debe tener al menos 2 caracteres.");
      return;
    }

    try {
      setGuardando(true);

      const respuesta = await fetch(`/api/tipos-vehiculo/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          nombre: nombreLimpio,
        }),
      });

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudieron guardar los cambios.");
      }

      router.push("/tipos-vehiculo");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al actualizar el tipo."
      );
    } finally {
      setGuardando(false);
    }
  }

  if (verificandoAcceso) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <Loader2 size={32} className="animate-spin text-teal-600" />
          <p className="text-sm">Verificando permisos...</p>
        </div>
      </main>
    );
  }

  if (cargando) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <Loader2 size={32} className="animate-spin text-teal-600" />
          <p className="text-sm">Cargando información del tipo de vehículo...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <Breadcrumbs />

        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
            <Tags size={25} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Editar tipo de vehículo
            </h1>
            <p className="text-sm text-slate-500">
              Modifica la información del tipo seleccionado.
            </p>
          </div>
        </div>

        <form
          onSubmit={guardarCambios}
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="space-y-6 p-6">
            {error && (
              <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                <AlertCircle size={19} className="mt-0.5 shrink-0" />
                <p>{error}</p>
              </div>
            )}

            <div>
              <label
                htmlFor="nombre"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Nombre del tipo de vehículo
                <span className="ml-1 text-red-500">*</span>
              </label>

              <input
                id="nombre"
                type="text"
                value={nombre}
                onChange={(event) => setNombre(event.target.value)}
                placeholder="Ej. DOBLE CABINA"
                maxLength={100}
                required
                autoFocus
                disabled={guardando}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm uppercase text-slate-800 outline-none transition placeholder:normal-case placeholder:text-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-50"
              />

              <p className="mt-2 text-xs text-slate-500">
                El nombre se guardará en letras mayúsculas.
              </p>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4 sm:flex-row sm:justify-end">
            <Link
              href="/tipos-vehiculo"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
            >
              <ArrowLeft size={17} />
              Cancelar
            </Link>

            <button
              type="submit"
              disabled={guardando || !tipo || nombre.trim().length < 2}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {guardando ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  Guardando...
                </>
              ) : (
                <>
                  <Save size={17} />
                  Guardar cambios
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

export default function EditarTipoVehiculoPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-50">
          <div className="flex flex-col items-center gap-3 text-slate-500">
            <Loader2 size={32} className="animate-spin text-teal-600" />
            <p className="text-sm">Cargando página...</p>
          </div>
        </main>
      }
    >
      <EditarTipoVehiculoContenido />
    </Suspense>
  );
}
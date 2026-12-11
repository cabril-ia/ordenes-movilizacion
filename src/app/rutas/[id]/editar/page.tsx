"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft,
  Route,
  Save,
  Loader2,
  MapPin,
  Gauge,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

type Ruta = {
  id: string;
  nombre: string;
  kilometros: number;
  activo: boolean;
};

function EditarRutaContenido() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;
  const [verificandoAcceso, setVerificandoAcceso] = useState(true);

  const [ruta, setRuta] = useState<Ruta | null>(null);
  const [nombre, setNombre] = useState("");
  const [kilometros, setKilometros] = useState("");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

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

  useEffect(() => {
    let cancelado = false;

    async function cargarRuta() {
      if (verificandoAcceso) {
        return;
      }

      try {
        setCargando(true);
        setError("");

        const respuesta = await fetch("/api/rutas", {
          cache: "no-store",
        });

        const datos = await respuesta.json();

        if (!respuesta.ok) {
          throw new Error(datos.error || "No se pudieron consultar las rutas.");
        }

        const rutaEncontrada = (datos.rutas ?? []).find(
          (item: Ruta) => item.id === id
        );

        if (!rutaEncontrada) {
          throw new Error("No se encontró la ruta solicitada.");
        }

        if (!cancelado) {
          setRuta(rutaEncontrada);
          setNombre(rutaEncontrada.nombre);
          setKilometros(String(rutaEncontrada.kilometros));
        }
      } catch (err) {
        if (!cancelado) {
          setError(
            err instanceof Error
              ? err.message
              : "Ocurrió un error al cargar la ruta."
          );
        }
      } finally {
        if (!cancelado) {
          setCargando(false);
        }
      }
    }

    cargarRuta();

    return () => {
      cancelado = true;
    };
  }, [id, verificandoAcceso]);

  async function manejarEnvio(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const nombreLimpio = nombre.trim();
    const kilometrosNumero = Number(kilometros);

    if (nombreLimpio.length < 2) {
      setError("El nombre debe tener al menos 2 caracteres.");
      return;
    }

    if (
      !kilometros.trim() ||
      !Number.isFinite(kilometrosNumero) ||
      kilometrosNumero <= 0 ||
      kilometrosNumero > 100000
    ) {
      setError("Ingresa una cantidad de kilómetros válida y mayor que cero.");
      return;
    }

    try {
      setGuardando(true);

      const respuesta = await fetch(`/api/rutas/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          nombre: nombreLimpio,
          kilometros: kilometrosNumero,
        }),
      });

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo actualizar la ruta.");
      }

      router.push("/rutas");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al actualizar la ruta."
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
          <p className="text-sm">Cargando información de la ruta...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/rutas"
          className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-teal-700"
        >
          <ArrowLeft size={17} />
          Volver a rutas
        </Link>

        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
            <Route size={25} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Editar ruta
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Modifica el destino y los kilómetros del recorrido.
            </p>
          </div>
        </div>

        <form
          onSubmit={manejarEnvio}
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="space-y-6 p-6 sm:p-8">
            {error && (
              <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                <AlertCircle size={19} className="mt-0.5 shrink-0" />
                <p>{error}</p>
              </div>
            )}

            {ruta && (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Estado actual
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-slate-800">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        ruta.activo ? "bg-teal-500" : "bg-slate-400"
                      }`}
                    />
                    {ruta.activo ? "Activa" : "Inactiva"}
                  </p>
                </div>

                <span className="text-xs text-slate-400">
                  ID: {ruta.id.slice(0, 8)}
                </span>
              </div>
            )}

            <div>
              <label
                htmlFor="nombre"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Nombre del destino
                <span className="ml-1 text-red-500">*</span>
              </label>

              <div className="relative">
                <MapPin
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="nombre"
                  type="text"
                  value={nombre}
                  onChange={(event) => setNombre(event.target.value)}
                  placeholder="Nombre de la ruta"
                  maxLength={150}
                  required
                  disabled={guardando}
                  className="campo w-full pl-10 pr-4"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="kilometros"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Kilómetros totales
                <span className="ml-1 text-red-500">*</span>
              </label>

              <div className="relative">
                <Gauge
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="kilometros"
                  type="number"
                  value={kilometros}
                  onChange={(event) => setKilometros(event.target.value)}
                  placeholder="Ej. 5.00"
                  min="0.01"
                  max="100000"
                  step="0.01"
                  required
                  disabled={guardando}
                  className="campo w-full pl-10 pr-12"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-400">
                  km
                </span>
              </div>

              <div className="mt-3 rounded-xl border border-teal-100 bg-teal-50 p-4">
                <div className="flex items-start gap-2">
                  <CheckCircle2
                    size={18}
                    className="mt-0.5 shrink-0 text-teal-700"
                  />
                  <p className="text-xs leading-relaxed text-teal-800">
                    Los kilómetros representan el recorrido total de ida y
                    vuelta. Los cambios se aplicarán a las nuevas órdenes; las
                    órdenes anteriores conservan sus datos históricos.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50 px-6 py-5 sm:flex-row sm:justify-end sm:px-8">
            <Link
              href="/rutas"
              className="btn btn-secundario"
            >
              Cancelar
            </Link>

            <button
              type="submit"
              disabled={guardando || !ruta}
              className="btn btn-primario"
            >
              {guardando ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Guardando...
                </>
              ) : (
                <>
                  <Save size={18} />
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

export default function EditarRutaPage() {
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
      <EditarRutaContenido />
    </Suspense>
  );
}
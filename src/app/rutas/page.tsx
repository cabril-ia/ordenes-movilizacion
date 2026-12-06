"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  Plus,
  Search,
  Route,
  Pencil,
  Power,
  Loader2,
  RefreshCw,
  MapPin,
  Gauge,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowLeft,
} from "lucide-react";

type Ruta = {
  id: string;
  nombre: string;
  kilometros: number;
  activo: boolean;
  created_at: string;
};

type Rol = "administrador" | "operador";

export default function RutasPage() {
  const router = useRouter();
  const [verificandoAcceso, setVerificandoAcceso] = useState(true);

  const [rutas, setRutas] = useState<Ruta[]>([]);
  const [rol, setRol] = useState<Rol | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todas");
  const [cargando, setCargando] = useState(true);
  const [procesandoId, setProcesandoId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  const cargarRutas = useCallback(async () => {
    try {
      setCargando(true);
      setError("");

      const respuesta = await fetch("/api/rutas", {
        cache: "no-store",
      });

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudieron cargar las rutas.");
      }

      setRutas(datos.rutas ?? []);
      setRol(datos.rol ?? null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al consultar las rutas."
      );
    } finally {
      setCargando(false);
    }
  }, []);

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
      await cargarRutas();
    }

    void verificarAcceso();
  }, [router, cargarRutas]);

  const rutasFiltradas = useMemo(() => {
    return rutas.filter((ruta) => {
      const coincideBusqueda = ruta.nombre
        .toLowerCase()
        .includes(busqueda.toLowerCase().trim());

      const coincideEstado =
        filtroEstado === "todas" ||
        (filtroEstado === "activas" && ruta.activo) ||
        (filtroEstado === "inactivas" && !ruta.activo);

      return coincideBusqueda && coincideEstado;
    });
  }, [rutas, busqueda, filtroEstado]);

  const estadisticas = useMemo(
    () => ({
      total: rutas.length,
      activas: rutas.filter((ruta) => ruta.activo).length,
      inactivas: rutas.filter((ruta) => !ruta.activo).length,
    }),
    [rutas]
  );

  async function cambiarEstado(ruta: Ruta) {
    const nuevoEstado = !ruta.activo;

    const confirmado = window.confirm(
      nuevoEstado
        ? `¿Deseas activar la ruta "${ruta.nombre}"?`
        : `¿Deseas desactivar la ruta "${ruta.nombre}"?`
    );

    if (!confirmado) return;

    try {
      setProcesandoId(ruta.id);
      setError("");
      setMensaje("");

      const respuesta = await fetch(`/api/rutas/${ruta.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ activo: nuevoEstado }),
      });

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo cambiar el estado.");
      }

      setMensaje(datos.mensaje || "Estado actualizado correctamente.");
      await cargarRutas();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al cambiar el estado."
      );
    } finally {
      setProcesandoId(null);
    }
  }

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
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <Breadcrumbs />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>

            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
                <Route size={25} />
              </div>

              <div>
                <h1 className="text-2xl font-bold text-slate-900">
                  Gestión de rutas
                </h1>
                <p className="text-sm text-slate-500">
                  Administra los destinos y sus kilómetros de recorrido.
                </p>
              </div>
            </div>
          </div>

          {rol === "administrador" && (
            <Link
              href="/rutas/nueva"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
            >
              <Plus size={18} />
              Nueva ruta
            </Link>
          )}
        </div>

        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {mensaje && (
          <div className="flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-800">
            <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
            <p>{mensaje}</p>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">Total de rutas</p>
              <Route className="text-slate-400" size={21} />
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900">
              {estadisticas.total}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">Rutas activas</p>
              <CheckCircle2 className="text-teal-600" size={21} />
            </div>
            <p className="mt-3 text-3xl font-bold text-teal-700">
              {estadisticas.activas}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">Rutas inactivas</p>
              <XCircle className="text-slate-400" size={21} />
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-500">
              {estadisticas.inactivas}
            </p>
          </div>
        </div>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="font-semibold text-slate-900">
                  Rutas registradas
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Consulta los destinos y kilómetros configurados.
                </p>
              </div>

              <button
                type="button"
                onClick={cargarRutas}
                disabled={cargando}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw
                  size={16}
                  className={cargando ? "animate-spin" : ""}
                />
                Actualizar
              </button>
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar ruta por nombre..."
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                />
              </div>

              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              >
                <option value="todas">Todos los estados</option>
                <option value="activas">Activas</option>
                {rol === "administrador" && (
                  <option value="inactivas">Inactivas</option>
                )}
              </select>
            </div>
          </div>

          {cargando ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-500">
              <Loader2 size={30} className="animate-spin text-teal-600" />
              <p className="mt-3 text-sm">Cargando rutas...</p>
            </div>
          ) : rutasFiltradas.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <MapPin size={25} />
              </div>
              <h3 className="mt-4 font-semibold text-slate-800">
                No se encontraron rutas
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {busqueda
                  ? "Prueba con otro nombre o cambia los filtros."
                  : "Todavía no hay rutas para mostrar."}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-175 text-left">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-6 py-4 font-semibold">Ruta / destino</th>
                      <th className="px-6 py-4 font-semibold">Kilómetros</th>
                      <th className="px-6 py-4 font-semibold">Estado</th>
                      {rol === "administrador" && (
                        <th className="px-6 py-4 text-right font-semibold">
                          Acciones
                        </th>
                      )}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {rutasFiltradas.map((ruta) => (
                      <tr
                        key={ruta.id}
                        className="transition hover:bg-slate-50/70"
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                              <MapPin size={19} />
                            </div>
                            <div>
                              <p className="font-semibold text-slate-800">
                                {ruta.nombre}
                              </p>
                              <p className="text-xs text-slate-400">
                                ID: {ruta.id.slice(0, 8)}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
                            <Gauge size={17} className="text-slate-400" />
                            {Number(ruta.kilometros).toFixed(2)} km
                          </div>
                          <p className="mt-1 text-xs text-slate-400">
                            Recorrido total (ida y vuelta)
                          </p>
                        </td>

                        <td className="px-6 py-4">
                          {ruta.activo ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700">
                              <CheckCircle2 size={14} />
                              Activa
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                              <XCircle size={14} />
                              Inactiva
                            </span>
                          )}
                        </td>

                        {rol === "administrador" && (
                          <td className="px-6 py-4">
                            <div className="flex items-center justify-end gap-2">
                              <Link
                                href={`/rutas/${ruta.id}/editar`}
                                title="Editar ruta"
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700"
                              >
                                <Pencil size={16} />
                              </Link>

                              <button
                                type="button"
                                onClick={() => cambiarEstado(ruta)}
                                disabled={procesandoId === ruta.id}
                                title={
                                  ruta.activo ? "Desactivar ruta" : "Activar ruta"
                                }
                                className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition disabled:opacity-50 ${
                                  ruta.activo
                                    ? "border-red-200 text-red-600 hover:bg-red-50"
                                    : "border-teal-200 text-teal-700 hover:bg-teal-50"
                                }`}
                              >
                                {procesandoId === ruta.id ? (
                                  <Loader2 size={16} className="animate-spin" />
                                ) : (
                                  <Power size={16} />
                                )}
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="border-t border-slate-100 px-6 py-4 text-xs text-slate-500">
                Mostrando {rutasFiltradas.length} de {rutas.length} rutas
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
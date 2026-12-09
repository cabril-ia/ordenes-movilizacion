
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Breadcrumbs from "@/components/Breadcrumbs";
import {
  Tags,
  Plus,
  Search,
  Pencil,
  Power,
  Loader2,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertCircle,
} from "lucide-react";

type TipoVehiculo = {
  id: string;
  nombre: string;
  activo: boolean;
  created_at: string;
};

export default function TiposVehiculoPage() {
  const router = useRouter();

  const [verificandoAcceso, setVerificandoAcceso] = useState(true);
  const [tipos, setTipos] = useState<TipoVehiculo[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todas");
  const [cargando, setCargando] = useState(true);
  const [procesandoId, setProcesandoId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  const cargarTipos = useCallback(async () => {
    try {
      setCargando(true);
      setError("");

      const respuesta = await fetch("/api/tipos-vehiculo", {
        cache: "no-store",
      });

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          datos.error || "No se pudieron cargar los tipos de vehículos."
        );
      }

      setTipos(datos.tipos ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al consultar los tipos de vehículos."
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

      const { data: perfil, error: perfilError } = await supabase
        .from("profiles")
        .select("rol, activo")
        .eq("id", user.id)
        .maybeSingle();

      if (perfilError || !perfil || !perfil.activo) {
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      if (perfil.rol !== "administrador") {
        router.replace("/");
        return;
      }

      setVerificandoAcceso(false);
      await cargarTipos();
    }

    void verificarAcceso();
  }, [router, cargarTipos]);

  const tiposFiltrados = useMemo(() => {
    return tipos.filter((tipo) => {
      const coincideBusqueda = tipo.nombre
        .toLowerCase()
        .includes(busqueda.toLowerCase().trim());

      const coincideEstado =
        filtroEstado === "todas" ||
        (filtroEstado === "activas" && tipo.activo) ||
        (filtroEstado === "inactivas" && !tipo.activo);

      return coincideBusqueda && coincideEstado;
    });
  }, [tipos, busqueda, filtroEstado]);

  const estadisticas = useMemo(
    () => ({
      total: tipos.length,
      activas: tipos.filter((tipo) => tipo.activo).length,
      inactivas: tipos.filter((tipo) => !tipo.activo).length,
    }),
    [tipos]
  );

  async function cambiarEstado(tipo: TipoVehiculo) {
    const nuevoEstado = !tipo.activo;

    const confirmado = window.confirm(
      nuevoEstado
        ? `¿Deseas activar el tipo de vehículo "${tipo.nombre}"?`
        : `¿Deseas desactivar el tipo de vehículo "${tipo.nombre}"?`
    );

    if (!confirmado) return;

    try {
      setProcesandoId(tipo.id);
      setError("");
      setMensaje("");

      const respuesta = await fetch(
        `/api/tipos-vehiculo/${tipo.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ activo: nuevoEstado }),
        }
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo cambiar el estado.");
      }

      setMensaje(datos.mensaje || "Estado actualizado correctamente.");
      await cargarTipos();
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
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
              <Tags size={25} />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Tipos de vehículos
              </h1>
              <p className="text-sm text-slate-500">
                Administra los tipos de vehículos institucionales.
              </p>
            </div>
          </div>

          <Link
            href="/tipos-vehiculo/nuevo"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
          >
            <Plus size={18} />
            Nuevo tipo
          </Link>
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
              <p className="text-sm font-medium text-slate-500">
                Total de tipos
              </p>
              <Tags className="text-slate-400" size={21} />
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900">
              {estadisticas.total}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Tipos activos
              </p>
              <CheckCircle2 className="text-teal-600" size={21} />
            </div>
            <p className="mt-3 text-3xl font-bold text-teal-700">
              {estadisticas.activas}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Tipos inactivos
              </p>
              <XCircle className="text-slate-400" size={21} />
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-500">
              {estadisticas.inactivas}
            </p>
          </div>
        </div>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold text-slate-900">
                  Tipos registrados
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Consulta y administra los tipos disponibles.
                </p>
              </div>

              <button
                type="button"
                onClick={cargarTipos}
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
                  placeholder="Buscar tipo de vehículo..."
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                />
              </div>

              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              >
                <option value="todas">Todos los estados</option>
                <option value="activas">Activos</option>
                <option value="inactivas">Inactivos</option>
              </select>
            </div>
          </div>

          {cargando ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-500">
              <Loader2 size={30} className="animate-spin text-teal-600" />
              <p className="mt-3 text-sm">
                Cargando tipos de vehículos...
              </p>
            </div>
          ) : tiposFiltrados.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <Tags size={25} />
              </div>
              <h3 className="mt-4 font-semibold text-slate-800">
                No se encontraron tipos de vehículos
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {busqueda
                  ? "Prueba con otro nombre o cambia los filtros."
                  : "Todavía no hay tipos registrados."}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-6 py-4 font-semibold">
                        Tipo de vehículo
                      </th>
                      <th className="px-6 py-4 font-semibold">Fecha de registro</th>
                      <th className="px-6 py-4 font-semibold">Estado</th>
                      <th className="px-6 py-4 text-right font-semibold">
                        Acciones
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {tiposFiltrados.map((tipo) => (
                      <tr
                        key={tipo.id}
                        className="transition hover:bg-slate-50/70"
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                              <Tags size={19} />
                            </div>
                            <div>
                              <p className="font-semibold text-slate-800">
                                {tipo.nombre}
                              </p>
                              <p className="text-xs text-slate-400">
                                ID: {tipo.id.slice(0, 8)}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-4 text-sm text-slate-600">
                          {tipo.created_at
                            ? new Date(tipo.created_at).toLocaleDateString(
                                "es-EC",
                                {
                                  day: "2-digit",
                                  month: "2-digit",
                                  year: "numeric",
                                }
                              )
                            : "—"}
                        </td>

                        <td className="px-6 py-4">
                          {tipo.activo ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700">
                              <CheckCircle2 size={14} />
                              Activo
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                              <XCircle size={14} />
                              Inactivo
                            </span>
                          )}
                        </td>

                        <td className="px-6 py-4">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              href={`/tipos-vehiculo/${tipo.id}/editar`}
                              title="Editar tipo"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700"
                            >
                              <Pencil size={16} />
                            </Link>

                            <button
                              type="button"
                              onClick={() => cambiarEstado(tipo)}
                              disabled={procesandoId === tipo.id}
                              title={
                                tipo.activo
                                  ? "Desactivar tipo"
                                  : "Activar tipo"
                              }
                              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition disabled:opacity-50 ${
                                tipo.activo
                                  ? "border-red-200 text-red-600 hover:bg-red-50"
                                  : "border-teal-200 text-teal-700 hover:bg-teal-50"
                              }`}
                            >
                              {procesandoId === tipo.id ? (
                                <Loader2
                                  size={16}
                                  className="animate-spin"
                                />
                              ) : (
                                <Power size={16} />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="border-t border-slate-100 px-6 py-4 text-xs text-slate-500">
                Mostrando {tiposFiltrados.length} de {tipos.length} tipos
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

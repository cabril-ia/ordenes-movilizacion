"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import { useConfirmar } from "@/components/ConfirmDialog";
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
  const [filtroEstado, setFiltroEstado] = useState("activas");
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

  const pedirConfirmacion = useConfirmar();

  async function cambiarEstado(ruta: Ruta) {
    const nuevoEstado = !ruta.activo;

    const confirmado = await pedirConfirmacion(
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

  const resumen = [
    {
      titulo: "Total de rutas",
      valor: estadisticas.total,
      icono: Route,
      color: "text-teal-600",
    },
    {
      titulo: "Rutas activas",
      valor: estadisticas.activas,
      icono: CheckCircle2,
      color: "text-emerald-600",
    },
    {
      titulo: "Rutas inactivas",
      valor: estadisticas.inactivas,
      icono: XCircle,
      color: "text-slate-400",
    },
  ];

  const claseAccion =
    "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700";

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <Breadcrumbs />

        {/* ENCABEZADO */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
              <Route size={25} />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Rutas
              </h1>
              <p className="text-sm text-slate-500">
                Administra los destinos y sus kilómetros de recorrido.
              </p>
            </div>
          </div>

          {rol === "administrador" && (
            <Link href="/rutas/nueva" className="btn btn-primario">
            <Plus size={18} />
            Nueva ruta
          </Link>
          )}
        </div>

        {/* MENSAJES */}
        {error && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <div className="flex items-start gap-3">
              <XCircle size={19} className="mt-0.5 shrink-0" />
              <p>{error}</p>
            </div>
          </div>
        )}

        {mensaje && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            <div className="flex items-start gap-3">
              <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
              <p>{mensaje}</p>
            </div>
          </div>
        )}

        {/* RESUMEN */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {resumen.map((tarjeta) => {
            const Icono = tarjeta.icono;

            return (
              <div
                key={tarjeta.titulo}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-slate-500">
                    {tarjeta.titulo}
                  </p>
                  <Icono className={`shrink-0 ${tarjeta.color}`} size={21} />
                </div>
                <p className="mt-3 text-3xl font-bold text-slate-900">
                  {cargando ? "—" : tarjeta.valor}
                </p>
              </div>
            );
          })}
        </div>

        {/* LISTADO */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
                className="btn btn-secundario"
              >
                <RefreshCw
                  size={16}
                  className={cargando ? "animate-spin" : ""}
                />
                Actualizar
              </button>
            </div>

            <div className="relative mt-5">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar ruta por nombre..."
                className="campo w-full pl-10 pr-4"
              />
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {[
                { valor: "activas", etiqueta: "Activas", total: estadisticas.activas },
                { valor: "inactivas", etiqueta: "Inactivas", total: estadisticas.inactivas },
                { valor: "todas", etiqueta: "Todas", total: estadisticas.total },
              ].map((opcion) => {
                const activo = filtroEstado === opcion.valor;

                return (
                  <button
                    key={opcion.valor}
                    type="button"
                    onClick={() => setFiltroEstado(opcion.valor as string)}
                    aria-pressed={activo}
                    className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
                      activo
                        ? "bg-teal-700 text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {opcion.etiqueta}
                    <span
                      className={`rounded-full px-1.5 text-xs ${
                        activo
                          ? "bg-white/20 text-white"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {opcion.total}
                    </span>
                  </button>
                );
              })}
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
                <Route size={25} />
              </div>
              <h3 className="mt-4 font-semibold text-slate-800">
                No se encontraron rutas
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {busqueda || filtroEstado !== "todas"
                  ? "Prueba con otra búsqueda o cambia el filtro."
                  : "Todavía no hay rutas registradas."}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="tabla min-w-150">
                  <thead>
                    <tr>
                      <th>Ruta / destino</th>
                      <th>Kilómetros</th>
                      {rol === "administrador" && (
                        <th className="text-right">Acciones</th>
                      )}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {rutasFiltradas.map((ruta) => (
                      <tr
                        key={ruta.id}
                        className="transition hover:bg-slate-50/70"
                      >
                        {/* RUTA */}
                        <td>
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                              <MapPin size={19} />
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-800">
                                {ruta.nombre}
                              </p>
                              <p className="text-xs text-slate-400">
                                ID: {ruta.id.slice(0, 8)}
                              </p>
                              <span
                                className={`badge mt-1 px-2 py-0.5 font-medium ${
                                  ruta.activo
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {ruta.activo ? "Activa" : "Inactiva"}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* KILÓMETROS */}
                        <td>
                          <div className="flex items-center gap-2 font-medium text-slate-800">
                            <Gauge size={17} className="text-slate-400" />
                            {Number(ruta.kilometros).toFixed(2)} km
                          </div>
                          <p className="mt-0.5 text-xs text-slate-400">
                            Recorrido total (ida y vuelta)
                          </p>
                        </td>

                        {/* ACCIONES */}
                        {rol === "administrador" && (
                          <td>
                            <div className="flex items-center justify-end gap-2">
                              <Link
                                href={`/rutas/${ruta.id}/editar`}
                                title="Editar ruta"
                                className={claseAccion}
                              >
                                <Pencil size={16} />
                              </Link>

                              <button
                                type="button"
                                onClick={() => cambiarEstado(ruta)}
                                disabled={procesandoId === ruta.id}
                                title={ruta.activo ? "Desactivar ruta" : "Activar ruta"}
                                className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                  ruta.activo
                                    ? "border-slate-200 text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                    : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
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

              <div className="flex flex-col gap-1 border-t border-slate-100 px-6 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
                <span>
                  Mostrando {rutasFiltradas.length} de {rutas.length} rutas
                </span>
              </div>
            </>
          )}
        </section>
      </div>

    </main>
  );
}

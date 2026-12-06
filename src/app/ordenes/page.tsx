"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Eye,
  ClipboardList,
  CheckCircle2,
  Clock3,
  XCircle,
  Loader2,
  FileText,
  CarFront,
  CalendarDays,
  MapPin,
  Trash2,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import Breadcrumbs from "@/components/Breadcrumbs";

type EstadoOrden =
  | "borrador"
  | "pendiente"
  | "aprobada"
  | "rechazada"
  | "anulada";

type Orden = {
  id: string;
  numero_orden: number;
  fecha: string;
  tarjeta: string | null;
  unidad_administrativa: string;
  conductor_id: string;
  vehiculo_id: string;
  cedula_conductor: string;
  nombre_conductor: string;
  puesto_conductor: string;
  placa_vehiculo: string;
  registro_vehiculo: string;
  hora_salida: string;
  hora_llegada: string | null;
  kilometraje_salida: number;
  kilometraje_llegada: number | null;
  destino: string;
  observaciones: string | null;
  estado: EstadoOrden;
  creado_por: string;
  aprobado_por: string | null;
  aprobado_at: string | null;
  motivo_rechazo: string | null;
  motivo_anulacion: string | null;
  created_at: string;
  updated_at: string;
};

type Rol = "administrador" | "operador";

const estados: {
  valor: EstadoOrden | "todas";
  etiqueta: string;
}[] = [
  { valor: "todas", etiqueta: "Todos los estados" },
  { valor: "borrador", etiqueta: "Borrador" },
  { valor: "pendiente", etiqueta: "Pendiente" },
  { valor: "aprobada", etiqueta: "Aprobada" },
  { valor: "rechazada", etiqueta: "Rechazada" },
  { valor: "anulada", etiqueta: "Anulada" },
];

const aparienciaEstado: Record<
  EstadoOrden,
  { etiqueta: string; clases: string; punto: string }
> = {
  borrador: {
    etiqueta: "Borrador",
    clases: "bg-slate-100 text-slate-700",
    punto: "bg-slate-500",
  },
  pendiente: {
    etiqueta: "Pendiente",
    clases: "bg-amber-50 text-amber-700",
    punto: "bg-amber-500",
  },
  aprobada: {
    etiqueta: "Aprobada",
    clases: "bg-emerald-50 text-emerald-700",
    punto: "bg-emerald-500",
  },
  rechazada: {
    etiqueta: "Rechazada",
    clases: "bg-red-50 text-red-700",
    punto: "bg-red-500",
  },
  anulada: {
    etiqueta: "Anulada",
    clases: "bg-slate-200 text-slate-600",
    punto: "bg-slate-500",
  },
};

export default function OrdenesPage() {
  const router = useRouter();
  const [ordenes, setOrdenes] = useState<Orden[]>([]);
  const [rol, setRol] = useState<Rol | null>(null);
  const [usuarioId, setUsuarioId] = useState<string | null>(null);

  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<
    EstadoOrden | "todas"
  >("todas");

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [ordenParaAnular, setOrdenParaAnular] = useState<Orden | null>(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState("");
  const [anulando, setAnulando] = useState(false);

  const cargarOrdenes = useCallback(async () => {
    setCargando(true);
    setError("");

    try {
      const supabase = createClient();

      // Verificar sesión
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      // Verificar perfil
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

      // Validar roles autorizados
      if (perfil.rol !== "administrador" && perfil.rol !== "operador") {
        router.replace("/");
        return;
      }

      setUsuarioId(user.id);
      setRol(perfil.rol as Rol);

      // Consultar órdenes
      const respuesta = await fetch("/api/ordenes", {
        cache: "no-store",
      });

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          datos.error || "No se pudieron cargar las órdenes."
        );
      }

      setOrdenes(datos.data ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al cargar las órdenes."
      );
    } finally {
      setCargando(false);
    }
  }, [router]);

  useEffect(() => {
    void cargarOrdenes();
  }, [cargarOrdenes]);

  const ordenesFiltradas = useMemo(() => {
    const termino = busqueda.toLowerCase().trim();

    return ordenes.filter((orden) => {
      const coincideBusqueda =
        !termino ||
        String(orden.numero_orden).includes(termino) ||
        orden.nombre_conductor.toLowerCase().includes(termino) ||
        orden.cedula_conductor.includes(termino) ||
        orden.placa_vehiculo.toLowerCase().includes(termino) ||
        orden.destino.toLowerCase().includes(termino);

      const coincideEstado =
        filtroEstado === "todas" || orden.estado === filtroEstado;

      return coincideBusqueda && coincideEstado;
    });
  }, [ordenes, busqueda, filtroEstado]);

  const totalOrdenes = ordenes.length;

  const borradores = ordenes.filter(
    (orden) => orden.estado === "borrador"
  ).length;

  const pendientes = ordenes.filter(
    (orden) => orden.estado === "pendiente"
  ).length;

  const aprobadas = ordenes.filter(
    (orden) => orden.estado === "aprobada"
  ).length;

  const rechazadas = ordenes.filter(
    (orden) => orden.estado === "rechazada"
  ).length;

  const anuladas = ordenes.filter(
    (orden) => orden.estado === "anulada"
  ).length;

  function obtenerIniciales(nombre: string) {
    const palabras = nombre.trim().split(/\s+/).filter(Boolean);

    if (palabras.length === 0) return "--";

    const primerNombre = palabras[0];

    // En nombres de cuatro o más palabras se toma
    // la primera palabra y el primer apellido (tercera palabra).
    const primerApellido =
      palabras.length >= 4 ? palabras[2] : palabras[1];

    if (!primerApellido) {
      return primerNombre.charAt(0).toUpperCase();
    }

    return (
      primerNombre.charAt(0) + primerApellido.charAt(0)
    ).toUpperCase();
  }

  function formatoFecha(fecha: string) {
    const [anio, mes, dia] = fecha.split("-");

    if (!anio || !mes || !dia) return fecha;

    return `${dia}/${mes}/${anio}`;
  }

  function formatoHora(hora: string | null) {
    if (!hora) return "—";
    return hora.slice(0, 5);
  }

  function puedeEditar(orden: Orden) {
    // El administrador puede editar borradores,
    // órdenes pendientes y órdenes rechazadas.
    if (rol === "administrador") {
      return (
        orden.estado === "borrador" ||
        orden.estado === "pendiente" ||
        orden.estado === "rechazada"
      );
    }

    // El operador solamente puede editar sus propias
    // órdenes en estado borrador o rechazado.
    if (rol === "operador") {
      return (
        orden.creado_por === usuarioId &&
        (orden.estado === "borrador" || orden.estado === "rechazada")
      );
    }

    return false;
  }

  function puedeCrear() {
    return rol === "administrador" || rol === "operador";
  }

  async function confirmarAnulacion() {
    if (!ordenParaAnular) return;

    const motivo = motivoAnulacion.trim();

    if (motivo.length < 3) {
      setError("Debes escribir un motivo de anulación de al menos 3 caracteres.");
      return;
    }

    setAnulando(true);
    setError("");
    setMensaje("");

    try {
      const respuesta = await fetch(
        `/api/ordenes/${ordenParaAnular.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            accion: "anular",
            motivo,
          }),
        }
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo anular la orden.");
      }

      setMensaje(datos.mensaje || "Orden anulada correctamente.");
      setOrdenParaAnular(null);
      setMotivoAnulacion("");

      await cargarOrdenes();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al anular la orden."
      );
    } finally {
      setAnulando(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* MIGAS DE PAN Y ENCABEZADO */}
        <div>
          <Breadcrumbs />

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="mb-2 flex items-center gap-2 text-sm font-medium text-teal-700">
                <ClipboardList size={17} />
                Gestión de transporte
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Órdenes de movilización
              </h1>

              <p className="mt-1 text-sm text-slate-500">
                Consulta y administra las órdenes de movilización institucionales.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => void cargarOrdenes()}
                disabled={cargando}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
              >
                <RefreshCw
                  size={16}
                  className={cargando ? "animate-spin" : ""}
                />
                Actualizar
              </button>

              {puedeCrear() && (
                <Link
                  href="/ordenes/nueva"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800"
                >
                  <Plus size={18} />
                  Nueva orden
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* MENSAJES */}
        {error && (
          <div className="flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <XCircle size={19} className="shrink-0" />
            {error}
          </div>
        )}

        {mensaje && (
          <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            <CheckCircle2 size={19} className="shrink-0" />
            {mensaje}
          </div>
        )}

        {/* ESTADÍSTICAS */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Total de órdenes
              </p>
              <div className="rounded-lg bg-blue-50 p-2 text-blue-700">
                <FileText size={20} />
              </div>
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900">
              {totalOrdenes}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Pendientes de aprobación
              </p>
              <div className="rounded-lg bg-amber-50 p-2 text-amber-700">
                <Clock3 size={20} />
              </div>
            </div>
            <p className="mt-3 text-3xl font-bold text-amber-600">
              {pendientes}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Órdenes aprobadas
              </p>
              <div className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
                <CheckCircle2 size={20} />
              </div>
            </div>
            <p className="mt-3 text-3xl font-bold text-emerald-700">
              {aprobadas}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Órdenes rechazadas
              </p>
              <div className="rounded-lg bg-red-50 p-2 text-red-700">
                <XCircle size={20} />
              </div>
            </div>
            <p className="mt-3 text-3xl font-bold text-red-700">
              {rechazadas}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Órdenes Anuladas
              </p>
              <div className="rounded-lg bg-red-50 p-2 text-red-700">
                <XCircle size={20} />
              </div>
            </div>
            <p className="mt-3 text-3xl font-bold text-red-700">
              {anuladas}
            </p>
          </div>
        </div>

        {/* LISTADO */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="font-semibold text-slate-900">
                Listado de órdenes
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Consulta las órdenes y revisa su estado actual.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative w-full sm:w-72">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar orden, conductor, placa..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />
              </div>

              <select
                value={filtroEstado}
                onChange={(e) =>
                  setFiltroEstado(e.target.value as EstadoOrden | "todas")
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100 sm:w-52"
              >
                {estados.map((estado) => (
                  <option key={estado.valor} value={estado.valor}>
                    {estado.etiqueta}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-287.5 text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-4 font-semibold">N.º de orden</th>
                  <th className="px-5 py-4 font-semibold">Tarjeta</th>
                  <th className="px-5 py-4 font-semibold">Conductor</th>
                  <th className="px-5 py-4 font-semibold">Vehículo</th>
                  <th className="px-5 py-4 font-semibold">Fecha y salida</th>
                  <th className="px-5 py-4 font-semibold">Destino</th>
                  <th className="px-5 py-4 font-semibold">Estado</th>
                  <th className="px-5 py-4 text-right font-semibold">
                    Acciones
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {cargando ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-12 text-center">
                      <Loader2
                        size={25}
                        className="mx-auto animate-spin text-teal-700"
                      />
                      <p className="mt-2 text-sm text-slate-500">
                        Cargando órdenes...
                      </p>
                    </td>
                  </tr>
                ) : ordenesFiltradas.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-12 text-center">
                      <ClipboardList
                        size={32}
                        className="mx-auto text-slate-300"
                      />
                      <p className="mt-2 font-medium text-slate-700">
                        No se encontraron órdenes
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {busqueda || filtroEstado !== "todas"
                          ? "Intenta cambiar los filtros de búsqueda."
                          : "Todavía no existen órdenes registradas."}
                      </p>
                    </td>
                  </tr>
                ) : (
                  ordenesFiltradas.map((orden) => {
                    const estado = aparienciaEstado[orden.estado];

                    return (
                      <tr
                        key={orden.id}
                        className="transition hover:bg-slate-50"
                      >
                        {/* NÚMERO */}
                        <td className="px-5 py-4">
                          <p className="font-bold text-slate-900">
                            #{orden.numero_orden}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            Orden institucional
                          </p>
                        </td>

                        {/* TARJETA */}
                        <td className="px-5 py-4">
                          <span className="inline-flex rounded-lg bg-teal-50 px-3 py-1.5 font-bold tracking-wide text-teal-800">
                            {orden.tarjeta || "—"}
                          </span>
                        </td>

                        {/* CONDUCTOR */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-sm font-bold text-teal-800">
                              {obtenerIniciales(orden.nombre_conductor)}
                            </div>
                            <div className="max-w-47.5">
                              <p className="font-semibold text-slate-900">
                                {orden.nombre_conductor}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-500">
                                {orden.cedula_conductor}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* VEHÍCULO */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <CarFront
                              size={17}
                              className="shrink-0 text-slate-400"
                            />
                            <div>
                              <p className="font-semibold text-slate-800">
                                {orden.placa_vehiculo}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-500">
                                Reg. {orden.registro_vehiculo}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* FECHA Y HORA */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2 text-slate-700">
                            <CalendarDays
                              size={15}
                              className="text-slate-400"
                            />
                            {formatoFecha(orden.fecha)}
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            Salida: {formatoHora(orden.hora_salida)}
                          </p>
                        </td>

                        {/* DESTINO */}
                        <td className="px-5 py-4">
                          <div className="flex max-w-47.5 items-start gap-2">
                            <MapPin
                              size={16}
                              className="mt-0.5 shrink-0 text-slate-400"
                            />
                            <span className="line-clamp-2 text-slate-700">
                              {orden.destino}
                            </span>
                          </div>
                        </td>

                        {/* ESTADO */}
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${estado.clases}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${estado.punto}`}
                            />
                            {estado.etiqueta}
                          </span>

                          {orden.estado === "rechazada" &&
                            orden.motivo_rechazo && (
                              <p
                                title={orden.motivo_rechazo}
                                className="mt-1 max-w-37.5 truncate text-xs text-red-600"
                              >
                                {orden.motivo_rechazo}
                              </p>
                            )}

                          {orden.estado === "anulada" &&
                            orden.motivo_anulacion && (
                              <p
                                title={orden.motivo_anulacion}
                                className="mt-1 max-w-37.5 truncate text-xs text-slate-500"
                              >
                                {orden.motivo_anulacion}
                              </p>
                            )}
                        </td>

                        {/* ACCIONES */}
                        <td className="px-5 py-4">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              href={`/ordenes/${orden.id}`}
                              title="Ver detalle de la orden"
                              className="rounded-lg p-2 text-slate-500 transition hover:bg-teal-50 hover:text-teal-700"
                            >
                              <Eye size={17} />
                            </Link>

                            {puedeEditar(orden) ? (
                              <Link
                                href={`/ordenes/${orden.id}/editar`}
                                title="Editar orden"
                                className="rounded-lg p-2 text-slate-500 transition hover:bg-blue-50 hover:text-blue-700"
                              >
                                <Pencil size={17} />
                              </Link>
                            ) : (
                              <span
                                title="No tienes permisos para editar esta orden"
                                className="rounded-lg p-2 text-slate-300"
                              >
                                <Pencil size={17} />
                              </span>
                            )}

                            {rol === "administrador" && orden.estado !== "anulada" && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOrdenParaAnular(orden);
                                  setMotivoAnulacion("");
                                  setError("");
                                  setMensaje("");
                                }}
                                title="Anular orden"
                                className="rounded-lg p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2 size={17} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Mostrando {ordenesFiltradas.length} de {totalOrdenes} órdenes
            </span>

            <span>
              {rol === "operador"
                ? "Visualizas únicamente tus órdenes."
                : "Tienes acceso administrativo a las órdenes."}
            </span>
          </div>
        </div>
      </div>

      {/* MODAL PARA ANULAR ORDEN */}
      {ordenParaAnular && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center gap-3">
              <div className="rounded-xl bg-red-50 p-3 text-red-600">
                <Trash2 size={22} />
              </div>

              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Anular orden
                </h2>
                <p className="text-sm text-slate-500">
                  Orden #{ordenParaAnular.numero_orden}
                </p>
              </div>
            </div>

            <p className="mb-4 text-sm text-slate-600">
              Esta acción cambiará el estado de la orden a anulada.
              El registro se conservará en el sistema.
            </p>

            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Motivo de anulación *
            </label>

            <textarea
              value={motivoAnulacion}
              onChange={(e) => setMotivoAnulacion(e.target.value)}
              rows={4}
              maxLength={1000}
              placeholder="Escribe el motivo por el cual se anula esta orden..."
              disabled={anulando}
              className="w-full resize-none rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-100"
            />

            <p className="mt-1 text-right text-xs text-slate-400">
              {motivoAnulacion.length}/1000 caracteres
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setOrdenParaAnular(null);
                  setMotivoAnulacion("");
                }}
                disabled={anulando}
                className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={() => void confirmarAnulacion()}
                disabled={anulando || motivoAnulacion.trim().length < 3}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {anulando ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Anulando...
                  </>
                ) : (
                  <>
                    <Trash2 size={16} />
                    Confirmar anulación
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
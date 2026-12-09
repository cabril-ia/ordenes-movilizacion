
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  RefreshCw,
  Eye,
  ClipboardList,
  Loader2,
  FileText,
  CarFront,
  CalendarDays,
  Fuel,
  XCircle,
  Pencil,
  Trash2,
  CheckCircle2,
  Clock3,
  Ban,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import Breadcrumbs from "@/components/Breadcrumbs";

type Rol = "administrador" | "operador";

type EstadoOrden = "pendiente" | "aprobada" | "rechazada" | "anulada";

const estados: {
  valor: EstadoOrden | "todas";
  etiqueta: string;
}[] = [
  { valor: "todas", etiqueta: "Todos los estados" },
  { valor: "pendiente", etiqueta: "Pendiente" },
  { valor: "aprobada", etiqueta: "Aprobada" },
  { valor: "rechazada", etiqueta: "Rechazada" },
  { valor: "anulada", etiqueta: "Anulada" },
];

const aparienciaEstado: Record<
  EstadoOrden,
  { etiqueta: string; clases: string; punto: string }
> = {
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

type OrdenCombustible = {
  id: string;
  numero_solicitud: string;
  numero_orden_combustible: string;
  numero_ticket: string;
  conductor_responsable_id: string;
  nombre_conductor_responsable: string;
  conductor_tanqueo_id: string;
  nombre_conductor_tanqueo: string;
  vehiculo_id: string;
  codigo_vehiculo_mtop: string;
  tipo_vehiculo_id: string | null;
  nombre_tipo_vehiculo: string | null;
  marca: string | null;
  placa: string;
  kilometraje: number;
  cantidad_galones: number;
  tarjeta: string;
  galones_tanque: number;
  fecha: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  estado: EstadoOrden;
  motivo_rechazo: string | null;
  motivo_anulacion: string | null;
};

export default function OrdenesCombustiblePage() {
  const router = useRouter();

  const [ordenes, setOrdenes] = useState<OrdenCombustible[]>([]);
  const [rol, setRol] = useState<Rol | null>(null);
  const [usuarioId, setUsuarioId] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<
    EstadoOrden | "todas"
  >("todas");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [ordenParaAnular, setOrdenParaAnular] =
    useState<OrdenCombustible | null>(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState("");
  const [anulando, setAnulando] = useState(false);

  const cargarOrdenes = useCallback(async () => {
    setCargando(true);
    setError("");

    try {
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

      if (
        perfil.rol !== "administrador" &&
        perfil.rol !== "operador"
      ) {
        router.replace("/");
        return;
      }

      setUsuarioId(user.id);
      setRol(perfil.rol as Rol);

      const respuesta = await fetch("/api/ordenes-combustible", {
        cache: "no-store",
      });

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          datos.error || "No se pudieron cargar las órdenes de combustible."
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
        orden.numero_solicitud.toLowerCase().includes(termino) ||
        orden.numero_orden_combustible.toLowerCase().includes(termino) ||
        orden.numero_ticket.toLowerCase().includes(termino) ||
        orden.tarjeta.toLowerCase().includes(termino) ||
        orden.nombre_conductor_responsable.toLowerCase().includes(termino) ||
        orden.nombre_conductor_tanqueo.toLowerCase().includes(termino) ||
        orden.placa.toLowerCase().includes(termino);

      const coincideDesde =
        !fechaDesde || orden.fecha >= fechaDesde;

      const coincideHasta =
        !fechaHasta || orden.fecha <= fechaHasta;

      const coincideEstado =
        filtroEstado === "todas" || orden.estado === filtroEstado;

      return (
        coincideBusqueda && coincideDesde && coincideHasta && coincideEstado
      );
    });
  }, [ordenes, busqueda, fechaDesde, fechaHasta, filtroEstado]);

  const totalOrdenes = ordenes.length;

  const totalGalones = ordenes.reduce(
    (total, orden) => total + Number(orden.cantidad_galones || 0),
    0
  );

  const vehiculosUtilizados = new Set(
    ordenes.map((orden) => orden.vehiculo_id)
  ).size;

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

  const galonesFiltrados = ordenesFiltradas.reduce(
    (total, orden) => total + Number(orden.cantidad_galones || 0),
    0
  );

  function formatoFecha(fecha: string) {
    const [anio, mes, dia] = fecha.split("-");
    if (!anio || !mes || !dia) return fecha;
    return `${dia}/${mes}/${anio}`;
  }

  function formatoNumero(valor: number) {
    return Number(valor).toLocaleString("es-EC", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  function obtenerIniciales(nombre: string) {
    const palabras = nombre.trim().split(/\s+/).filter(Boolean);

    if (palabras.length === 0) return "--";

    const primerApellido =
      palabras.length >= 4 ? palabras[2] : palabras[1];

    if (!primerApellido) {
      return palabras[0].charAt(0).toUpperCase();
    }

    return (
      palabras[0].charAt(0) + primerApellido.charAt(0)
    ).toUpperCase();
  }

  function puedeEditar(orden: OrdenCombustible) {
    // Se editan órdenes pendientes o rechazadas.
    // El operador solamente puede editar sus propias órdenes.
    const estadoEditable =
      orden.estado === "pendiente" || orden.estado === "rechazada";

    if (rol === "administrador") return estadoEditable;

    if (rol === "operador") {
      return estadoEditable && orden.created_by === usuarioId;
    }

    return false;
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
        `/api/ordenes-combustible/${ordenParaAnular.id}/acciones`,
        {
          method: "POST",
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

      setMensaje("Orden de combustible anulada correctamente.");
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
        {/* ENCABEZADO */}
        <div>
          <Breadcrumbs />

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="mb-2 flex items-center gap-2 text-sm font-medium text-teal-700">
                <Fuel size={17} />
                Gestión de combustible
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Órdenes de combustible
              </h1>

              <p className="mt-1 text-sm text-slate-500">
                Consulta y administra las órdenes de suministro de combustible.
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

              {rol && (
                <Link
                  href="/ordenes-combustible/nueva"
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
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
                Galones suministrados
              </p>
              <div className="rounded-lg bg-teal-50 p-2 text-teal-700">
                <Fuel size={20} />
              </div>
            </div>
            <p className="mt-3 text-3xl font-bold text-teal-700">
              {formatoNumero(totalGalones)}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Vehículos utilizados
              </p>
              <div className="rounded-lg bg-indigo-50 p-2 text-indigo-700">
                <CarFront size={20} />
              </div>
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900">
              {vehiculosUtilizados}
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
                Órdenes anuladas
              </p>
              <div className="rounded-lg bg-slate-100 p-2 text-slate-600">
                <Ban size={20} />
              </div>
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-700">
              {anuladas}
            </p>
          </div>
        </div>

        {/* LISTADO */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-200 p-4">
            <div>
              <h2 className="font-semibold text-slate-900">
                Listado de órdenes
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Consulta las órdenes y sus datos de suministro.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="relative sm:col-span-2">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar solicitud, orden, ticket, conductor, placa..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />
              </div>

              <select
                value={filtroEstado}
                onChange={(e) =>
                  setFiltroEstado(e.target.value as EstadoOrden | "todas")
                }
                aria-label="Filtrar por estado"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              >
                {estados.map((estado) => (
                  <option key={estado.valor} value={estado.valor}>
                    {estado.etiqueta}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={fechaDesde}
                onChange={(e) => setFechaDesde(e.target.value)}
                aria-label="Fecha desde"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />

              <input
                type="date"
                value={fechaHasta}
                onChange={(e) => setFechaHasta(e.target.value)}
                aria-label="Fecha hasta"
                min={fechaDesde || undefined}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-300 text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-4 font-semibold">Fecha</th>
                  <th className="px-5 py-4 font-semibold">N.º de orden</th>
                  <th className="px-5 py-4 font-semibold">Tarjeta</th>
                  <th className="px-5 py-4 font-semibold">Conductores</th>
                  <th className="px-5 py-4 font-semibold">Vehículo</th>
                  <th className="px-5 py-4 font-semibold">Kilometraje</th>
                  <th className="px-5 py-4 font-semibold">Galones</th>
                  <th className="px-5 py-4 font-semibold">Estado</th>
                  <th className="px-5 py-4 text-right font-semibold">
                    Acciones
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {cargando ? (
                  <tr>
                    <td colSpan={9} className="px-5 py-12 text-center">
                      <Loader2
                        size={25}
                        className="mx-auto animate-spin text-teal-700"
                      />
                      <p className="mt-2 text-sm text-slate-500">
                        Cargando órdenes de combustible...
                      </p>
                    </td>
                  </tr>
                ) : ordenesFiltradas.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-5 py-12 text-center">
                      <ClipboardList
                        size={32}
                        className="mx-auto text-slate-300"
                      />
                      <p className="mt-2 font-medium text-slate-700">
                        No se encontraron órdenes
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {busqueda || fechaDesde || fechaHasta || filtroEstado !== "todas"
                          ? "Intenta cambiar los filtros de búsqueda."
                          : "Todavía no existen órdenes de combustible registradas."}
                      </p>
                    </td>
                  </tr>
                ) : (
                  ordenesFiltradas.map((orden) => {
                    const estado =
                      aparienciaEstado[orden.estado] ??
                      aparienciaEstado.pendiente;

                    return (
                    <tr
                      key={orden.id}
                      className="transition hover:bg-slate-50"
                    >
                      {/* FECHA */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2 text-slate-700">
                          <CalendarDays
                            size={15}
                            className="text-slate-400"
                          />
                          {formatoFecha(orden.fecha)}
                        </div>
                      </td>

                      {/* NÚMERO DE ORDEN */}
                      <td className="px-5 py-4">
                        <p className="font-bold text-slate-900">
                          {orden.numero_orden_combustible}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Solicitud: {orden.numero_solicitud}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          Ticket: {orden.numero_ticket}
                        </p>
                      </td>

                      {/* TARJETA */}
                      <td className="px-5 py-4">
                        <span className="inline-flex rounded-lg bg-teal-50 px-3 py-1.5 font-bold tracking-wide text-teal-800">
                          {orden.tarjeta || "—"}
                        </span>
                      </td>

                      {/* CONDUCTORES */}
                      <td className="px-5 py-4">
                        <div className="space-y-3">
                          <div className="flex items-start gap-2">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-xs font-bold text-blue-800">
                              {obtenerIniciales(
                                orden.nombre_conductor_responsable
                              )}
                            </div>
                            <div>
                              <p className="text-[11px] font-semibold uppercase text-slate-400">
                                Responsable
                              </p>
                              <p className="font-medium text-slate-800">
                                {orden.nombre_conductor_responsable}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-start gap-2">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-xs font-bold text-teal-800">
                              {obtenerIniciales(
                                orden.nombre_conductor_tanqueo
                              )}
                            </div>
                            <div>
                              <p className="text-[11px] font-semibold uppercase text-slate-400">
                                Tanqueo
                              </p>
                              <p className="font-medium text-slate-800">
                                {orden.nombre_conductor_tanqueo}
                              </p>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* VEHÍCULO */}
                      <td className="px-5 py-4">
                        <div className="flex items-start gap-2">
                          <CarFront
                            size={18}
                            className="mt-0.5 shrink-0 text-slate-400"
                          />
                          <div>
                            <p className="font-semibold text-slate-900">
                              {orden.placa}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              Código MTOP: {orden.codigo_vehiculo_mtop}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {orden.nombre_tipo_vehiculo || "Tipo no especificado"}
                              {orden.marca ? ` · ${orden.marca}` : ""}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* KILOMETRAJE */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <p className="font-semibold text-slate-800">
                          {formatoNumero(Number(orden.kilometraje))}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">km</p>
                      </td>

                      {/* GALONES */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <p className="font-bold text-teal-700">
                          {formatoNumero(Number(orden.cantidad_galones))}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Tanque: {formatoNumero(Number(orden.galones_tanque))}
                        </p>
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
                            href={`/ordenes-combustible/${orden.id}`}
                            title="Ver detalle de la orden"
                            className="rounded-lg p-2 text-slate-500 transition hover:bg-teal-50 hover:text-teal-700"
                          >
                            <Eye size={17} />
                          </Link>

                          {puedeEditar(orden) ? (
                            <Link
                              href={`/ordenes-combustible/${orden.id}/editar`}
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

                          {rol === "administrador" &&
                            orden.estado !== "anulada" && (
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
              {" · "}
              {formatoNumero(galonesFiltrados)} galones en el resultado
            </span>

            <span>
              {rol === "operador"
                ? "Tienes acceso al módulo de órdenes de combustible."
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
                  Solicitud N.º {ordenParaAnular.numero_solicitud}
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

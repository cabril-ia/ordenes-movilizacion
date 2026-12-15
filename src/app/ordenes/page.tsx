"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Eye,
  CheckCircle2,
  Clock3,
  XCircle,
  Loader2,
  FileText,
  CarFront,
  CalendarDays,
  MapPin,
  Trash2,
  Ban,
} from "lucide-react";

import { obtenerSesion } from "@/lib/sesion-cliente";
import Breadcrumbs from "@/components/Breadcrumbs";
import Paginacion from "@/components/Paginacion";
import { useListadoPaginado } from "@/hooks/use-listado-paginado";
import { POR_PAGINA, type ResumenEstados } from "@/lib/paginacion";

type EstadoOrden =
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

type RespuestaListado = {
  data: Orden[];
  total: number;
  pagina: number;
  por_pagina: number;
  resumen: ResumenEstados;
};

export default function OrdenesPage() {
  const router = useRouter();
  const [rol, setRol] = useState<Rol | null>(null);
  const [usuarioId, setUsuarioId] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [busquedaAplicada, setBusquedaAplicada] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<EstadoOrden | "todas">(
    "todas"
  );
  const [pagina, setPagina] = useState(1);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [ordenParaAnular, setOrdenParaAnular] = useState<Orden | null>(
    null
  );
  const [motivoAnulacion, setMotivoAnulacion] = useState("");
  const [anulando, setAnulando] = useState(false);

  // Verificar sesión y rol una sola vez al entrar.
  useEffect(() => {
    let cancelado = false;

    async function verificarSesion() {
      try {
        const sesion = await obtenerSesion();

        if (cancelado) return;

        if (!sesion) {
          router.replace("/login");
          return;
        }

        setUsuarioId(sesion.usuarioId);
        setRol(sesion.rol);
      } catch (err) {
        if (!cancelado) {
          setError(
            err instanceof Error
              ? err.message
              : "Ocurrió un error al verificar la sesión."
          );
        }
      }
    }

    void verificarSesion();

    return () => {
      cancelado = true;
    };
  }, [router]);

  // Esperar a que el usuario deje de escribir antes de buscar.
  useEffect(() => {
    const valor = busqueda.trim();

    if (valor === busquedaAplicada) return;

    const temporizador = setTimeout(() => {
      setBusquedaAplicada(valor);
      setPagina(1);
    }, 350);

    return () => clearTimeout(temporizador);
  }, [busqueda, busquedaAplicada]);

  function cambiarFiltro(valor: EstadoOrden | "todas") {
    setFiltroEstado(valor);
    setPagina(1);
  }

  const parametros = new URLSearchParams({
    pagina: String(pagina),
    por_pagina: String(POR_PAGINA),
    estado: filtroEstado,
  });

  if (busquedaAplicada) parametros.set("q", busquedaAplicada);

  const listado = useListadoPaginado<RespuestaListado>(
    rol ? `/api/ordenes?${parametros}` : null,
    "No se pudieron cargar las órdenes."
  );

  const ordenes = listado.datos?.data ?? [];
  const totalResultado = listado.datos?.total ?? 0;
  const cargando = !error && listado.cargandoInicial;
  const errorVisible = error || listado.error;

  // Totales generales (no dependen de la página ni de los filtros).
  const resumenEstados = listado.datos?.resumen;
  const totalOrdenes = resumenEstados?.total ?? 0;
  const pendientes = resumenEstados?.pendiente ?? 0;
  const aprobadas = resumenEstados?.aprobada ?? 0;
  const rechazadas = resumenEstados?.rechazada ?? 0;
  const anuladas = resumenEstados?.anulada ?? 0;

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
    // El administrador puede editar órdenes pendientes y rechazadas.
    if (rol === "administrador") {
      return orden.estado === "pendiente" || orden.estado === "rechazada";
    }

    // El operador solamente puede editar sus propias órdenes rechazadas.
    if (rol === "operador") {
      return orden.creado_por === usuarioId && orden.estado === "rechazada";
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

      // Si la orden sale del filtro y era la última de la página, volver una página.
      const saleDelFiltro =
        filtroEstado !== "todas" && filtroEstado !== "anulada";

      if (saleDelFiltro && ordenes.length === 1 && pagina > 1) {
        setPagina(pagina - 1);
      } else {
        listado.recargar();
      }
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

  const filtros: {
    valor: EstadoOrden | "todas";
    etiqueta: string;
    total: number;
  }[] = [
    { valor: "todas", etiqueta: "Todas", total: totalOrdenes },
    { valor: "pendiente", etiqueta: "Pendientes", total: pendientes },
    { valor: "aprobada", etiqueta: "Aprobadas", total: aprobadas },
    { valor: "rechazada", etiqueta: "Rechazadas", total: rechazadas },
    { valor: "anulada", etiqueta: "Anuladas", total: anuladas },
  ];

  const resumen = [
    {
      titulo: "Total de órdenes",
      valor: totalOrdenes,
      icono: FileText,
      color: "text-teal-600",
    },
    {
      titulo: "Pendientes de aprobación",
      valor: pendientes,
      icono: Clock3,
      color: "text-amber-500",
    },
    {
      titulo: "Aprobadas",
      valor: aprobadas,
      icono: CheckCircle2,
      color: "text-emerald-600",
    },
    {
      titulo: "Rechazadas",
      valor: rechazadas,
      icono: XCircle,
      color: "text-red-500",
    },
    {
      titulo: "Anuladas",
      valor: anuladas,
      icono: Ban,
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
              <FileText size={25} />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Órdenes de movilización
              </h1>
              <p className="text-sm text-slate-500">
                Consulta y administra las órdenes de movilización institucionales.
              </p>
            </div>
          </div>

          {puedeCrear() && (
            <Link href="/ordenes/nueva" className="btn btn-primario">
              <Plus size={18} />
              Nueva orden
            </Link>
          )}
        </div>

        {/* MENSAJES */}
        {errorVisible && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <XCircle size={19} className="mt-0.5 shrink-0" />
            <p>{errorVisible}</p>
          </div>
        )}

        {mensaje && (
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
            <p>{mensaje}</p>
          </div>
        )}

        {/* RESUMEN */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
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
                  Órdenes registradas
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Consulta las órdenes y revisa su estado actual.
                </p>
              </div>

              <button
                type="button"
                onClick={listado.recargar}
                disabled={cargando || listado.actualizando}
                className="btn btn-secundario"
              >
                <RefreshCw
                  size={16}
                  className={listado.actualizando ? "animate-spin" : ""}
                />
                Actualizar
              </button>
            </div>

            <div className="mt-5">
              <div className="relative">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar por número de orden, conductor, cédula, placa o destino..."
                  className="campo w-full pl-10 pr-4"
                />
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {filtros.map((opcion) => {
                  const activo = filtroEstado === opcion.valor;

                  return (
                    <button
                      key={opcion.valor}
                      type="button"
                      onClick={() => cambiarFiltro(opcion.valor)}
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
          </div>

          {cargando ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-500">
              <Loader2 size={30} className="animate-spin text-teal-600" />
              <p className="mt-3 text-sm">Cargando órdenes...</p>
            </div>
          ) : ordenes.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <FileText size={25} />
              </div>
              <h3 className="mt-4 font-semibold text-slate-800">
                No se encontraron órdenes
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {busqueda || filtroEstado !== "todas"
                  ? "Prueba con otra búsqueda o cambia el filtro."
                  : "Todavía no hay órdenes registradas."}
              </p>
            </div>
          ) : (
            <>
              <div
                className={`overflow-x-auto transition-opacity ${
                  listado.actualizando ? "opacity-60" : ""
                }`}
              >
                <table className="tabla min-w-262.5">
                  <thead>
                    <tr>
                      <th>Orden</th>
                      <th>Conductor</th>
                      <th>Vehículo</th>
                      <th>Fecha y salida</th>
                      <th>Destino</th>
                      <th className="text-right">Acciones</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {ordenes.map((orden) => {
                      const estado = aparienciaEstado[orden.estado];
                      const motivo =
                        orden.estado === "rechazada"
                          ? orden.motivo_rechazo
                          : orden.estado === "anulada"
                            ? orden.motivo_anulacion
                            : null;

                      return (
                        <tr
                          key={orden.id}
                          className="transition hover:bg-slate-50/70"
                        >
                          {/* ORDEN */}
                          <td>
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                                <FileText size={19} />
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-800">
                                  N.º {orden.numero_orden}
                                </p>
                                <p className="text-xs text-slate-400">
                                  Tarjeta: {orden.tarjeta || "—"}
                                </p>
                                <span
                                  className={`badge mt-1 px-2 py-0.5 font-medium ${estado.clases}`}
                                >
                                  {estado.etiqueta}
                                </span>
                                {motivo && (
                                  <p
                                    title={motivo}
                                    className={`mt-1 max-w-45 truncate text-xs ${
                                      orden.estado === "rechazada"
                                        ? "text-red-600"
                                        : "text-slate-500"
                                    }`}
                                  >
                                    {motivo}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* CONDUCTOR */}
                          <td>
                            <p className="max-w-52 font-medium text-slate-800">
                              {orden.nombre_conductor}
                            </p>
                            <p className="text-xs text-slate-400">
                              C.I. {orden.cedula_conductor}
                            </p>
                          </td>

                          {/* VEHÍCULO */}
                          <td>
                            <div className="flex items-center gap-2">
                              <CarFront
                                size={17}
                                className="shrink-0 text-slate-400"
                              />
                              <div>
                                <p className="font-medium text-slate-800">
                                  {orden.placa_vehiculo}
                                </p>
                                <p className="text-xs text-slate-400">
                                  Reg. {orden.registro_vehiculo}
                                </p>
                              </div>
                            </div>
                          </td>

                          {/* FECHA Y SALIDA */}
                          <td className="text-slate-600">
                            <div className="flex items-center gap-2">
                              <CalendarDays
                                size={15}
                                className="shrink-0 text-slate-400"
                              />
                              {formatoFecha(orden.fecha)}
                            </div>
                            <p className="mt-0.5 pl-6 text-xs text-slate-400">
                              Salida: {formatoHora(orden.hora_salida)}
                            </p>
                          </td>

                          {/* DESTINO */}
                          <td>
                            <div className="flex max-w-52 items-start gap-2">
                              <MapPin
                                size={16}
                                className="mt-0.5 shrink-0 text-slate-400"
                              />
                              <span className="line-clamp-2 text-slate-600">
                                {orden.destino}
                              </span>
                            </div>
                          </td>

                          {/* ACCIONES */}
                          <td>
                            <div className="flex items-center justify-end gap-2">
                              <Link
                                href={`/ordenes/${orden.id}`}
                                title="Ver detalle de la orden"
                                className={claseAccion}
                              >
                                <Eye size={16} />
                              </Link>

                              {puedeEditar(orden) ? (
                                <Link
                                  href={`/ordenes/${orden.id}/editar`}
                                  title="Editar orden"
                                  className={claseAccion}
                                >
                                  <Pencil size={16} />
                                </Link>
                              ) : (
                                <span
                                  title="No tienes permisos para editar esta orden"
                                  className={`${claseAccion} cursor-not-allowed opacity-50 hover:border-slate-200 hover:bg-transparent hover:text-slate-600`}
                                >
                                  <Pencil size={16} />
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
                                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <Paginacion
                pagina={pagina}
                porPagina={listado.datos?.por_pagina ?? POR_PAGINA}
                total={totalResultado}
                actualizando={listado.actualizando}
                onCambiar={setPagina}
              >
                {" · "}
                {rol === "operador"
                  ? "Visualizas únicamente tus órdenes."
                  : "Tienes acceso administrativo a las órdenes."}
              </Paginacion>
            </>
          )}
        </section>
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
              className="campo w-full resize-none"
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
                className="btn btn-secundario"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={() => void confirmarAnulacion()}
                disabled={anulando || motivoAnulacion.trim().length < 3}
                className="btn btn-peligro"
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
    </main>
  );
}

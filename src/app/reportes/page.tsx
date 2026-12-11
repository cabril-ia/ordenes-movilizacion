"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import {
  FileSpreadsheet,
  Search,
  Loader2,
  CalendarDays,
  ClipboardList,
  CheckCircle2,
  Clock3,
  XCircle,
  Ban,
  ArrowLeft,
  AlertCircle,
  Fuel,
  Truck,
} from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type EstadoOrden =
  | "pendiente"
  | "aprobada"
  | "rechazada"
  | "anulada";

type Orden = {
  id: string;
  numero_orden: string;
  fecha: string;
  tarjeta: string | null;
  nombre_conductor: string | null;
  cedula_conductor: string | null;
  placa_vehiculo: string | null;
  destino: string | null;
  nombre_ruta: string | null;
  estado: EstadoOrden;
  kilometraje_salida: number | null;
  kilometraje_llegada: number | null;
};

type RespuestaReporte = {
  data: Orden[];
  total: number;
  fechaDesde: string;
  fechaHasta: string;
  generadoPor: string;
};

type TipoReporte = "movilizacion" | "combustible";

type EstadoCombustible = "pendiente" | "aprobada" | "rechazada" | "anulada";

type OrdenCombustibleReporte = {
  id: string;
  numero_solicitud: number | string;
  numero_compra: string | null;
  numero_ticket: string | null;
  fecha: string;
  tarjeta: string | null;
  nombre_conductor_tanqueo: string | null;
  placa: string | null;
  cantidad_galones: number | string | null;
  estado: EstadoCombustible;
};

type RespuestaReporteCombustible = {
  data: OrdenCombustibleReporte[];
  total: number;
  galonesConsumidos: number;
  fechaDesde: string;
  fechaHasta: string;
  generadoPor: string;
};

const estados = {
  pendiente: {
    label: "Pendiente",
    color: "bg-amber-50 text-amber-700",
  },
  aprobada: {
    label: "Aprobada",
    color: "bg-emerald-50 text-emerald-700",
  },
  rechazada: {
    label: "Rechazada",
    color: "bg-red-50 text-red-700",
  },
  anulada: {
    label: "Anulada",
    color: "bg-slate-200 text-slate-600",
  },
};

export default function ReportesPage() {
  const router = useRouter();

  const [cargandoAcceso, setCargandoAcceso] = useState(true);
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState("");
  const [reporte, setReporte] = useState<RespuestaReporte | null>(null);
  const [tipoReporte, setTipoReporte] = useState<TipoReporte>("movilizacion");
  const [reporteCombustible, setReporteCombustible] =
    useState<RespuestaReporteCombustible | null>(null);

  const esCombustible = tipoReporte === "combustible";
  const endpointReporte = esCombustible
    ? "/api/reportes/combustible"
    : "/api/reportes/ordenes";
  const periodoActual = esCombustible ? reporteCombustible : reporte;

  function cambiarTipoReporte(tipo: TipoReporte) {
    setTipoReporte(tipo);
    setError("");
    setReporte(null);
    setReporteCombustible(null);
  }

  useEffect(() => {
    let activo = true;

    async function verificarAcceso() {
      const supabase = createClient();

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      const { data: perfil, error: perfilError } = await supabase
        .from("profiles")
        .select("rol, activo")
        .eq("id", user.id)
        .maybeSingle();

      if (!activo) return;

      if (
        perfilError ||
        !perfil ||
        !perfil.activo ||
        perfil.rol !== "administrador"
      ) {
        router.replace("/");
        return;
      }

      setCargandoAcceso(false);
    }

    verificarAcceso();

    return () => {
      activo = false;
    };
  }, [router]);

  async function consultarReporte(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setReporte(null);
    setReporteCombustible(null);

    if (!fechaDesde || !fechaHasta) {
      setError("Selecciona la fecha inicial y la fecha final.");
      return;
    }

    if (fechaDesde > fechaHasta) {
      setError("La fecha inicial no puede ser posterior a la fecha final.");
      return;
    }

    setBuscando(true);

    try {
      const parametros = new URLSearchParams({
        fechaDesde,
        fechaHasta,
      });

      const respuesta = await fetch(
        `${endpointReporte}?${parametros.toString()}`,
        { cache: "no-store" }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudo consultar el reporte."
        );
      }

      if (esCombustible) {
        setReporteCombustible(resultado);
      } else {
        setReporte(resultado);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al consultar el reporte."
      );
    } finally {
      setBuscando(false);
    }
  }

  const cantidadPorEstado = (estado: EstadoOrden) =>
    reporte?.data.filter((orden) => orden.estado === estado).length ?? 0;

  const cantidadCombustiblePorEstado = (estado: EstadoCombustible) =>
    reporteCombustible?.data.filter((orden) => orden.estado === estado)
      .length ?? 0;

  function formatoGalones(valor: number | string | null) {
    return Number(valor ?? 0).toLocaleString("es-EC", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  async function exportarExcel() {
    const reporteActual = periodoActual;

    if (!reporteActual) return;

    setError("");
    setBuscando(true);

    try {
      const parametros = new URLSearchParams({
        fechaDesde: reporteActual.fechaDesde,
        fechaHasta: reporteActual.fechaHasta,
        formato: "excel",
      });

      const respuesta = await fetch(
        `${endpointReporte}?${parametros.toString()}`,
        { cache: "no-store" }
      );

      if (!respuesta.ok) {
        const resultado = await respuesta.json();
        throw new Error(
          resultado.error || "No se pudo generar el archivo Excel."
        );
      }

      const archivo = await respuesta.blob();
      const url = window.URL.createObjectURL(archivo);

      const enlace = document.createElement("a");
      enlace.href = url;
      enlace.download = esCombustible
        ? `reporte_combustible_${reporteActual.fechaDesde}_${reporteActual.fechaHasta}.xlsx`
        : `reporte_ordenes_${reporteActual.fechaDesde}_${reporteActual.fechaHasta}.xlsx`;

      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();

      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al exportar el reporte."
      );
    } finally {
      setBuscando(false);
    }
  }

  if (cargandoAcceso) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-3 text-slate-600">
          <Loader2 className="h-6 w-6 animate-spin text-teal-600" />
          Verificando permisos...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <Breadcrumbs />
        {/* ENCABEZADO */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>

            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
                <FileSpreadsheet size={25} />
              </div>

              <div>
                <h1 className="text-2xl font-bold text-slate-900">
                  {esCombustible
                    ? "Reportes de combustible"
                    : "Reportes de movilización"}
                </h1>
                <p className="text-sm text-slate-500">
                  {esCombustible
                    ? "Consulta y exportación de órdenes de combustible por período."
                    : "Consulta y exportación de órdenes por período."}
                </p>
              </div>
            </div>
          </div>

          {/* SELECTOR DE TIPO DE REPORTE */}
          <div className="inline-flex w-fit rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={() => cambiarTipoReporte("movilizacion")}
              disabled={buscando}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition disabled:opacity-60 ${
                !esCombustible
                  ? "bg-teal-700 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Truck className="h-4 w-4" />
              Movilización
            </button>

            <button
              type="button"
              onClick={() => cambiarTipoReporte("combustible")}
              disabled={buscando}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition disabled:opacity-60 ${
                esCombustible
                  ? "bg-teal-700 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Fuel className="h-4 w-4" />
              Combustible
            </button>
          </div>
        </div>

        {/* FILTRO DE FECHAS */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-teal-700" />
            <h2 className="font-semibold text-slate-800">
              Período del reporte
            </h2>
          </div>

          <form
            onSubmit={consultarReporte}
            className="grid grid-cols-1 items-end gap-4 md:grid-cols-3"
          >
            <div>
              <label
                htmlFor="fechaDesde"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Fecha desde
              </label>
              <input
                id="fechaDesde"
                type="date"
                value={fechaDesde}
                onChange={(e) => setFechaDesde(e.target.value)}
                className="campo w-full"
                required
              />
            </div>

            <div>
              <label
                htmlFor="fechaHasta"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Fecha hasta
              </label>
              <input
                id="fechaHasta"
                type="date"
                value={fechaHasta}
                onChange={(e) => setFechaHasta(e.target.value)}
                min={fechaDesde || undefined}
                className="campo w-full"
                required
              />
            </div>

            <button
              type="submit"
              disabled={buscando}
              className="btn btn-primario"
            >
              {buscando ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Search className="h-5 w-5" />
              )}
              {buscando ? "Consultando..." : "Consultar órdenes"}
            </button>
          </form>

          <p className="mt-4 text-xs text-slate-500">
            Se incluirán todas las órdenes del período, independientemente de
            su estado.
          </p>
        </section>

        {/* MENSAJE DE ERROR */}
        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {/* EXPORTACIÓN A EXCEL */}
        {periodoActual && periodoActual.total > 0 && (
          <div className="flex flex-col gap-3 rounded-2xl border border-teal-200 bg-teal-50 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-semibold text-teal-900">
                Exportar reporte a Excel
              </h3>
              <p className="mt-1 text-sm text-teal-800">
                Descarga el archivo `.xlsx` con las hojas de detalle, resumen e
                información del período.
              </p>
            </div>

            <button
              type="button"
              onClick={exportarExcel}
              disabled={buscando}
              className="btn btn-primario"
            >
              {buscando ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-5 w-5" />
              )}
              {buscando ? "Generando Excel..." : "Descargar Excel"}
            </button>
          </div>
        )}

        {/* RESULTADOS DE MOVILIZACIÓN */}
        {!esCombustible && reporte && (
          <>
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">Total de órdenes</p>
                  <ClipboardList className="h-5 w-5 text-teal-700" />
                </div>
                <p className="mt-3 text-3xl font-bold text-slate-800">
                  {reporte.total}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">Aprobadas</p>
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                </div>
                <p className="mt-3 text-3xl font-bold text-emerald-700">
                  {cantidadPorEstado("aprobada")}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">Pendientes</p>
                  <Clock3 className="h-5 w-5 text-amber-600" />
                </div>
                <p className="mt-3 text-3xl font-bold text-amber-700">
                  {cantidadPorEstado("pendiente")}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">Rechazadas</p>
                  <XCircle className="h-5 w-5 text-red-600" />
                </div>
                <p className="mt-3 text-3xl font-bold text-red-700">
                  {cantidadPorEstado("rechazada")}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">Anuladas</p>
                  <Ban className="h-5 w-5 text-slate-600" />
                </div>
                <p className="mt-3 text-3xl font-bold text-slate-700">
                  {cantidadPorEstado("anulada")}
                </p>
              </div>

            </section>

            {/* TABLA */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-semibold text-slate-800">
                    Órdenes encontradas
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {reporte.fechaDesde} al {reporte.fechaHasta}
                  </p>
                </div>

                <div className="flex items-center gap-2 rounded-lg bg-teal-50 px-3 py-2 text-sm font-medium text-teal-800">
                  <ClipboardList className="h-4 w-4" />
                  {reporte.total} registros
                </div>
              </div>

              {reporte.data.length === 0 ? (
                <div className="px-5 py-14 text-center">
                  <ClipboardList className="mx-auto h-12 w-12 text-slate-300" />
                  <p className="mt-3 font-medium text-slate-700">
                    No se encontraron órdenes
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    No existen órdenes registradas en el período seleccionado.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="tabla min-w-225">
                    <thead>
                      <tr>
                        <th>N.º orden</th>
                        <th>Fecha</th>
                        <th>Conductor</th>
                        <th>Placa</th>
                        <th>Destino</th>
                        <th>Estado</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                      {reporte.data.map((orden) => {
                        const estado = estados[orden.estado];

                        return (
                          <tr
                            key={orden.id}
                            className="transition hover:bg-slate-50"
                          >
                            <td className="whitespace-nowrap font-semibold text-slate-800">
                              {orden.numero_orden}
                            </td>
                            <td className="whitespace-nowrap text-slate-600">
                              {orden.fecha}
                            </td>
                            <td className="text-slate-700">
                              {orden.nombre_conductor || "—"}
                            </td>
                            <td className="whitespace-nowrap font-medium text-slate-700">
                              {orden.placa_vehiculo || "—"}
                            </td>
                            <td className="max-w-xs text-slate-600">
                              <span className="line-clamp-2">
                                {orden.destino || orden.nombre_ruta || "—"}
                              </span>
                            </td>
                            <td className="whitespace-nowrap">
                              <span
                                className={`badge ${estado.color}`}
                              >
                                {estado.label}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        {/* RESULTADOS DE COMBUSTIBLE */}
        {esCombustible && reporteCombustible && (
          <>
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">Total de órdenes</p>
                  <ClipboardList className="h-5 w-5 text-teal-700" />
                </div>
                <p className="mt-3 text-3xl font-bold text-slate-800">
                  {reporteCombustible.total}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">Galones consumidos</p>
                  <Fuel className="h-5 w-5 text-teal-700" />
                </div>
                <p className="mt-3 text-3xl font-bold text-teal-700">
                  {formatoGalones(reporteCombustible.galonesConsumidos)}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">Aprobadas</p>
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                </div>
                <p className="mt-3 text-3xl font-bold text-emerald-700">
                  {cantidadCombustiblePorEstado("aprobada")}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">Pendientes</p>
                  <Clock3 className="h-5 w-5 text-amber-600" />
                </div>
                <p className="mt-3 text-3xl font-bold text-amber-700">
                  {cantidadCombustiblePorEstado("pendiente")}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">Rechazadas</p>
                  <XCircle className="h-5 w-5 text-red-600" />
                </div>
                <p className="mt-3 text-3xl font-bold text-red-700">
                  {cantidadCombustiblePorEstado("rechazada")}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">Anuladas</p>
                  <Ban className="h-5 w-5 text-slate-600" />
                </div>
                <p className="mt-3 text-3xl font-bold text-slate-700">
                  {cantidadCombustiblePorEstado("anulada")}
                </p>
              </div>
            </section>

            {/* TABLA */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-semibold text-slate-800">
                    Órdenes de combustible encontradas
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {reporteCombustible.fechaDesde} al{" "}
                    {reporteCombustible.fechaHasta}
                  </p>
                </div>

                <div className="flex items-center gap-2 rounded-lg bg-teal-50 px-3 py-2 text-sm font-medium text-teal-800">
                  <ClipboardList className="h-4 w-4" />
                  {reporteCombustible.total} registros
                </div>
              </div>

              {reporteCombustible.data.length === 0 ? (
                <div className="px-5 py-14 text-center">
                  <ClipboardList className="mx-auto h-12 w-12 text-slate-300" />
                  <p className="mt-3 font-medium text-slate-700">
                    No se encontraron órdenes
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    No existen órdenes de combustible registradas en el período
                    seleccionado.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="tabla min-w-225">
                    <thead>
                      <tr>
                        <th>N.º solicitud</th>
                        <th>Fecha</th>
                        <th>Orden / Ticket</th>
                        <th>Conductor tanqueo</th>
                        <th>Placa</th>
                        <th>Galones</th>
                        <th>Estado</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                      {reporteCombustible.data.map((orden) => {
                        const estado = estados[orden.estado] ?? estados.pendiente;

                        return (
                          <tr
                            key={orden.id}
                            className="transition hover:bg-slate-50"
                          >
                            <td className="whitespace-nowrap font-semibold text-slate-800">
                              {orden.numero_solicitud}
                            </td>
                            <td className="whitespace-nowrap text-slate-600">
                              {orden.fecha}
                            </td>
                            <td className="whitespace-nowrap text-slate-600">
                              {orden.numero_compra || "—"}
                              <span className="block text-xs text-slate-400">
                                Ticket: {orden.numero_ticket || "—"}
                              </span>
                            </td>
                            <td className="text-slate-700">
                              {orden.nombre_conductor_tanqueo || "—"}
                            </td>
                            <td className="whitespace-nowrap font-medium text-slate-700">
                              {orden.placa || "—"}
                            </td>
                            <td className="whitespace-nowrap font-semibold text-teal-700">
                              {formatoGalones(orden.cantidad_galones)}
                            </td>
                            <td className="whitespace-nowrap">
                              <span
                                className={`badge ${estado.color}`}
                              >
                                {estado.label}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
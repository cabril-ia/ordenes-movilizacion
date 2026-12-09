
"use client";

import { Fragment, Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Printer,
  Fuel,
  CalendarDays,
  CarFront,
  UserRound,
  Loader2,
  CheckCircle2,
  XCircle,
  Ban,
  Send,
  Clock3,
  Gauge,
  History,
  MessageSquare,
  RefreshCw,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import Breadcrumbs from "@/components/Breadcrumbs";

// =====================================================
// TIPOS
// =====================================================

type EstadoOrden =
  | "pendiente"
  | "aprobada"
  | "rechazada"
  | "anulada";

type OrdenCombustible = {
  id: string;
  numero_solicitud: number | string;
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

  kilometraje: number | string;
  cantidad_galones: number | string;
  tarjeta: string;
  galones_tanque: number | string;

  fecha: string;
  created_by: string;
  created_at: string;
  updated_at: string;

  estado: EstadoOrden;
  aprobado_por: string | null;
  aprobado_at: string | null;
  motivo_rechazo: string | null;
  motivo_anulacion: string | null;
};

type MovimientoHistorial = {
  id: string;
  orden_combustible_id: string;
  usuario_id: string;
  decision: string;
  comentario: string | null;
  created_at: string;
  profiles?: {
    nombre: string | null;
  } | null;
};

type Accion = "aprobar" | "rechazar" | "anular" | "reenviar";

// =====================================================
// FUNCIONES AUXILIARES
// =====================================================

function formatoFecha(fecha: string) {
  if (!fecha) return "—";

  const [anio, mes, dia] = fecha.split("-");

  return `${dia}/${mes}/${anio}`;
}

function formatoNumero(valor: number | string | null | undefined) {
  if (valor === null || valor === undefined || valor === "") {
    return "0";
  }

  return Number(valor).toLocaleString("es-EC", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatoFechaHora(fecha: string) {
  return new Date(fecha).toLocaleString("es-EC", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

const aparienciaEstado: Record<
  EstadoOrden,
  { etiqueta: string; clases: string; icono: typeof Clock3 }
> = {
  pendiente: {
    etiqueta: "Pendiente de aprobación",
    clases: "bg-amber-50 text-amber-700",
    icono: Clock3,
  },
  aprobada: {
    etiqueta: "Aprobada",
    clases: "bg-emerald-50 text-emerald-700",
    icono: CheckCircle2,
  },
  rechazada: {
    etiqueta: "Rechazada",
    clases: "bg-red-50 text-red-700",
    icono: XCircle,
  },
  anulada: {
    etiqueta: "Anulada",
    clases: "bg-slate-200 text-slate-600",
    icono: Ban,
  },
};

function iconoDecision(decision: string) {
  switch (decision) {
    case "enviada":
      return <Send className="h-4 w-4" />;
    case "reenviada":
      return <RefreshCw className="h-4 w-4" />;
    case "aprobada":
      return <CheckCircle2 className="h-4 w-4" />;
    case "rechazada":
      return <XCircle className="h-4 w-4" />;
    case "anulada":
      return <Ban className="h-4 w-4" />;
    default:
      return <History className="h-4 w-4" />;
  }
}

function textoDecision(decision: string) {
  const etiquetas: Record<string, string> = {
    enviada: "Orden enviada",
    reenviada: "Orden reenviada",
    aprobada: "Orden aprobada",
    rechazada: "Orden rechazada",
    anulada: "Orden anulada",
  };

  return etiquetas[decision] ?? decision;
}

// =====================================================
// FORMATO DE IMPRESIÓN (CONSUMO DE COMBUSTIBLE ECOPAÍS)
// =====================================================

function numeroImpresion(
  valor: number | string | null | undefined,
  decimales: number
) {
  const numero = Number(valor);

  if (valor === null || valor === undefined || valor === "" || !Number.isFinite(numero)) {
    return "0";
  }

  return numero.toLocaleString("es-EC", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales === 0 ? 3 : decimales,
  });
}

function FormatoOrdenImpresion({
  orden,
  esCopia = false,
}: {
  orden: OrdenCombustible;
  esCopia?: boolean;
}) {
  const filas: [string, string, string, string][] = [
    [
      "CONDUCTOR RESPONSABLE VEHÍCULO:",
      orden.nombre_conductor_responsable,
      "CÓDIGO VEHÍCULO MTOP:",
      orden.codigo_vehiculo_mtop,
    ],
    [
      "CONDUCTOR TANQUEO VEHÍCULO:",
      orden.nombre_conductor_tanqueo,
      "TIPO VEHÍCULO:",
      orden.nombre_tipo_vehiculo || "—",
    ],
    [
      "KILOMETRAJE:",
      numeroImpresion(orden.kilometraje, 0),
      "MARCA:",
      orden.marca || "—",
    ],
    [
      "CANTIDAD EN GALONES:",
      numeroImpresion(orden.cantidad_galones, 2),
      "PLACA:",
      orden.placa,
    ],
    ["TARJETA:", orden.tarjeta, "FECHA:", formatoFecha(orden.fecha)],
  ];

  return (
    <div className={`copia-combustible ${esCopia ? "copia-secundaria" : ""}`}>
      <div className="encabezado-comb">
        <div className="titulo-ministerio">
          MINISTERIO DE TRANSPORTE Y OBRAS PÚBLICAS
        </div>
        <div className="titulo-direccion">
          Dirección Administrativa - Unidad de Transporte
        </div>
        <div className="titulo-direccion">Consumo de Combustible Ecopaís</div>
      </div>

      <div className="fila-datos-comb">
        <span>DATOS</span>
        <span className="tipo-copia">{esCopia ? "COPIA" : "ORIGINAL"}</span>
        <span className="solicitud-comb">
          SOLICITUD N°:
          <span className="numero-solicitud">{orden.numero_solicitud}</span>
        </span>
      </div>

      <table className="tabla-comb">
        <tbody>
          {filas.map(([etiquetaIzq, valorIzq, etiquetaDer, valorDer]) => (
            <Fragment key={etiquetaIzq}>
              <tr>
                <th>{etiquetaIzq}</th>
                <th>{etiquetaDer}</th>
              </tr>
              <tr>
                <td>{valorIzq || "—"}</td>
                <td>{valorDer || "—"}</td>
              </tr>
            </Fragment>
          ))}

          <tr>
            <th>GALONES COMBUSTIBLE EN EL TANQUE:</th>
            <td>{numeroImpresion(orden.galones_tanque, 0)}</td>
          </tr>
        </tbody>
      </table>

      <div className="firmas-comb">
        <div>
          <div className="referencia-comb">
            # ORDEN DE COMBUSTIBLE: {orden.numero_orden_combustible || "—"}
          </div>
          <div className="linea-firma" />
          <div className="nombre-firma">{orden.nombre_conductor_tanqueo}</div>
        </div>

        <div>
          <div className="referencia-comb">
            # TICKET: {orden.numero_ticket || "—"}
          </div>
          <div className="linea-firma" />
          <div className="nombre-firma">Administrador de Combustible</div>
        </div>
      </div>
    </div>
  );
}

// =====================================================
// CONTENIDO PRINCIPAL
// =====================================================

function ContenidoDetalleOrdenCombustible() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const ordenId = params.id;

  const [orden, setOrden] = useState<OrdenCombustible | null>(null);
  const [historial, setHistorial] = useState<MovimientoHistorial[]>([]);
  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  const [rol, setRol] = useState("");
  const [accionPendiente, setAccionPendiente] = useState<Accion | null>(null);
  const [motivo, setMotivo] = useState("");

  // =====================================================
  // CARGAR ORDEN E HISTORIAL
  // =====================================================

  const cargarOrden = useCallback(async () => {
    try {
      setError("");

      const respuesta = await fetch(
        `/api/ordenes-combustible/${ordenId}`,
        { cache: "no-store" }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(resultado.error || "No se pudo cargar la orden.");
      }

      setOrden(resultado.data);
      setHistorial(resultado.historial ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al cargar la orden."
      );
    }
  }, [ordenId]);

  useEffect(() => {
    let cancelado = false;

    async function iniciar() {
      try {
        setCargando(true);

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
          .single();

        if (
          perfilError ||
          !perfil ||
          !perfil.activo ||
          !["administrador", "operador"].includes(perfil.rol)
        ) {
          router.replace("/login");
          return;
        }

        if (cancelado) return;

        setRol(perfil.rol);

        const respuesta = await fetch(
          `/api/ordenes-combustible/${ordenId}`,
          { cache: "no-store" }
        );

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
          throw new Error(
            resultado.error || "No se pudo cargar la orden."
          );
        }

        if (!cancelado) {
          setOrden(resultado.data);
          setHistorial(resultado.historial ?? []);
        }
      } catch (err) {
        if (!cancelado) {
          setError(
            err instanceof Error
              ? err.message
              : "Ocurrió un error al cargar la orden."
          );
        }
      } finally {
        if (!cancelado) {
          setCargando(false);
        }
      }
    }

    if (ordenId) iniciar();

    return () => {
      cancelado = true;
    };
  }, [ordenId, router]);

  // =====================================================
  // EJECUTAR ACCIÓN
  // =====================================================

  async function ejecutarAccion() {
    if (!accionPendiente) return;

    if (
      (accionPendiente === "rechazar" ||
        accionPendiente === "anular") &&
      motivo.trim().length < 3
    ) {
      setError("Debes ingresar un motivo de al menos 3 caracteres.");
      return;
    }

    try {
      setProcesando(true);
      setError("");
      setMensaje("");

      const respuesta = await fetch(
        `/api/ordenes-combustible/${ordenId}/acciones`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            accion: accionPendiente,
            motivo:
              accionPendiente === "rechazar" ||
              accionPendiente === "anular"
                ? motivo.trim()
                : undefined,
            comentario:
              accionPendiente === "aprobar" ||
              accionPendiente === "reenviar"
                ? motivo.trim() || undefined
                : undefined,
          }),
        }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudo ejecutar la acción."
        );
      }

      setMensaje(resultado.message);
      setAccionPendiente(null);
      setMotivo("");

      await cargarOrden();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al ejecutar la acción."
      );
    } finally {
      setProcesando(false);
    }
  }

  function imprimirOrden() {
    // El navegador usa el título del documento como nombre del PDF.
    const tituloAnterior = document.title;
    document.title = "Ordenes de Combustible";

    const restaurarTitulo = () => {
      document.title = tituloAnterior;
      window.removeEventListener("afterprint", restaurarTitulo);
    };

    window.addEventListener("afterprint", restaurarTitulo);
    window.print();
  }

  // =====================================================
  // CARGANDO
  // =====================================================

  if (cargando) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-3 text-slate-500">
          <Loader2 size={24} className="animate-spin text-teal-700" />
          Consultando información de la orden de combustible...
        </div>
      </div>
    );
  }

  // =====================================================
  // ERROR
  // =====================================================

  if (error && !orden) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600">
            <XCircle size={25} />
          </div>

          <h1 className="text-xl font-bold text-slate-900">
            No se puede consultar la orden
          </h1>

          <p className="mt-3 text-sm text-red-700">{error}</p>

          <Link
            href="/ordenes-combustible"
            className="mt-5 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <ArrowLeft size={15} />
            Volver a órdenes
          </Link>
        </div>
      </div>
    );
  }

  if (!orden) return null;

  const estado = aparienciaEstado[orden.estado] ?? aparienciaEstado.pendiente;
  const IconoEstado = estado.icono;
  const esAdministrador = rol === "administrador";
  const mostrarDecision =
    esAdministrador &&
    (orden.estado === "pendiente" || orden.estado === "rechazada");
  const accionEnPanel =
    accionPendiente !== null && accionPendiente !== "anular";

  // =====================================================
  // VISTA
  // =====================================================

  return (
    <>
      <style jsx global>{`
        @media print {
          /* Margen 0: el navegador no imprime URL, fecha ni título. */
          @page {
            size: A4 portrait;
            margin: 0;
          }

          body {
            background: white !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }

          body * {
            visibility: hidden !important;
          }

          .area-impresion,
          .area-impresion * {
            visibility: visible !important;
          }

          .area-impresion {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          .hoja-impresion {
            display: flex !important;
            flex-direction: column;
            justify-content: space-between;
            box-sizing: border-box;
            width: 210mm !important;
            height: 296mm !important;
            padding: 10mm 12mm;
            overflow: hidden !important;
            color: black;
            font-family: Calibri, Arial, Helvetica, sans-serif;
          }

          .no-imprimir {
            display: none !important;
          }
        }

        @media screen {
          .hoja-impresion {
            display: none;
          }
        }

        .copia-combustible {
          height: 134mm;
          width: 100%;
          box-sizing: border-box;
          break-inside: avoid;
          page-break-inside: avoid;
        }

        .copia-secundaria {
          border-top: 1px dashed #777;
          padding-top: 4mm;
        }

        .encabezado-comb {
          text-align: center;
          font-weight: bold;
          line-height: 1.5;
        }

        .titulo-ministerio {
          font-size: 12pt;
        }

        .titulo-direccion {
          font-size: 10pt;
        }

        .fila-datos-comb {
          display: grid;
          grid-template-columns: 1fr auto 1fr;
          align-items: end;
          margin-top: 3mm;
          margin-bottom: 1mm;
          font-size: 8.5pt;
          font-weight: bold;
        }

        .tipo-copia {
          font-size: 7.5pt;
          font-weight: normal;
          letter-spacing: 1px;
        }

        .solicitud-comb {
          justify-self: center;
          margin-left: 30%;
        }

        .numero-solicitud {
          margin-left: 18mm;
        }

        .tabla-comb {
          width: 100%;
          border-collapse: collapse;
          table-layout: fixed;
          font-size: 8.5pt;
        }

        .tabla-comb th,
        .tabla-comb td {
          border: 1px solid black;
          height: 6.2mm;
          padding: 0 2mm;
          text-align: center;
          vertical-align: middle;
        }

        .tabla-comb th {
          font-weight: bold;
        }

        .tabla-comb td {
          font-weight: normal;
        }

        .firmas-comb {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 14mm;
          margin-top: 3mm;
          font-size: 8.5pt;
          text-align: center;
        }

        .referencia-comb {
          text-align: left;
          font-weight: bold;
          min-height: 13mm;
        }

        .linea-firma {
          border-top: 1px solid black;
        }

        .nombre-firma {
          margin-top: 1.5mm;
        }
      `}</style>

      {/* FORMATO PARA IMPRESIÓN */}

      <div className="area-impresion">
        <div className="hoja-impresion">
          <FormatoOrdenImpresion orden={orden} />
          <FormatoOrdenImpresion orden={orden} esCopia />
        </div>
      </div>

      <div className="no-imprimir min-h-screen bg-slate-50 p-3 md:p-6">
        <div className="mx-auto max-w-7xl space-y-4">
          <Breadcrumbs />

          {/* ENCABEZADO COMPACTO */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="rounded-lg bg-teal-100 p-2 text-teal-700">
                <Fuel size={20} />
              </span>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg font-bold text-slate-900">
                    Orden de combustible · Solicitud N.º{" "}
                    {orden.numero_solicitud}
                  </h1>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-semibold ${estado.clases}`}
                  >
                    <IconoEstado size={14} />
                    {estado.etiqueta}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Fecha {formatoFecha(orden.fecha)} · Tarjeta: {orden.tarjeta}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/ordenes-combustible"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <ArrowLeft size={15} />
                Volver
              </Link>

              {esAdministrador && orden.estado !== "anulada" && (
                <button
                  type="button"
                  onClick={() => {
                    setMotivo("");
                    setAccionPendiente("anular");
                  }}
                  disabled={procesando}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Ban size={15} />
                  Anular
                </button>
              )}

              <button
                type="button"
                onClick={imprimirOrden}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800"
              >
                <Printer size={15} />
                Generar PDF
              </button>
            </div>
          </div>

          {/* MENSAJES */}
          {error && !accionPendiente && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              {error}
            </div>
          )}

          {mensaje && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
              {mensaje}
            </div>
          )}

          {/* ALERTAS DE MOTIVO DE RECHAZO O ANULACIÓN */}
          {orden.estado === "rechazada" && orden.motivo_rechazo && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-red-800">
                <XCircle size={16} />
                Motivo del rechazo
              </div>
              <p className="mt-1 text-xs text-red-700">
                {orden.motivo_rechazo}
              </p>
            </div>
          )}

          {orden.estado === "anulada" && orden.motivo_anulacion && (
            <div className="rounded-xl border border-slate-300 bg-slate-100 px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <Ban size={16} />
                Motivo de anulación
              </div>
              <p className="mt-1 text-xs text-slate-700">
                {orden.motivo_anulacion}
              </p>
            </div>
          )}

          {/* LAYOUT PRINCIPAL DE 2 COLUMNAS */}
          <div className="grid items-start gap-4 lg:grid-cols-12">
            {/* COLUMNA IZQUIERDA: DATOS DE LA ORDEN */}
            <div className="space-y-4 lg:col-span-8">
              {/* INFORMACIÓN GENERAL */}
              <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
                  <CalendarDays size={17} className="text-teal-700" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    Información general
                  </h2>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <p className="text-[11px] font-medium uppercase text-slate-400">
                      N.º de solicitud
                    </p>
                    <p className="text-sm font-bold text-slate-900">
                      {orden.numero_solicitud}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium uppercase text-slate-400">
                      N.º de orden de combustible
                    </p>
                    <p className="text-sm font-bold text-slate-900">
                      {orden.numero_orden_combustible || "—"}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium uppercase text-slate-400">
                      N.º de ticket
                    </p>
                    <p className="text-sm font-bold text-slate-900">
                      {orden.numero_ticket || "—"}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium uppercase text-slate-400">
                      Fecha
                    </p>
                    <p className="text-sm font-semibold text-slate-800">
                      {formatoFecha(orden.fecha)}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium uppercase text-slate-400">
                      Tarjeta
                    </p>
                    <p className="text-sm font-bold text-slate-900">
                      {orden.tarjeta || "—"}
                    </p>
                  </div>
                </div>
              </section>

              {/* CONDUCTORES Y VEHÍCULO EN GRILLA COMPACTA */}
              <div className="grid gap-4 md:grid-cols-2">
                {/* CONDUCTORES */}
                <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
                    <UserRound size={17} className="text-teal-700" />
                    <h2 className="text-sm font-semibold text-slate-900">
                      Información de conductores
                    </h2>
                  </div>

                  <div className="space-y-2.5 text-sm">
                    <div>
                      <p className="text-[11px] font-medium uppercase text-slate-400">
                        Conductor responsable del vehículo
                      </p>
                      <p className="font-semibold text-slate-800">
                        {orden.nombre_conductor_responsable}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] font-medium uppercase text-slate-400">
                        Conductor de tanqueo del vehículo
                      </p>
                      <p className="font-semibold text-slate-800">
                        {orden.nombre_conductor_tanqueo}
                      </p>
                    </div>
                  </div>
                </section>

                {/* VEHÍCULO */}
                <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
                    <CarFront size={17} className="text-teal-700" />
                    <h2 className="text-sm font-semibold text-slate-900">
                      Información del vehículo
                    </h2>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-sm">
                    <div>
                      <p className="text-[11px] font-medium uppercase text-slate-400">
                        Placa
                      </p>
                      <p className="font-bold text-slate-900">{orden.placa}</p>
                    </div>

                    <div>
                      <p className="text-[11px] font-medium uppercase text-slate-400">
                        Código MTOP
                      </p>
                      <p className="text-slate-700">
                        {orden.codigo_vehiculo_mtop}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] font-medium uppercase text-slate-400">
                        Tipo de vehículo
                      </p>
                      <p className="text-slate-700">
                        {orden.nombre_tipo_vehiculo || "—"}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] font-medium uppercase text-slate-400">
                        Marca
                      </p>
                      <p className="text-slate-700">{orden.marca || "—"}</p>
                    </div>
                  </div>
                </section>
              </div>

              {/* COMBUSTIBLE */}
              <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
                  <Fuel size={17} className="text-teal-700" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    Información del combustible
                  </h2>
                </div>

                <div className="grid gap-3 text-sm sm:grid-cols-3">
                  <div>
                    <p className="text-[11px] font-medium uppercase text-slate-400">
                      Kilometraje
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-slate-800">
                      <Gauge size={14} className="text-slate-400" />
                      {formatoNumero(orden.kilometraje)} km
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium uppercase text-slate-400">
                      Cantidad suministrada
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-slate-800">
                      <Fuel size={14} className="text-slate-400" />
                      {formatoNumero(orden.cantidad_galones)} gal
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium uppercase text-slate-400">
                      Galones en el tanque
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-slate-800">
                      <Fuel size={14} className="text-slate-400" />
                      {formatoNumero(orden.galones_tanque)} gal
                    </p>
                  </div>
                </div>
              </section>
            </div>

            {/* COLUMNA DERECHA: DECISIÓN, HISTORIAL Y REGISTRO */}
            <div className="space-y-4 lg:sticky lg:top-4 lg:col-span-4">
              {/* ACCIONES DEL ADMINISTRADOR */}
              {mostrarDecision && (
                <section className="rounded-xl border border-teal-200 bg-white p-4 shadow-sm">
                  <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
                    <CheckCircle2 size={18} className="text-teal-700" />
                    <h2 className="text-sm font-semibold text-slate-900">
                      {orden.estado === "pendiente"
                        ? "Decisión de aprobación"
                        : "Reenviar orden"}
                    </h2>
                  </div>

                  {!accionEnPanel && (
                    <div className="space-y-2">
                      {orden.estado === "pendiente" && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setMotivo("");
                              setAccionPendiente("aprobar");
                            }}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
                          >
                            <CheckCircle2 size={15} />
                            Aprobar orden
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setMotivo("");
                              setAccionPendiente("rechazar");
                            }}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-800"
                          >
                            <XCircle size={15} />
                            Rechazar orden
                          </button>
                        </>
                      )}

                      {orden.estado === "rechazada" && (
                        <>
                          <p className="text-xs text-slate-500">
                            La orden volverá al estado pendiente para una
                            nueva revisión.
                          </p>

                          <button
                            type="button"
                            onClick={() => {
                              setMotivo("");
                              setAccionPendiente("reenviar");
                            }}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-amber-700"
                          >
                            <Send size={15} />
                            Reenviar orden
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {accionEnPanel && (
                    <div className="space-y-3">
                      <p className="text-xs text-slate-500">
                        {accionPendiente === "aprobar" &&
                          "¿Confirmas que deseas aprobar esta orden de combustible?"}
                        {accionPendiente === "rechazar" &&
                          "Indica el motivo por el que se rechaza esta orden."}
                        {accionPendiente === "reenviar" &&
                          "La orden volverá al estado pendiente para una nueva revisión."}
                      </p>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          {accionPendiente === "rechazar"
                            ? "Motivo del rechazo *"
                            : "Comentario (opcional)"}
                        </label>
                        <textarea
                          value={motivo}
                          onChange={(e) => setMotivo(e.target.value)}
                          rows={2}
                          maxLength={1000}
                          placeholder={
                            accionPendiente === "rechazar"
                              ? "Escribe el motivo del rechazo..."
                              : "Escribe un comentario..."
                          }
                          className={`w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:ring-2 ${
                            accionPendiente === "rechazar"
                              ? "focus:border-red-500 focus:ring-red-100"
                              : "focus:border-teal-600 focus:ring-teal-100"
                          }`}
                        />
                      </div>

                      {error && (
                        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                          {error}
                        </div>
                      )}

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={ejecutarAccion}
                          disabled={
                            procesando ||
                            (accionPendiente === "rechazar" &&
                              motivo.trim().length < 3)
                          }
                          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
                            accionPendiente === "rechazar"
                              ? "bg-red-700 hover:bg-red-800"
                              : accionPendiente === "reenviar"
                                ? "bg-amber-600 hover:bg-amber-700"
                                : "bg-emerald-700 hover:bg-emerald-800"
                          }`}
                        >
                          {procesando ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : (
                            <CheckCircle2 size={15} />
                          )}
                          {procesando ? "Procesando..." : "Confirmar"}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setAccionPendiente(null);
                            setMotivo("");
                          }}
                          disabled={procesando}
                          className="rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* HISTORIAL COMPACTO */}
              <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
                  <History size={17} className="text-teal-700" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    Historial de la orden
                  </h2>
                </div>

                {historial.length === 0 ? (
                  <p className="py-3 text-center text-xs text-slate-500">
                    Sin movimientos registrados.
                  </p>
                ) : (
                  <div className="max-h-60 space-y-3 overflow-y-auto pr-1">
                    {historial.map((movimiento) => (
                      <div
                        key={movimiento.id}
                        className="border-b border-slate-100 pb-2.5 text-xs last:border-0 last:pb-0"
                      >
                        <p className="flex items-center gap-1.5 font-semibold text-slate-800">
                          <span className="text-teal-700">
                            {iconoDecision(movimiento.decision)}
                          </span>
                          {textoDecision(movimiento.decision)}
                        </p>
                        <p className="text-slate-600">
                          {movimiento.profiles?.nombre || movimiento.usuario_id}{" "}
                          ·{" "}
                          <span className="text-[11px] text-slate-400">
                            {formatoFechaHora(movimiento.created_at)}
                          </span>
                        </p>
                        {movimiento.comentario && (
                          <p className="mt-1.5 flex gap-1.5 rounded bg-slate-50 p-2 text-slate-700">
                            <MessageSquare
                              size={13}
                              className="mt-0.5 shrink-0 text-slate-400"
                            />
                            {movimiento.comentario}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* INFORMACIÓN DEL REGISTRO */}
              <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <h2 className="mb-2.5 text-sm font-semibold text-slate-900">
                  Información del registro
                </h2>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Creación</span>
                    <span className="font-medium text-slate-700">
                      {orden.created_at
                        ? formatoFechaHora(orden.created_at)
                        : "—"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Actualización</span>
                    <span className="font-medium text-slate-700">
                      {orden.updated_at
                        ? formatoFechaHora(orden.updated_at)
                        : "—"}
                    </span>
                  </div>

                  {orden.aprobado_at && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Aprobación</span>
                      <span className="font-medium text-emerald-700">
                        {formatoFechaHora(orden.aprobado_at)}
                      </span>
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>

        {/* MODAL PARA ANULAR ORDEN */}
        {accionPendiente === "anular" && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
              <div className="mb-4 flex items-center gap-3">
                <div className="rounded-xl bg-red-50 p-3 text-red-600">
                  <Ban size={22} />
                </div>

                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Anular orden
                  </h2>
                  <p className="text-sm text-slate-500">
                    Solicitud N.º {orden.numero_solicitud}
                  </p>
                </div>
              </div>

              <p className="mb-4 text-sm text-slate-600">
                Indica el motivo por el que se anula definitivamente esta
                orden.
              </p>

              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Motivo de la anulación *
              </label>

              <textarea
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                rows={4}
                maxLength={1000}
                placeholder="Escribe el motivo de la anulación..."
                disabled={procesando}
                className="w-full resize-none rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-100"
              />

              <p className="mt-1 text-right text-xs text-slate-400">
                {motivo.length}/1000 caracteres
              </p>

              {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setAccionPendiente(null);
                    setMotivo("");
                  }}
                  disabled={procesando}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancelar
                </button>

                <button
                  type="button"
                  onClick={ejecutarAccion}
                  disabled={procesando || motivo.trim().length < 3}
                  className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {procesando ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Anulando...
                    </>
                  ) : (
                    <>
                      <Ban size={16} />
                      Confirmar anulación
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

// =====================================================
// PÁGINA PRINCIPAL CON SUSPENSE
// =====================================================

export default function DetalleOrdenCombustiblePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="flex items-center gap-3 text-slate-600">
            <Loader2 className="h-6 w-6 animate-spin text-teal-600" />
            <span className="font-medium">
              Cargando orden de combustible...
            </span>
          </div>
        </div>
      }
    >
      <ContenidoDetalleOrdenCombustible />
    </Suspense>
  );
}

"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import EmpezarLimpio from "@/components/EmpezarLimpio";
import { ArrowLeft, Printer, Fuel, Loader2, XCircle, Ban } from "lucide-react";
import { obtenerSesion } from "@/lib/sesion-cliente";
import AvisoNoImprimible from "@/components/AvisoNoImprimible";
import EstilosImpresion from "@/components/EstilosImpresion";
import Breadcrumbs from "@/components/Breadcrumbs";
import { type OrdenCombustible, type MovimientoHistorial, type Accion } from "./_componentes/tipos";
import { formatoFecha, aparienciaEstado } from "./_componentes/utilidades";
import { FormatoOrdenImpresion } from "./_componentes/FormatoOrdenImpresion";
import DatosOrdenCombustible from "./_componentes/DatosOrdenCombustible";
import PanelDecision from "./_componentes/PanelDecision";
import HistorialOrdenCombustible from "./_componentes/HistorialOrdenCombustible";
import RegistroOrdenCombustible from "./_componentes/RegistroOrdenCombustible";
import ModalAnularOrden from "./_componentes/ModalAnularOrden";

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

        const sesion = await obtenerSesion();

        if (!sesion) {
          router.replace("/login");
          return;
        }

        if (cancelado) return;

        setRol(sesion.rol);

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
            className="btn btn-secundario btn-sm mt-5"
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
      <EstilosImpresion css={`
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
          font-size: 12pt;
        }

        .fila-datos-comb {
          display: grid;
          grid-template-columns: 1fr auto 1fr;
          align-items: end;
          margin-top: 3mm;
          margin-bottom: 1mm;
          font-size: 12pt;
          font-weight: bold;
        }

        .tipo-copia {
          font-size: 12pt;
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
          font-size: 12pt;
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
          font-size: 12pt;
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

        .marca-copia {
            position: absolute;
            top: 90%;
            bottom: 0;
            left: 35%;
            color: #bdbdbd;
            font-size: 28pt;
            letter-spacing: 8px;
            font-weight: normal;
            z-index: -1;
          }
      `} />

      {/* FORMATO PARA IMPRESIÓN */}

      <div className="area-impresion">
        <div className="hoja-impresion">
          {/* El formato solo se carga si está aprobada (también para Ctrl+P). */}
          {orden.estado === "aprobada" ? (
            <>
              <FormatoOrdenImpresion orden={orden} />
              <FormatoOrdenImpresion orden={orden} esCopia />
            </>
          ) : (
            <AvisoNoImprimible estado={orden.estado} />
          )}
        </div>
      </div>

      <div className="no-imprimir min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-5">
          <Breadcrumbs />

          {/* ENCABEZADO */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
                <Fuel size={25} />
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg font-bold text-slate-900">
                    Orden de combustible · Solicitud N.º{" "}
                    {orden.numero_solicitud}
                  </h1>
                  <span
                    className={`badge ${estado.clases}`}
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
                className="btn btn-secundario btn-sm"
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
                  className="btn btn-peligro btn-sm"
                >
                  <Ban size={15} />
                  Anular
                </button>
              )}

              {orden.estado === "aprobada" && (
                <button
                  type="button"
                  onClick={imprimirOrden}
                  className="btn btn-primario btn-sm"
                >
                  <Printer size={15} />
                  Generar PDF
                </button>
              )}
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
            <DatosOrdenCombustible
              orden={orden}
            />

            {/* COLUMNA DERECHA: DECISIÓN, HISTORIAL Y REGISTRO */}
            <div className="space-y-4 lg:sticky lg:top-4 lg:col-span-4">
              <PanelDecision
                orden={orden}
                mostrarDecision={mostrarDecision}
                accionEnPanel={accionEnPanel}
                accionPendiente={accionPendiente}
                setAccionPendiente={setAccionPendiente}
                motivo={motivo}
                setMotivo={setMotivo}
                procesando={procesando}
                error={error}
                ejecutarAccion={ejecutarAccion}
              />

              <HistorialOrdenCombustible
                historial={historial}
              />

              <RegistroOrdenCombustible
                orden={orden}
              />
            </div>
          </div>
        </div>

        <ModalAnularOrden
          orden={orden}
          accionPendiente={accionPendiente}
          setAccionPendiente={setAccionPendiente}
          motivo={motivo}
          setMotivo={setMotivo}
          procesando={procesando}
          error={error}
          ejecutarAccion={ejecutarAccion}
        />
      </div>
    </>
  );
}

// =====================================================
// PÁGINA PRINCIPAL CON SUSPENSE
// =====================================================

function ContenidoDetalleOrdenCombustiblePage() {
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

// Al salir se borra lo escrito: la próxima visita empieza limpia.
export default function DetalleOrdenCombustiblePage() {
  return (
    <EmpezarLimpio>
      <ContenidoDetalleOrdenCombustiblePage />
    </EmpezarLimpio>
  );
}

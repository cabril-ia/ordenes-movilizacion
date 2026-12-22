"use client";
import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import EmpezarLimpio from "@/components/EmpezarLimpio";
import Breadcrumbs from "@/components/Breadcrumbs";
import { ClipboardList, Loader2, XCircle, Ban, Trash2, Printer } from "lucide-react";
import { obtenerSesion } from "@/lib/sesion-cliente";
import AvisoNoImprimible from "@/components/AvisoNoImprimible";
import EstilosImpresion from "@/components/EstilosImpresion";
import { type Orden, type RegistroHistorial, type RespuestaDetalle } from "./_componentes/tipos";
import { aparienciaEstado, formatoFecha } from "./_componentes/utilidades";
import { FormatoOrdenImpresion } from "./_componentes/FormatoOrdenImpresion";
import DatosOrden from "./_componentes/DatosOrden";
import PanelAprobacion from "./_componentes/PanelAprobacion";
import HistorialOrden from "./_componentes/HistorialOrden";
import RegistroOrden from "./_componentes/RegistroOrden";
import ModalAnularOrden from "./_componentes/ModalAnularOrden";

// =====================================================
// COMPONENTE PRINCIPAL
// =====================================================

function DetalleOrdenContenido() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const ordenId = params.id;

  const [orden, setOrden] = useState<Orden | null>(null);
  const [historial, setHistorial] = useState<RegistroHistorial[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [rolUsuario, setRolUsuario] = useState("");
  const [procesandoAccion, setProcesandoAccion] = useState(false);
  const [motivoRechazo, setMotivoRechazo] = useState("");
  const [comentarioAprobacion, setComentarioAprobacion] = useState("");
  const [motivoAnulacion, setMotivoAnulacion] = useState("");
  const [mostrarAnulacion, setMostrarAnulacion] = useState(false);
  const [errorAccion, setErrorAccion] = useState("");
  const [mensajeAccion, setMensajeAccion] = useState("");

  useEffect(() => {
    let cancelado = false;

    async function cargarDetalle() {
      try {
        setCargando(true);
        setError("");

        // Verificar sesión (compartida entre pantallas)
        const sesion = await obtenerSesion();

        if (!sesion) {
          router.replace("/login");
          return;
        }

        if (cancelado) return;

        setRolUsuario(sesion.rol);

        // Consultar el detalle después de validar el acceso
        const respuesta = await fetch(`/api/ordenes/${ordenId}`, {
          cache: "no-store",
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
          throw new Error(
            resultado.error || "No se pudo consultar la orden."
          );
        }

        const datos = resultado as RespuestaDetalle;

        if (!datos.data?.orden) {
          throw new Error("No se encontró la información de la orden.");
        }

        if (!cancelado) {
          setOrden(datos.data.orden);
          setHistorial(datos.data.historial ?? []);
        }
      } catch (err) {
        if (!cancelado) {
          setError(
            err instanceof Error
              ? err.message
              : "Ocurrió un error al consultar la orden."
          );
        }
      } finally {
        if (!cancelado) {
          setCargando(false);
        }
      }
    }

    if (ordenId) {
      void cargarDetalle();
    }

    return () => {
      cancelado = true;
    };
  }, [ordenId, router]);

  async function manejarDecision(accion: "aprobar" | "rechazar") {
    setErrorAccion("");
    setMensajeAccion("");

    if (accion === "rechazar" && motivoRechazo.trim().length < 3) {
      setErrorAccion(
        "Debes ingresar un motivo de rechazo de al menos 3 caracteres."
      );
      return;
    }

    try {
      setProcesandoAccion(true);

      const respuesta = await fetch(`/api/ordenes/${ordenId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          accion === "aprobar"
            ? {
                accion: "aprobar",
                comentario: comentarioAprobacion.trim() || null,
              }
            : {
                accion: "rechazar",
                motivo: motivoRechazo.trim(),
              }
        ),
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudo procesar la decisión."
        );
      }

      const respuestaDetalle = await fetch(`/api/ordenes/${ordenId}`, {
        cache: "no-store",
      });

      const datosDetalle = await respuestaDetalle.json();

      if (!respuestaDetalle.ok || !datosDetalle.data?.orden) {
        throw new Error(
          "La decisión se procesó, pero no se pudo actualizar la información."
        );
      }

      setOrden(datosDetalle.data.orden);
      setHistorial(datosDetalle.data.historial ?? []);

      setMotivoRechazo("");
      setComentarioAprobacion("");

      setMensajeAccion(
        accion === "aprobar"
          ? "La orden se aprobó correctamente."
          : "La orden se rechazó correctamente."
      );
    } catch (err) {
      setErrorAccion(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al procesar la decisión."
      );
    } finally {
      setProcesandoAccion(false);
    }
  }

  async function manejarAnulacion() {
    const motivo = motivoAnulacion.trim();

    if (motivo.length < 3) {
      setErrorAccion("Debes escribir un motivo de al menos 3 caracteres.");
      return;
    }

    if (rolUsuario !== "administrador") {
      setErrorAccion("Solo el administrador puede anular órdenes.");
      return;
    }

    setProcesandoAccion(true);
    setErrorAccion("");
    setMensajeAccion("");

    try {
      const respuesta = await fetch(`/api/ordenes/${ordenId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          accion: "anular",
          motivo,
        }),
      });

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo anular la orden.");
      }

      const respuestaDetalle = await fetch(`/api/ordenes/${ordenId}`, {
        cache: "no-store",
      });
      const datosDetalle = await respuestaDetalle.json();

      if (!respuestaDetalle.ok || !datosDetalle.data?.orden) {
        throw new Error(
          datosDetalle.error ||
            "La orden se anuló, pero no se pudo actualizar la vista."
        );
      }

      setOrden(datosDetalle.data.orden);
      setHistorial(datosDetalle.data.historial || []);
      setMotivoAnulacion("");
      setMostrarAnulacion(false);
      setMensajeAccion("La orden se anuló correctamente.");
    } catch (err) {
      setErrorAccion(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al anular la orden."
      );
    } finally {
      setProcesandoAccion(false);
    }
  }

  if (cargando) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-3 text-slate-500">
          <Loader2 size={24} className="animate-spin text-teal-700" />
          Consultando información de la orden...
        </div>
      </div>
    );
  }

  if (error || !orden) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600">
            <XCircle size={25} />
          </div>

          <h1 className="text-xl font-bold text-slate-900">
            No se puede consultar la orden
          </h1>

          <p className="mt-3 text-sm text-red-700">
            {error || "No se encontró la orden solicitada."}
          </p>
        </div>
      </div>
    );
  }

  const estado = aparienciaEstado[orden.estado];
  const IconoEstado = estado.icono;
  const esPendienteAdmin =
    orden.estado === "pendiente" && rolUsuario === "administrador";

  return (
    <>
      <EstilosImpresion css={`
        @page {
          size: A4 portrait;
          margin: 8mm;
        }

        @media print {
          body {
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
          }

          .orden-print {
            display: flex !important;
            flex-direction: column;
            justify-content: space-between;
            width: 100%;
            height: 281mm;
            color: black;
            font-family: Arial, sans-serif;
          }

          .copia-orden {
            position: relative;
            /* La marca COPIA (z-index -1) queda detrás del texto, pero no
               detrás del fondo blanco de la página. */
            isolation: isolate;
            height: 132mm;
            width: 100%;
            break-inside: avoid;
            page-break-inside: avoid;
          }

          .tabla-orden {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
            font-size: 8pt;
          }

          .tabla-orden th,
          .tabla-orden td {
            border: 1px solid black;
            padding: 4px 3px;
            text-align: center;
            vertical-align: middle;
            overflow-wrap: anywhere;
          }

          .tabla-orden th {
            font-weight: bold;
          }

          .encabezado-institucional {
            font-size: 11pt;
            height: 9mm;
          }

          .titulo-orden {
            font-size: 10pt;
            height: 8mm;
          }

          .siglas-conductor {
            font-size: 25pt;
            font-weight: normal;
            width: 19%;
          }

          .celda-label {
            font-weight: bold;
            font-size: 7.5pt;
          }

          .celda-centrada {
            text-align: center;
          }

          .fila-datos {
            height: 22mm;
          }

          .firmas-orden {
            display: flex;
            justify-content: space-between;
            margin-top: 22mm;
            padding: 0 8mm;
            font-size: 8pt;
            font-weight: bold;
            text-align: center;
          }

          .marca-copia {
            position: absolute;
            bottom: 0;
            left: 35%;
            color: #bdbdbd;
            font-size: 28pt;
            letter-spacing: 8px;
            font-weight: normal;
            z-index: -1;
          }

          .print\\:hidden {
            display: none !important;
          }
        }
      `} />

      <div className="orden-print hidden print:block">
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

      <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8 print:hidden">
        <div className="mx-auto max-w-7xl space-y-5">
          <Breadcrumbs />

          {/* ENCABEZADO */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
                <ClipboardList size={25} />
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg font-bold text-slate-900">
                    Orden N.º {orden.numero_orden}
                  </h1>
                  <span
                    className={`badge ${estado.clases}`}
                  >
                    <IconoEstado size={14} />
                    {estado.etiqueta}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Fecha {formatoFecha(orden.fecha)} · Unidad:{" "}
                  {orden.unidad_administrativa}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {rolUsuario === "administrador" && orden.estado !== "anulada" && (
                <button
                  type="button"
                  onClick={() => {
                    setMostrarAnulacion(true);
                    setMotivoAnulacion("");
                    setErrorAccion("");
                    setMensajeAccion("");
                  }}
                  disabled={procesandoAccion}
                  className="btn btn-peligro btn-sm"
                >
                  <Trash2 size={15} />
                  Anular
                </button>
              )}

              {orden.estado === "aprobada" && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn btn-primario btn-sm"
                >
                  <Printer size={15} />
                  Generar PDF
                </button>
              )}
            </div>
          </div>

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

          {/* LAYOUT PRINCIPAL DE 2 COLUMNAS PARA EVITAR DESPLAZAMIENTO */}
          <div className="grid items-start gap-4 lg:grid-cols-12">
            {/* COLUMNA IZQUIERDA: DATOS DE LA ORDEN */}
            <div className="space-y-4 lg:col-span-8">
              <DatosOrden
                orden={orden}
              />
            </div>

            {/* COLUMNA DERECHA FIJA: DECISIÓN RÁPIDA, HISTORIAL Y REGISTRO */}
            <div className="space-y-4 lg:sticky lg:top-4 lg:col-span-4">
              <PanelAprobacion
                esPendienteAdmin={esPendienteAdmin}
                comentarioAprobacion={comentarioAprobacion}
                setComentarioAprobacion={setComentarioAprobacion}
                motivoRechazo={motivoRechazo}
                setMotivoRechazo={setMotivoRechazo}
                procesandoAccion={procesandoAccion}
                errorAccion={errorAccion}
                mensajeAccion={mensajeAccion}
                manejarDecision={manejarDecision}
              />

              <HistorialOrden
                historial={historial}
              />

              <RegistroOrden
                orden={orden}
              />
            </div>
          </div>
        </div>

        <ModalAnularOrden
          orden={orden}
          mostrarAnulacion={mostrarAnulacion}
          setMostrarAnulacion={setMostrarAnulacion}
          motivoAnulacion={motivoAnulacion}
          setMotivoAnulacion={setMotivoAnulacion}
          procesandoAccion={procesandoAccion}
          errorAccion={errorAccion}
          setErrorAccion={setErrorAccion}
          manejarAnulacion={manejarAnulacion}
        />
      </div>
    </>
  );
}

// =====================================================
// PÁGINA CON SUSPENSE PARA NEXT.JS
// =====================================================

function ContenidoDetalleOrdenPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50">
          <Loader2 size={32} className="animate-spin text-teal-700" />
        </div>
      }
    >
      <DetalleOrdenContenido />
    </Suspense>
  );
}

// Al salir se borra lo escrito: la próxima visita empieza limpia.
export default function DetalleOrdenPage() {
  return (
    <EmpezarLimpio>
      <ContenidoDetalleOrdenPage />
    </EmpezarLimpio>
  );
}

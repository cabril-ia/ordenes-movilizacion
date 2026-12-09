"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import {
  ClipboardList,
  Loader2,
  CalendarDays,
  UserRound,
  CarFront,
  Clock3,
  MapPin,
  FileText,
  CheckCircle2,
  XCircle,
  Ban,
  History,
  Building2,
  Gauge,
  Truck,
  Trash2,
  Printer,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

// =====================================================
// TIPOS
// =====================================================

type EstadoOrden =
  | "borrador"
  | "pendiente"
  | "aprobada"
  | "rechazada"
  | "anulada";

type Orden = {
  id: string;
  numero_orden: number;
  tarjeta: string | null;
  fecha: string;
  unidad_administrativa: string;
  cedula_conductor: string;
  nombre_conductor: string;
  puesto_conductor: string;
  placa_vehiculo: string;
  registro_vehiculo: string;
  funcionario_id: string | null;
  nombre_funcionario: string | null;
  cargo_funcionario: string | null;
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

type RegistroHistorial = {
  id: string;
  usuario_id: string;
  decision: string;
  comentario: string | null;
  created_at: string;
  nombre_usuario: string;
};

type RespuestaDetalle = {
  data: {
    orden: Orden;
    historial: RegistroHistorial[];
  };
};

// =====================================================
// CONFIGURACIÓN DE ESTADOS
// =====================================================

const aparienciaEstado: Record<
  EstadoOrden,
  { etiqueta: string; clases: string; icono: typeof Clock3 }
> = {
  borrador: {
    etiqueta: "Borrador",
    clases: "bg-slate-100 text-slate-700",
    icono: FileText,
  },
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

// =====================================================
// FUNCIONES DE FORMATO
// =====================================================

function formatoFecha(fecha: string) {
  if (!fecha) return "—";

  const [anio, mes, dia] = fecha.split("-");

  if (!anio || !mes || !dia) return fecha;

  return `${dia}/${mes}/${anio}`;
}

function formatoFechaHora(fecha: string) {
  if (!fecha) return "—";

  return new Date(fecha).toLocaleString("es-EC", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatoHora(hora: string | null) {
  return hora ? hora.slice(0, 5) : "No registrada";
}

function formatoKilometraje(valor: number | null) {
  if (valor === null) return "No registrado";

  return (
    new Intl.NumberFormat("es-EC", {
      maximumFractionDigits: 2,
    }).format(valor) + " km"
  );
}

function obtenerSiglas(nombre: string) {
  const partes = nombre.trim().split(/\s+/);

  if (partes.length === 0 || !partes[0]) return "";

  // Formato del nombre: nombres + primer apellido + segundo apellido.
  // Se usa la inicial del primer nombre y la del primer apellido
  // (penúltima palabra). Con solo dos palabras, la segunda es el apellido.
  // Ej.: "Daniel Fernando Salinas Carrion" → "DS".
  const primera = partes[0][0];
  const indiceApellido =
    partes.length >= 3 ? partes.length - 2 : partes.length - 1;
  const apellido = indiceApellido > 0 ? partes[indiceApellido][0] : "";

  return `${primera}${apellido}`.toUpperCase();
}

function FormatoOrdenImpresion({
  orden,
  esCopia = false,
}: {
  orden: Orden;
  esCopia?: boolean;
}) {
  return (
    <div className={`copia-orden ${esCopia ? "copia-secundaria" : ""}`}>
      <table className="tabla-orden">
        <tbody>
          <tr>
            <th colSpan={7} className="encabezado-institucional">
              MINISTERIO DE INFRAESTRUCTURA Y TECNOLOGIA
            </th>
            <td rowSpan={3} className="siglas-conductor">
              {obtenerSiglas(orden.nombre_conductor)}
            </td>
          </tr>

          <tr>
            <th colSpan={7} className="titulo-orden">
              ORDEN DE MOVILIZACIÓN
            </th>
          </tr>

          <tr>
            <td className="celda-label">FECHA</td>
            <td colSpan={3} className="celda-centrada">
              {formatoFecha(orden.fecha)}
            </td>
            <td colSpan={3} className="celda-centrada">
              {orden.numero_orden}
            </td>
          </tr>

          <tr>
            <td className="celda-label">UNIDAD ADMINISTRATIVA</td>
            <td colSpan={7}>{orden.unidad_administrativa}</td>
          </tr>

          <tr>
            <td className="celda-label">VEHICULO No.</td>
            <td colSpan={2} className="celda-centrada">
              {orden.placa_vehiculo}
            </td>
            <td className="celda-label">NOMBRE DEL CONDUCTOR</td>
            <td colSpan={4} className="celda-centrada">
              {orden.nombre_conductor}
            </td>
          </tr>

          <tr>
            <td className="celda-label">REGISTRO No.</td>
            <td colSpan={2} className="celda-centrada">
              {orden.registro_vehiculo}
            </td>
            <td className="celda-label">NOMBRE DEL SOLICITANTE</td>
            <td colSpan={4} className="celda-centrada">
              {orden.nombre_funcionario || "—"}
              {orden.cargo_funcionario ? ` - ${orden.cargo_funcionario}` : ""}
            </td>
          </tr>

          <tr>
            <th colSpan={2}>HORA</th>
            <th colSpan={2}>KILOMETRAJE</th>
            <th rowSpan={2} colSpan={2}>
              DESTINO
            </th>
            <th rowSpan={2} colSpan={2}>
              OBSERVACIONES
            </th>
          </tr>

          <tr>
            <th>SALIDA</th>
            <th>LLEGADA</th>
            <th>SALIDA</th>
            <th>LLEGADA</th>
          </tr>

          <tr className="fila-datos">
            <td>{formatoHora(orden.hora_salida)}</td>
            <td>{orden.hora_llegada ? formatoHora(orden.hora_llegada) : ""}</td>
            <td>{orden.kilometraje_salida ?? ""}</td>
            <td>{orden.kilometraje_llegada ?? ""}</td>
            <td colSpan={2}>{orden.destino}</td>
            <td colSpan={2}>{orden.observaciones || ""}</td>
          </tr>
        </tbody>
      </table>

      <div className="firmas-orden">
        <div>
          SOLICITADO POR EL
          <br />
          CONDUCTOR
        </div>

        <div>FUNCIONARIO RESPONSABLE</div>
      </div>

      {esCopia && <div className="marca-copia">C O P I A</div>}
    </div>
  );
}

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

        // Verificar perfil y estado del usuario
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

        // Solo administrador y operador pueden acceder
        if (perfil.rol !== "administrador" && perfil.rol !== "operador") {
          router.replace("/");
          return;
        }

        if (cancelado) return;

        setRolUsuario(perfil.rol);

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

  async function manejarEnvio() {
    setErrorAccion("");
    setMensajeAccion("");

    try {
      setProcesandoAccion(true);

      const respuesta = await fetch(`/api/ordenes/${ordenId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          accion: "enviar",
        }),
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error || "No se pudo enviar la orden para aprobación."
        );
      }

      const respuestaDetalle = await fetch(`/api/ordenes/${ordenId}`, {
        cache: "no-store",
      });

      const datosDetalle = await respuestaDetalle.json();

      if (!respuestaDetalle.ok || !datosDetalle.data?.orden) {
        throw new Error(
          "La orden se envió, pero no se pudo actualizar su información."
        );
      }

      setOrden(datosDetalle.data.orden);
      setHistorial(datosDetalle.data.historial ?? []);

      setMensajeAccion("La orden se envió para aprobación correctamente.");
    } catch (err) {
      setErrorAccion(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al enviar la orden."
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
  const esBorradorOperador =
    orden.estado === "borrador" &&
    (rolUsuario === "operador" || rolUsuario === "administrador");

  return (
    <>
      <style>{`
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
      `}</style>

      <div className="orden-print hidden print:block">
        <FormatoOrdenImpresion orden={orden} />
        <FormatoOrdenImpresion orden={orden} esCopia />
      </div>

      <div className="min-h-screen bg-slate-50 p-3 md:p-6 print:hidden">
        <div className="mx-auto max-w-7xl space-y-4">
          <Breadcrumbs />

          {/* ENCABEZADO COMPACTO */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="rounded-lg bg-teal-100 p-2 text-teal-700">
                <ClipboardList size={20} />
              </span>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg font-bold text-slate-900">
                    Orden N.º {orden.numero_orden}
                  </h1>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-semibold ${estado.clases}`}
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
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 size={15} />
                  Anular
                </button>
              )}

              {orden.estado === "aprobada" && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800"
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
                      Número de orden
                    </p>
                    <p className="text-sm font-bold text-slate-900">
                      N.º {orden.numero_orden}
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

                  <div>
                    <p className="text-[11px] font-medium uppercase text-slate-400">
                      Fecha
                    </p>
                    <p className="text-sm font-semibold text-slate-800">
                      {formatoFecha(orden.fecha)}
                    </p>
                  </div>

                  <div className="sm:col-span-3">
                    <p className="text-[11px] font-medium uppercase text-slate-400">
                      Unidad administrativa
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                      <Building2 size={15} className="shrink-0 text-slate-400" />
                      {orden.unidad_administrativa}
                    </p>
                  </div>
                </div>
              </section>

              {/* SOLICITANTE, CONDUCTOR Y VEHÍCULO EN GRILLA COMPACTA */}
              <div className="grid gap-4 md:grid-cols-2">
                {/* FUNCIONARIO SOLICITANTE */}
                <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
                    <UserRound size={17} className="text-teal-700" />
                    <h2 className="text-sm font-semibold text-slate-900">
                      Funcionario solicitante
                    </h2>
                  </div>

                  <div className="space-y-2.5 text-sm">
                    <div>
                      <p className="text-[11px] font-medium uppercase text-slate-400">
                        Nombre del solicitante
                      </p>
                      <p className="font-semibold text-slate-800">
                        {orden.nombre_funcionario || "No registrado"}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] font-medium uppercase text-slate-400">
                        Cargo del solicitante
                      </p>
                      <p className="text-slate-700">
                        {orden.cargo_funcionario || "No registrado"}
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

                  <div className="space-y-2.5 text-sm">
                    <div>
                      <p className="text-[11px] font-medium uppercase text-slate-400">
                        Placa
                      </p>
                      <p className="font-bold text-slate-900">
                        {orden.placa_vehiculo}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] font-medium uppercase text-slate-400">
                        Registro
                      </p>
                      <p className="text-slate-700">
                        {orden.registro_vehiculo}
                      </p>
                    </div>
                  </div>
                </section>
              </div>

              {/* CONDUCTOR */}
              <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
                  <UserRound size={17} className="text-teal-700" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    Información del conductor
                  </h2>
                </div>

                <div className="grid gap-3 text-sm sm:grid-cols-3">
                  <div>
                    <p className="text-[11px] font-medium uppercase text-slate-400">
                      Nombre completo
                    </p>
                    <p className="font-semibold text-slate-800">
                      {orden.nombre_conductor}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium uppercase text-slate-400">
                      Cédula
                    </p>
                    <p className="text-slate-700">{orden.cedula_conductor}</p>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium uppercase text-slate-400">
                      Cargo
                    </p>
                    <p className="text-slate-700">{orden.puesto_conductor}</p>
                  </div>
                </div>
              </section>

              {/* DATOS DE MOVILIZACIÓN */}
              <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
                  <Truck size={17} className="text-teal-700" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    Datos de movilización
                  </h2>
                </div>

                <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <p className="text-[11px] font-medium uppercase text-slate-400">
                      Hora de salida
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-slate-800">
                      <Clock3 size={14} className="text-slate-400" />
                      {formatoHora(orden.hora_salida)}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium uppercase text-slate-400">
                      Hora de llegada
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-slate-800">
                      <Clock3 size={14} className="text-slate-400" />
                      {formatoHora(orden.hora_llegada)}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium uppercase text-slate-400">
                      Kilometraje salida
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-slate-800">
                      <Gauge size={14} className="text-slate-400" />
                      {formatoKilometraje(orden.kilometraje_salida)}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium uppercase text-slate-400">
                      Kilometraje llegada
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-slate-800">
                      <Gauge size={14} className="text-slate-400" />
                      {formatoKilometraje(orden.kilometraje_llegada)}
                    </p>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-4">
                    <p className="text-[11px] font-medium uppercase text-slate-400">
                      Destino
                    </p>
                    <p className="mt-0.5 flex items-start gap-1.5 font-semibold text-slate-800">
                      <MapPin
                        size={15}
                        className="mt-0.5 shrink-0 text-teal-700"
                      />
                      {orden.destino}
                    </p>
                  </div>

                  {orden.observaciones && (
                    <div className="sm:col-span-2 lg:col-span-4">
                      <p className="text-[11px] font-medium uppercase text-slate-400">
                        Observaciones
                      </p>
                      <p className="mt-0.5 whitespace-pre-wrap text-xs text-slate-700">
                        {orden.observaciones}
                      </p>
                    </div>
                  )}
                </div>
              </section>
            </div>

            {/* COLUMNA DERECHA FIJA: DECISIÓN RÁPIDA, HISTORIAL Y REGISTRO */}
            <div className="space-y-4 lg:sticky lg:top-4 lg:col-span-4">
              {/* ACCIONES DE APROBACIÓN EN PARTE SUPERIOR */}
              {esPendienteAdmin && (
                <section className="rounded-xl border border-teal-200 bg-white p-4 shadow-sm">
                  <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
                    <CheckCircle2 size={18} className="text-teal-700" />
                    <h2 className="text-sm font-semibold text-slate-900">
                      Decisión de aprobación
                    </h2>
                  </div>

                  {errorAccion && (
                    <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                      {errorAccion}
                    </div>
                  )}

                  {mensajeAccion && (
                    <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                      {mensajeAccion}
                    </div>
                  )}

                  <div className="space-y-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Comentario de aprobación (opcional)
                      </label>
                      <textarea
                        value={comentarioAprobacion}
                        onChange={(e) => setComentarioAprobacion(e.target.value)}
                        maxLength={1000}
                        rows={2}
                        placeholder="Comentario opcional..."
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => manejarDecision("aprobar")}
                      disabled={procesandoAccion}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {procesandoAccion ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <CheckCircle2 size={15} />
                      )}
                      Aprobar orden
                    </button>

                    <div className="border-t border-slate-100 pt-3">
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Motivo del rechazo *
                      </label>
                      <textarea
                        value={motivoRechazo}
                        onChange={(e) => setMotivoRechazo(e.target.value)}
                        maxLength={1000}
                        rows={2}
                        placeholder="Motivo si rechazas la orden..."
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
                      />

                      <button
                        type="button"
                        onClick={() => manejarDecision("rechazar")}
                        disabled={procesandoAccion}
                        className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {procesandoAccion ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : (
                          <XCircle size={15} />
                        )}
                        Rechazar orden
                      </button>
                    </div>
                  </div>
                </section>
              )}

              {/* ACCIÓN PARA ENVIAR BORRADOR A APROBACIÓN */}
              {esBorradorOperador && (
                <section className="rounded-xl border border-amber-200 bg-white p-4 shadow-sm">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Enviar orden para aprobación
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Verifica los datos antes de enviarla a revisión.
                  </p>

                  <button
                    type="button"
                    onClick={manejarEnvio}
                    disabled={procesandoAccion}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {procesandoAccion ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <CheckCircle2 size={15} />
                    )}
                    Enviar a aprobación
                  </button>

                  {errorAccion && (
                    <div className="mt-2.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                      {errorAccion}
                    </div>
                  )}

                  {mensajeAccion && (
                    <div className="mt-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                      {mensajeAccion}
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
                    {historial.map((registro) => (
                      <div
                        key={registro.id}
                        className="border-b border-slate-100 pb-2.5 text-xs last:border-0 last:pb-0"
                      >
                        <p className="font-semibold text-slate-800">
                          {registro.decision === "enviada"
                            ? "Orden enviada para aprobación"
                            : registro.decision === "reenviada"
                              ? "Orden reenviada para aprobación"
                              : registro.decision === "aprobada"
                                ? "Orden aprobada"
                                : registro.decision === "rechazada"
                                  ? "Orden rechazada"
                                  : registro.decision}
                        </p>
                        <p className="text-slate-600">
                          {registro.nombre_usuario} ·{" "}
                          <span className="text-[11px] text-slate-400">
                            {formatoFechaHora(registro.created_at)}
                          </span>
                        </p>
                        {registro.comentario && (
                          <p className="mt-1.5 rounded bg-slate-50 p-2 text-slate-700">
                            {registro.comentario}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* FECHAS DE REGISTRO COMPACTAS */}
              <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <h2 className="mb-2.5 text-sm font-semibold text-slate-900">
                  Información del registro
                </h2>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Creación</span>
                    <span className="font-medium text-slate-700">
                      {formatoFechaHora(orden.created_at)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Actualización</span>
                    <span className="font-medium text-slate-700">
                      {formatoFechaHora(orden.updated_at)}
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
        {mostrarAnulacion && (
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
                    Orden #{orden.numero_orden}
                  </p>
                </div>
              </div>

              <p className="mb-4 text-sm text-slate-600">
                La orden cambiará al estado anulada, pero su registro se
                conservará en el sistema.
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
                disabled={procesandoAccion}
                className="w-full resize-none rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-100"
              />

              <p className="mt-1 text-right text-xs text-slate-400">
                {motivoAnulacion.length}/1000 caracteres
              </p>

              {errorAccion && (
                <p className="mt-3 text-sm text-red-600">{errorAccion}</p>
              )}

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setMostrarAnulacion(false);
                    setMotivoAnulacion("");
                    setErrorAccion("");
                  }}
                  disabled={procesandoAccion}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancelar
                </button>

                <button
                  type="button"
                  onClick={() => void manejarAnulacion()}
                  disabled={
                    procesandoAccion || motivoAnulacion.trim().length < 3
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {procesandoAccion ? (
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
    </>
  );
}

// =====================================================
// PÁGINA CON SUSPENSE PARA NEXT.JS
// =====================================================

export default function DetalleOrdenPage() {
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
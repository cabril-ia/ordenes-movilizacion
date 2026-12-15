import { Clock3, CheckCircle2, XCircle, Ban } from "lucide-react";
import { type EstadoOrden } from "./tipos";

// =====================================================
// CONFIGURACIÓN DE ESTADOS
// =====================================================

export const aparienciaEstado: Record<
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

// =====================================================
// FUNCIONES DE FORMATO
// =====================================================

export function formatoFecha(fecha: string) {
  if (!fecha) return "—";

  const [anio, mes, dia] = fecha.split("-");

  if (!anio || !mes || !dia) return fecha;

  return `${dia}/${mes}/${anio}`;
}

export function formatoFechaHora(fecha: string) {
  if (!fecha) return "—";

  return new Date(fecha).toLocaleString("es-EC", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function formatoHora(hora: string | null) {
  return hora ? hora.slice(0, 5) : "No registrada";
}

export function formatoKilometraje(valor: number | null) {
  if (valor === null) return "No registrado";

  return (
    new Intl.NumberFormat("es-EC", {
      maximumFractionDigits: 2,
    }).format(valor) + " km"
  );
}

export function obtenerSiglas(nombre: string) {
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

import {
  CheckCircle2,
  XCircle,
  Ban,
  Send,
  Clock3,
  History,
  RefreshCw,
} from "lucide-react";
import { type EstadoOrden } from "./tipos";

// =====================================================
// FUNCIONES AUXILIARES
// =====================================================

export function formatoFecha(fecha: string) {
  if (!fecha) return "—";

  const [anio, mes, dia] = fecha.split("-");

  return `${dia}/${mes}/${anio}`;
}

export function formatoNumero(valor: number | string | null | undefined) {
  if (valor === null || valor === undefined || valor === "") {
    return "0";
  }

  return Number(valor).toLocaleString("es-EC", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatoFechaHora(fecha: string) {
  return new Date(fecha).toLocaleString("es-EC", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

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

export function iconoDecision(decision: string) {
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

export function textoDecision(decision: string) {
  const etiquetas: Record<string, string> = {
    enviada: "Orden enviada",
    reenviada: "Orden reenviada",
    aprobada: "Orden aprobada",
    rechazada: "Orden rechazada",
    anulada: "Orden anulada",
  };

  return etiquetas[decision] ?? decision;
}

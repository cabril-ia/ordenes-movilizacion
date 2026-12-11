import { AlertTriangle, CalendarClock, CheckCircle2 } from "lucide-react";
import {
  DIAS_AVISO_VENCIMIENTO,
  obtenerEstadoVigencia,
} from "@/lib/vencimientos";

// Etiqueta de color para una fecha de vigencia (licencia o matrícula).
export function EtiquetaVigencia({ fecha }: { fecha: string | null }) {
  const { estado, dias } = obtenerEstadoVigencia(fecha);

  if (estado === "sin_fecha" || dias === null) return null;

  if (estado === "vencida") {
    return (
      <span className="badge mt-1 bg-red-50 px-2 py-0.5 font-medium text-red-700">
        <AlertTriangle size={12} />
        Vencida hace {Math.abs(dias)} {Math.abs(dias) === 1 ? "día" : "días"}
      </span>
    );
  }

  if (estado === "por_vencer") {
    return (
      <span className="badge mt-1 bg-amber-50 px-2 py-0.5 font-medium text-amber-700">
        <CalendarClock size={12} />
        {dias === 0 ? "Vence hoy" : `Vence en ${dias} ${dias === 1 ? "día" : "días"}`}
      </span>
    );
  }

  return (
    <span className="badge mt-1 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
      <CheckCircle2 size={12} />
      Vigente
    </span>
  );
}

// Aviso general arriba del listado con cuántos registros activos están vencidos o por vencer.
export function ResumenVencimientos({
  fechas,
  queVence,
  sujeto,
}: {
  fechas: (string | null)[];
  queVence: string; // ej. "licencia"
  sujeto: [string, string]; // ej. ["conductor", "conductores"]
}) {
  let vencidas = 0;
  let porVencer = 0;

  for (const fecha of fechas) {
    const { estado } = obtenerEstadoVigencia(fecha);
    if (estado === "vencida") vencidas++;
    if (estado === "por_vencer") porVencer++;
  }

  if (vencidas === 0 && porVencer === 0) return null;

  const nombre = (n: number) => (n === 1 ? sujeto[0] : sujeto[1]);
  const peligro = vencidas > 0;

  return (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${
        peligro
          ? "border-red-200 bg-red-50 text-red-800"
          : "border-amber-200 bg-amber-50 text-amber-800"
      }`}
    >
      <AlertTriangle size={20} className="mt-0.5 shrink-0" />
      <div>
        <p className="font-semibold">Revisa las fechas de vigencia</p>
        <p className="mt-0.5">
          {vencidas > 0 && (
            <>
              <strong>{vencidas}</strong> {nombre(vencidas)} con {queVence}{" "}
              vencida.{" "}
            </>
          )}
          {porVencer > 0 && (
            <>
              <strong>{porVencer}</strong> {nombre(porVencer)} con {queVence}{" "}
              por vencer en los próximos {DIAS_AVISO_VENCIMIENTO} días.
            </>
          )}
        </p>
      </div>
    </div>
  );
}

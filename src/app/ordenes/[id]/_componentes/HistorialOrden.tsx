import { History } from "lucide-react";
import { type RegistroHistorial } from "./tipos";
import { formatoFechaHora } from "./utilidades";

// Historial compacto de aprobaciones y cambios de la orden.

type Props = {
  historial: RegistroHistorial[];
};

export default function HistorialOrden({ historial }: Props) {
  return (
    <>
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
    </>
  );
}

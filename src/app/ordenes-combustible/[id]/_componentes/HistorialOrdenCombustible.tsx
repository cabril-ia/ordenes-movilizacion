import { History, MessageSquare } from "lucide-react";
import { type MovimientoHistorial } from "./tipos";
import { formatoFechaHora, iconoDecision, textoDecision } from "./utilidades";

// Historial compacto de movimientos de la orden.

type Props = {
  historial: MovimientoHistorial[];
};

export default function HistorialOrdenCombustible({ historial }: Props) {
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
    </>
  );
}

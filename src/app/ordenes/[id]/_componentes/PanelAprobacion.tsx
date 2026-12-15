import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";

// Acciones del administrador para aprobar o rechazar una orden pendiente.

type Props = {
  esPendienteAdmin: boolean;
  comentarioAprobacion: string;
  setComentarioAprobacion: Dispatch<SetStateAction<string>>;
  motivoRechazo: string;
  setMotivoRechazo: Dispatch<SetStateAction<string>>;
  procesandoAccion: boolean;
  errorAccion: string;
  mensajeAccion: string;
  manejarDecision: (accion: "aprobar" | "rechazar") => Promise<void>;
};

export default function PanelAprobacion({
  esPendienteAdmin,
  comentarioAprobacion,
  setComentarioAprobacion,
  motivoRechazo,
  setMotivoRechazo,
  procesandoAccion,
  errorAccion,
  mensajeAccion,
  manejarDecision,
}: Props) {
  return (
    <>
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
                className="campo w-full text-xs"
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
    </>
  );
}

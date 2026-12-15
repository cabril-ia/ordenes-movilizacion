import { Loader2, CheckCircle2, XCircle, Send } from "lucide-react";
import { type OrdenCombustible, type Accion } from "./tipos";
import type { Dispatch, SetStateAction } from "react";

// Acciones del administrador: aprobar, rechazar o reenviar la orden.

type Props = {
  orden: OrdenCombustible;
  mostrarDecision: boolean;
  accionEnPanel: boolean;
  accionPendiente: Accion | null;
  setAccionPendiente: Dispatch<SetStateAction<Accion | null>>;
  motivo: string;
  setMotivo: Dispatch<SetStateAction<string>>;
  procesando: boolean;
  error: string;
  ejecutarAccion: () => Promise<void>;
};

export default function PanelDecision({
  orden,
  mostrarDecision,
  accionEnPanel,
  accionPendiente,
  setAccionPendiente,
  motivo,
  setMotivo,
  procesando,
  error,
  ejecutarAccion,
}: Props) {
  return (
    <>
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
    </>
  );
}

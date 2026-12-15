import { Loader2, Ban } from "lucide-react";
import { type OrdenCombustible, type Accion } from "./tipos";
import type { Dispatch, SetStateAction } from "react";

// Ventana para anular la orden con su motivo.

type Props = {
  orden: OrdenCombustible;
  accionPendiente: Accion | null;
  setAccionPendiente: Dispatch<SetStateAction<Accion | null>>;
  motivo: string;
  setMotivo: Dispatch<SetStateAction<string>>;
  procesando: boolean;
  error: string;
  ejecutarAccion: () => Promise<void>;
};

export default function ModalAnularOrden({
  orden,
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
      {/* MODAL PARA ANULAR ORDEN */}
      {accionPendiente === "anular" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center gap-3">
              <div className="rounded-xl bg-red-50 p-3 text-red-600">
                <Ban size={22} />
              </div>

              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Anular orden
                </h2>
                <p className="text-sm text-slate-500">
                  Solicitud N.º {orden.numero_solicitud}
                </p>
              </div>
            </div>

            <p className="mb-4 text-sm text-slate-600">
              Indica el motivo por el que se anula definitivamente esta
              orden.
            </p>

            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Motivo de la anulación *
            </label>

            <textarea
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              rows={4}
              maxLength={1000}
              placeholder="Escribe el motivo de la anulación..."
              disabled={procesando}
              className="campo w-full resize-none"
            />

            <p className="mt-1 text-right text-xs text-slate-400">
              {motivo.length}/1000 caracteres
            </p>

            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setAccionPendiente(null);
                  setMotivo("");
                }}
                disabled={procesando}
                className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={ejecutarAccion}
                disabled={procesando || motivo.trim().length < 3}
                className="btn btn-peligro"
              >
                {procesando ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Anulando...
                  </>
                ) : (
                  <>
                    <Ban size={16} />
                    Confirmar anulación
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

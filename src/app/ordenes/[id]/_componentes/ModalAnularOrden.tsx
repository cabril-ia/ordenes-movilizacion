import { Loader2, Trash2 } from "lucide-react";
import { type Orden } from "./tipos";
import type { Dispatch, SetStateAction } from "react";

// Ventana para anular la orden con su motivo.

type Props = {
  orden: Orden;
  mostrarAnulacion: boolean;
  setMostrarAnulacion: Dispatch<SetStateAction<boolean>>;
  motivoAnulacion: string;
  setMotivoAnulacion: Dispatch<SetStateAction<string>>;
  procesandoAccion: boolean;
  errorAccion: string;
  setErrorAccion: Dispatch<SetStateAction<string>>;
  manejarAnulacion: () => Promise<void>;
};

export default function ModalAnularOrden({
  orden,
  mostrarAnulacion,
  setMostrarAnulacion,
  motivoAnulacion,
  setMotivoAnulacion,
  procesandoAccion,
  errorAccion,
  setErrorAccion,
  manejarAnulacion,
}: Props) {
  return (
    <>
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
              className="campo w-full resize-none"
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
                className="btn btn-peligro"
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
    </>
  );
}

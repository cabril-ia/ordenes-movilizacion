"use client";

import { useState } from "react";
import { Check, Copy, KeyRound } from "lucide-react";

export type PasswordTemporal = {
  nombre: string;
  email: string;
  password: string;
  dias: number;
};

// Muestra la contraseña temporal recién generada. No se cierra al tocar
// fuera ni con Escape: no se puede volver a ver.
export default function PasswordTemporalModal({
  datos,
  alCerrar,
}: {
  datos: PasswordTemporal;
  alCerrar: () => void;
}) {
  const [copiada, setCopiada] = useState(false);
  const [errorCopiar, setErrorCopiar] = useState(false);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(datos.password);
      setCopiada(true);
      setErrorCopiar(false);
    } catch {
      setErrorCopiar(true);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 print:hidden">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="password-temporal-titulo"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
            <KeyRound size={24} />
          </div>

          <div className="min-w-0">
            <h2
              id="password-temporal-titulo"
              className="text-lg font-bold text-slate-900"
            >
              Contraseña temporal
            </h2>
            <p className="mt-1 break-words text-sm text-slate-600">
              Para {datos.nombre} ({datos.email})
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <code className="select-all font-mono text-lg font-semibold text-slate-900">
            {datos.password}
          </code>

          <button
            type="button"
            onClick={copiar}
            className="btn btn-secundario shrink-0"
          >
            {copiada ? <Check size={16} /> : <Copy size={16} />}
            {copiada ? "Copiada" : "Copiar"}
          </button>
        </div>

        {errorCopiar && (
          <p className="mt-2 text-xs text-red-700">
            No se pudo copiar. Selecciónala y cópiala a mano.
          </p>
        )}

        <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-slate-600">
          <li>
            <strong>No se volverá a mostrar.</strong> Cópiala antes de cerrar.
          </li>
          <li>Caduca en {datos.dias} días si no la usa.</li>
          <li>Al entrar, deberá cambiarla por una propia.</li>
          <li>La contraseña anterior ya no sirve.</li>
        </ul>

        <div className="mt-6 flex justify-end">
          <button type="button" onClick={alCerrar} className="btn btn-primario">
            Ya la copié, cerrar
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RefreshCw } from "lucide-react";

// =====================================================
// ERROR INESPERADO EN UNA PANTALLA
// =====================================================
// Se muestra dentro del menú de la app cuando una pantalla falla al
// dibujarse. "Reintentar" vuelve a cargar solo esa pantalla.

export default function ErrorPantalla({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("Error en la pantalla:", error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
          <AlertTriangle className="h-7 w-7" />
        </div>

        <h1 className="text-lg font-semibold text-slate-800">
          Algo salió mal
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Ocurrió un error inesperado al mostrar esta pantalla. Puedes
          intentarlo de nuevo; si el problema continúa, avisa al administrador.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => retry()}
            className="btn btn-primario"
          >
            <RefreshCw className="h-4 w-4" />
            Reintentar
          </button>
          <Link href="/" className="btn btn-secundario">
            <Home className="h-4 w-4" />
            Ir al inicio
          </Link>
        </div>
      </div>
    </div>
  );
}

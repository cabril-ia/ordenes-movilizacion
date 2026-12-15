import Link from "next/link";
import { FileQuestion, Home } from "lucide-react";

// =====================================================
// PÁGINA NO ENCONTRADA (404)
// =====================================================

export default function NoEncontrada() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 text-teal-700">
          <FileQuestion className="h-7 w-7" />
        </div>

        <p className="text-sm font-semibold text-teal-700">Error 404</p>
        <h1 className="mt-1 text-lg font-semibold text-slate-800">
          Página no encontrada
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          La dirección que buscas no existe o fue movida. Revisa el enlace o
          vuelve al inicio.
        </p>

        <div className="mt-6 flex justify-center">
          <Link href="/" className="btn btn-primario">
            <Home className="h-4 w-4" />
            Ir al inicio
          </Link>
        </div>
      </div>
    </div>
  );
}

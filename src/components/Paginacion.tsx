"use client";

import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { totalPaginas } from "@/lib/paginacion";

// Barra "Mostrando 51–100 de 340 · ‹ Página 2 de 7 ›".
export default function Paginacion({
  pagina,
  porPagina,
  total,
  actualizando = false,
  onCambiar,
  children,
}: {
  pagina: number;
  porPagina: number;
  total: number;
  actualizando?: boolean;
  onCambiar: (pagina: number) => void;
  children?: React.ReactNode;
}) {
  const paginas = totalPaginas(total, porPagina);
  const desde = total === 0 ? 0 : (pagina - 1) * porPagina + 1;
  const hasta = Math.min(pagina * porPagina, total);

  const claseBoton =
    "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div className="flex flex-col gap-3 border-t border-slate-100 px-6 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
      <span className="flex items-center gap-2">
        {actualizando && (
          <Loader2 size={14} className="animate-spin text-teal-600" />
        )}
        Mostrando {desde}–{hasta} de {total} órdenes
        {children}
      </span>

      {paginas > 1 && (
        <nav aria-label="Paginación" className="flex items-center gap-2">
          <button
            type="button"
            className={claseBoton}
            onClick={() => onCambiar(pagina - 1)}
            disabled={pagina <= 1 || actualizando}
            aria-label="Página anterior"
          >
            <ChevronLeft size={16} />
          </button>

          <span className="min-w-28 text-center font-medium text-slate-600">
            Página {pagina} de {paginas}
          </span>

          <button
            type="button"
            className={claseBoton}
            onClick={() => onCambiar(pagina + 1)}
            disabled={pagina >= paginas || actualizando}
            aria-label="Página siguiente"
          >
            <ChevronRight size={16} />
          </button>
        </nav>
      )}
    </div>
  );
}

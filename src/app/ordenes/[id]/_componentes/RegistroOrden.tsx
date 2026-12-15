import { type Orden } from "./tipos";
import { formatoFechaHora } from "./utilidades";

// Fechas de creación y actualización de la orden.

type Props = {
  orden: Orden;
};

export default function RegistroOrden({ orden }: Props) {
  return (
    <>
      {/* FECHAS DE REGISTRO COMPACTAS */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="mb-2.5 text-sm font-semibold text-slate-900">
          Información del registro
        </h2>

        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Creación</span>
            <span className="font-medium text-slate-700">
              {formatoFechaHora(orden.created_at)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Actualización</span>
            <span className="font-medium text-slate-700">
              {formatoFechaHora(orden.updated_at)}
            </span>
          </div>

          {orden.aprobado_at && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Aprobación</span>
              <span className="font-medium text-emerald-700">
                {formatoFechaHora(orden.aprobado_at)}
              </span>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

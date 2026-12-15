import { useState } from "react";
import {
  AlertCircle,
  Minus,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { formatearNumero } from "./utilidades";

/* Componentes de presentación                                        */
/* ------------------------------------------------------------------ */

export function Esqueleto({ className = "" }: { className?: string }) {
  return (
    <div className={`animate-pulse rounded-lg bg-slate-100 ${className}`} />
  );
}

export function ErrorCaja({
  mensaje,
  onReintentar,
}: {
  mensaje: string;
  onReintentar: () => void;
}) {
  return (
    <div className="flex min-h-40 flex-col items-center justify-center gap-3 text-center">
      <div className="flex items-center gap-2 text-sm text-red-600">
        <AlertCircle size={18} />
        {mensaje}
      </div>

      <button
        type="button"
        onClick={onReintentar}
        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
      >
        <RefreshCw size={15} />
        Reintentar
      </button>
    </div>
  );
}

export function Tarjeta({
  titulo,
  subtitulo,
  children,
  className = "",
}: {
  titulo: string;
  subtitulo?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`break-inside-avoid rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6 ${className}`}
    >
      <div className="mb-5">
        <h2 className="text-base font-bold text-slate-800">{titulo}</h2>
        {subtitulo && (
          <p className="mt-1 text-sm text-slate-500">{subtitulo}</p>
        )}
      </div>
      {children}
    </section>
  );
}

export function Variacion({
  actual,
  anterior,
  invertir = false,
}: {
  actual: number;
  anterior: number | null;
  invertir?: boolean;
}) {
  if (anterior === null) {
    return <span className="text-xs text-slate-400">Sin comparación</span>;
  }

  if (anterior === 0) {
    return (
      <span className="text-xs text-slate-400">
        {actual === 0 ? "Sin cambios" : "Sin datos previos"}
      </span>
    );
  }

  const cambio = ((actual - anterior) / anterior) * 100;

  if (Math.abs(cambio) < 0.05) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
        <Minus size={14} />
        Sin cambios vs. período anterior
      </span>
    );
  }

  const sube = cambio > 0;
  const bueno = invertir ? !sube : sube;
  const Icono = sube ? TrendingUp : TrendingDown;

  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-semibold ${
        bueno ? "text-emerald-600" : "text-red-600"
      }`}
    >
      <Icono size={14} />
      {sube ? "+" : ""}
      {cambio.toFixed(1)}%
      <span className="font-normal text-slate-400">vs. anterior</span>
    </span>
  );
}

export type ItemRanking = {
  clave: string;
  titulo: string;
  detalle?: string;
  valor: number;
  extra: string;
};

export const coloresPosicion = [
  "bg-amber-100 text-amber-700",
  "bg-slate-200 text-slate-700",
  "bg-orange-100 text-orange-700",
];

export function Ranking({
  titulo,
  subtitulo,
  items,
  etiquetaValor,
  loading,
  error,
  onReintentar,
  vacio,
}: {
  titulo: string;
  subtitulo: string;
  items: ItemRanking[];
  etiquetaValor: string;
  loading: boolean;
  error: string;
  onReintentar: () => void;
  vacio: string;
}) {
  const [verTodos, setVerTodos] = useState(false);

  const visibles = verTodos ? items : items.slice(0, 5);
  const maximo = Math.max(...items.map((item) => item.valor), 1);

  return (
    <Tarjeta titulo={titulo} subtitulo={subtitulo}>
      {error ? (
        <ErrorCaja mensaje={error} onReintentar={onReintentar} />
      ) : loading ? (
        <div className="space-y-4">
          {Array.from({ length: 5 }, (_, i) => (
            <Esqueleto key={i} className="h-11" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex min-h-40 items-center justify-center text-center text-sm text-slate-500">
          {vacio}
        </div>
      ) : (
        <>
          <ol className="space-y-4">
            {visibles.map((item, indice) => (
              <li key={item.clave} className="flex items-center gap-3">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    coloresPosicion[indice] ?? "bg-slate-100 text-slate-500"
                  }`}
                >
                  {indice + 1}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="truncate text-sm font-semibold text-slate-800">
                      {item.titulo}
                    </p>
                    <p className="shrink-0 text-sm font-bold text-teal-700">
                      {formatearNumero(item.valor)}
                      <span className="ml-1 text-xs font-normal text-slate-400">
                        {etiquetaValor}
                      </span>
                    </p>
                  </div>

                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-teal-500"
                      style={{ width: `${(item.valor / maximo) * 100}%` }}
                    />
                  </div>

                  <div className="mt-1 flex justify-between gap-3 text-xs text-slate-400">
                    <span className="truncate">{item.detalle ?? ""}</span>
                    <span className="shrink-0">{item.extra}</span>
                  </div>
                </div>
              </li>
            ))}
          </ol>

          {items.length > 5 && (
            <button
              type="button"
              onClick={() => setVerTodos((v) => !v)}
              className="mt-5 text-sm font-semibold text-teal-700 transition hover:text-teal-900 print:hidden"
            >
              {verTodos ? "Ver solo los 5 primeros" : `Ver los ${items.length}`}
            </button>
          )}
        </>
      )}
    </Tarjeta>
  );
}

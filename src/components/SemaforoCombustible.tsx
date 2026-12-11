import { Fuel, Loader2 } from "lucide-react";
import {
  UMBRALES_COMBUSTIBLE,
  obtenerNivelCombustible,
} from "@/lib/semaforo-combustible";

// Semáforo de galones disponibles de la compra seleccionada.
// Los umbrales se configuran en src/lib/semaforo-combustible.ts
export default function SemaforoCombustible({
  numeroCompra,
  galones,
  cargando,
}: {
  numeroCompra: string | null;
  galones: number;
  cargando: boolean;
}) {
  if (!numeroCompra) {
    return (
      <div className="mt-3 flex items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3 text-xs text-slate-500">
        <Fuel size={16} className="shrink-0 text-slate-400" />
        Selecciona una compra para ver sus galones disponibles.
      </div>
    );
  }

  if (cargando) {
    return (
      <div className="mt-3 flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
        <Loader2 size={16} className="animate-spin text-teal-600" />
        Calculando galones disponibles de la compra {numeroCompra}...
      </div>
    );
  }

  const { nivel, critico } = obtenerNivelCombustible(galones);

  const estilos = {
    verde: {
      caja: "border-emerald-200 bg-emerald-50/60",
      texto: "text-emerald-700",
      titulo: "Combustible suficiente",
      mensaje: "La compra tiene galones suficientes para nuevas órdenes.",
    },
    amarillo: {
      caja: "border-amber-200 bg-amber-50/60",
      texto: "text-amber-700",
      titulo: "Combustible moderado",
      mensaje: "A esta compra le quedan pocos galones. Considera una nueva compra pronto.",
    },
    rojo: {
      caja: "border-red-200 bg-red-50/60",
      texto: "text-red-700",
      titulo: critico ? "Combustible crítico" : "Combustible bajo",
      mensaje: critico
        ? "A esta compra le quedan muy pocos galones. Registra una nueva compra cuanto antes."
        : "A esta compra le quedan pocos galones. Registra una nueva compra.",
    },
  }[nivel];

  const luces = [
    { nivel: "rojo", encendida: "bg-red-500 shadow-[0_0_10px_2px] shadow-red-500/60" },
    { nivel: "amarillo", encendida: "bg-amber-400 shadow-[0_0_10px_2px] shadow-amber-400/60" },
    { nivel: "verde", encendida: "bg-emerald-500 shadow-[0_0_10px_2px] shadow-emerald-500/60" },
  ];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`mt-3 flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center ${estilos.caja}`}
    >
      {/* SEMÁFORO */}
      <div
        aria-hidden="true"
        className="flex w-fit gap-2 rounded-full bg-slate-800 p-2 sm:flex-col"
      >
        {luces.map((luz) => (
          <span
            key={luz.nivel}
            className={`h-4 w-4 rounded-full transition ${
              luz.nivel === nivel
                ? `${luz.encendida} ${critico && luz.nivel === "rojo" ? "animate-pulse" : ""}`
                : "bg-slate-600/50"
            }`}
          />
        ))}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className={`text-sm font-semibold ${estilos.texto}`}>
            {estilos.titulo}
          </p>
          <p className="text-2xl font-bold text-slate-900">
            {galones.toLocaleString("es-EC", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}{" "}
            <span className="text-sm font-medium text-slate-500">
              galones disponibles en la compra {numeroCompra}
            </span>
          </p>
        </div>
        <p className="mt-0.5 text-xs text-slate-600">{estilos.mensaje}</p>
      </div>

      <p className="text-[11px] leading-relaxed text-slate-500 sm:max-w-40 sm:text-right">
        Verde desde {UMBRALES_COMBUSTIBLE.verde} gal · Amarillo desde{" "}
        {UMBRALES_COMBUSTIBLE.amarillo} gal · Crítico hasta{" "}
        {UMBRALES_COMBUSTIBLE.critico} gal
      </p>
    </div>
  );
}

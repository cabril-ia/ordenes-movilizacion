import { useMemo, useState } from "react";
import { obtenerNivelCombustible } from "@/lib/semaforo-combustible";
import { Clock3, ClipboardList, Droplets, Fuel } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  type ResumenCombustible,
  type RankingCombustible,
  type DashboardCombustible,
} from "./tipos";
import {
  mesesCortos,
  mesesLargos,
  coloresEstados,
  etiquetasEstados,
  formatearNumero,
} from "./utilidades";
import {
  Esqueleto,
  ErrorCaja,
  Tarjeta,
  Variacion,
  Ranking,
} from "./componentes";

/* ------------------------------------------------------------------ */
/* Vista de combustible                                               */
/* ------------------------------------------------------------------ */

export function formatearGalones(valor: number) {
  return Number(valor).toLocaleString("es-EC", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export const estilosNivel = {
  verde: { caja: "bg-emerald-50 text-emerald-700", texto: "text-emerald-700", etiqueta: "Suficiente" },
  amarillo: { caja: "bg-amber-50 text-amber-700", texto: "text-amber-700", etiqueta: "Moderado" },
  rojo: { caja: "bg-red-50 text-red-700", texto: "text-red-700", etiqueta: "Bajo" },
} as const;

export function VistaCombustible({
  datos,
  anterior,
  loading,
  error,
  onReintentar,
  textoPeriodo,
}: {
  datos: DashboardCombustible | null;
  anterior: ResumenCombustible | null;
  loading: boolean;
  error: string;
  onReintentar: () => void;
  textoPeriodo: string;
}) {
  const [vistaMes, setVistaMes] = useState<"ordenes" | "galones">("galones");

  const porMes = useMemo(() => {
    const filas = datos?.por_mes ?? [];
    const variosAnios = new Set(filas.map((m) => m.anio)).size > 1;

    return filas.map((m) => ({
      ...m,
      nombreMes: `${mesesCortos[m.mes - 1] ?? m.mes}${
        variosAnios ? ` ${String(m.anio).slice(2)}` : ""
      }`,
    }));
  }, [datos?.por_mes]);

  if (error) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <ErrorCaja mensaje={error} onReintentar={onReintentar} />
      </div>
    );
  }

  const resumen = datos?.resumen;
  const disponibles = datos?.disponibles;
  const estados = datos?.por_estado ?? [];
  const totalEstados = estados.reduce((t, e) => t + e.cantidad, 0);

  const totalMes = porMes.reduce((t, m) => t + m[vistaMes], 0);
  const mesPico = porMes.reduce<(typeof porMes)[number] | null>(
    (mejor, m) => (!mejor || m[vistaMes] > mejor[vistaMes] ? m : mejor),
    null
  );

  const nivel = disponibles
    ? obtenerNivelCombustible(disponibles.galones_disponibles)
    : null;
  const estiloNivel = nivel ? estilosNivel[nivel.nivel] : estilosNivel.verde;

  const porcentaje = (valor: number) =>
    resumen && resumen.ordenes_periodo > 0
      ? `${((valor / resumen.ordenes_periodo) * 100).toFixed(1)}% del total`
      : "Sin órdenes en el período";

  const tarjetas =
    resumen && disponibles
      ? [
          {
            titulo: "Órdenes de combustible",
            valor: formatearNumero(resumen.ordenes_periodo),
            icono: ClipboardList,
            color: "bg-teal-50 text-teal-700",
            pie: (
              <Variacion
                actual={resumen.ordenes_periodo}
                anterior={anterior ? anterior.ordenes_periodo : null}
              />
            ),
          },
          {
            titulo: "Galones despachados",
            valor: `${formatearGalones(resumen.galones_despachados)} gal`,
            icono: Fuel,
            color: "bg-blue-50 text-blue-700",
            pie: (
              <Variacion
                actual={resumen.galones_despachados}
                anterior={anterior ? anterior.galones_despachados : null}
              />
            ),
          },
          {
            titulo: "Órdenes pendientes",
            valor: formatearNumero(resumen.ordenes_pendientes),
            icono: Clock3,
            color: "bg-amber-50 text-amber-700",
            pie: (
              <span className="text-xs text-slate-400">
                {porcentaje(resumen.ordenes_pendientes)}
              </span>
            ),
          },
          {
            titulo: "Galones disponibles",
            valor: `${formatearGalones(disponibles.galones_disponibles)} gal`,
            icono: Droplets,
            color: estiloNivel.caja,
            pie: (
              <span className="text-xs text-slate-400">
                <span className={`font-semibold ${estiloNivel.texto}`}>
                  {nivel?.critico ? "Crítico" : estiloNivel.etiqueta}
                </span>{" "}
                · {formatearNumero(disponibles.tickets_disponibles)} ticket(s)
                sin usar
              </span>
            ),
          },
        ]
      : [];

  const itemsRanking = (lista: RankingCombustible[] | undefined) =>
    (lista ?? []).map((item) => ({
      clave: item.clave,
      titulo: item.titulo,
      detalle: item.detalle,
      valor: item.galones,
      extra: `${formatearNumero(item.ordenes)} orden(es)`,
    }));

  return (
    <div className="space-y-6">
      {/* Indicadores */}
      <section
        aria-label="Resumen de combustible"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {loading
          ? Array.from({ length: 4 }, (_, i) => (
              <Esqueleto key={i} className="h-36 border border-slate-200" />
            ))
          : tarjetas.map((tarjeta) => {
              const Icono = tarjeta.icono;

              return (
                <div
                  key={tarjeta.titulo}
                  className="break-inside-avoid rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-slate-500">
                      {tarjeta.titulo}
                    </p>
                    <div className={`rounded-lg p-2.5 ${tarjeta.color}`}>
                      <Icono size={21} />
                    </div>
                  </div>

                  <p className="mt-4 text-3xl font-bold text-slate-800">
                    {tarjeta.valor}
                  </p>

                  <div className="mt-2">{tarjeta.pie}</div>
                </div>
              );
            })}
      </section>

      {/* Actividad + estado */}
      <div className="grid gap-6 xl:grid-cols-3">
        <Tarjeta
          className="xl:col-span-2"
          titulo="Combustible por mes"
          subtitulo={
            textoPeriodo
              ? `Evolución mensual · ${textoPeriodo}`
              : "Evolución mensual"
          }
        >
          <div
            role="tablist"
            aria-label="Tipo de dato mensual"
            className="mb-4 inline-flex rounded-lg bg-slate-100 p-1 print:hidden"
          >
            {(
              [
                ["galones", "Galones"],
                ["ordenes", "Órdenes"],
              ] as const
            ).map(([valor, etiqueta]) => (
              <button
                key={valor}
                role="tab"
                type="button"
                aria-selected={vistaMes === valor}
                onClick={() => setVistaMes(valor)}
                className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${
                  vistaMes === valor
                    ? "bg-white text-teal-700 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {etiqueta}
              </button>
            ))}
          </div>

          {loading ? (
            <Esqueleto className="h-80" />
          ) : porMes.length === 0 ? (
            <div className="flex min-h-60 items-center justify-center text-center text-sm text-slate-500">
              No hay órdenes de combustible en este período.
            </div>
          ) : (
            <>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={porMes}
                    margin={{ top: 10, right: 10, left: 0, bottom: 5 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#E2E8F0"
                    />
                    <XAxis
                      dataKey="nombreMes"
                      tick={{ fill: "#64748B", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={vistaMes === "galones"}
                      width={56}
                      tick={{ fill: "#64748B", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(value) => formatearNumero(Number(value))}
                    />
                    <Tooltip
                      cursor={{ fill: "#F0FDFA" }}
                      contentStyle={{
                        borderRadius: "10px",
                        border: "1px solid #E2E8F0",
                        fontSize: "13px",
                      }}
                      formatter={(value) => [
                        vistaMes === "galones"
                          ? `${formatearGalones(Number(value ?? 0))} gal`
                          : `${formatearNumero(Number(value ?? 0))} órdenes`,
                        vistaMes === "galones"
                          ? "Galones despachados"
                          : "Órdenes de combustible",
                      ]}
                    />
                    <Bar
                      dataKey={vistaMes}
                      fill={vistaMes === "galones" ? "#2563EB" : "#0D9488"}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={44}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm text-slate-500">
                    {vistaMes === "galones"
                      ? "Total de galones despachados (órdenes aprobadas)"
                      : "Total de órdenes de combustible"}
                  </p>
                  <p className="text-2xl font-bold text-teal-700">
                    {vistaMes === "galones"
                      ? `${formatearGalones(totalMes)} gal`
                      : formatearNumero(totalMes)}
                  </p>
                </div>

                {mesPico && mesPico[vistaMes] > 0 && (
                  <p className="rounded-lg bg-slate-50 px-4 py-2 text-sm text-slate-600">
                    Mes con más {vistaMes === "galones" ? "consumo" : "órdenes"}:{" "}
                    <span className="font-semibold text-slate-800">
                      {mesesLargos[mesPico.mes - 1]}
                      {porMes.some((m) => m.anio !== mesPico.anio)
                        ? ` ${mesPico.anio}`
                        : ""}
                    </span>{" "}
                    (
                    {vistaMes === "galones"
                      ? `${formatearGalones(mesPico.galones)} gal`
                      : formatearNumero(mesPico.ordenes)}
                    )
                  </p>
                )}
              </div>
            </>
          )}
        </Tarjeta>

        <Tarjeta
          titulo="Órdenes por estado"
          subtitulo="Distribución del período seleccionado"
        >
          {loading ? (
            <Esqueleto className="h-80" />
          ) : totalEstados === 0 ? (
            <div className="flex min-h-60 items-center justify-center text-center text-sm text-slate-500">
              No hay órdenes de combustible en este período.
            </div>
          ) : (
            <>
              <div className="relative h-52 min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={estados}
                      dataKey="cantidad"
                      nameKey="estado"
                      cx="50%"
                      cy="50%"
                      outerRadius={92}
                      innerRadius={62}
                      paddingAngle={2}
                      isAnimationActive={false}
                    >
                      {estados.map((item) => (
                        <Cell
                          key={item.estado}
                          fill={coloresEstados[item.estado] ?? "#94A3B8"}
                        />
                      ))}
                    </Pie>

                    <Tooltip
                      formatter={(value) => [`${Number(value)} órdenes`, "Cantidad"]}
                      labelFormatter={(label) =>
                        etiquetasEstados[String(label)] ?? String(label)
                      }
                    />
                  </PieChart>
                </ResponsiveContainer>

                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-bold text-slate-800">
                    {formatearNumero(totalEstados)}
                  </span>
                  <span className="text-xs text-slate-400">órdenes</span>
                </div>
              </div>

              <ul className="mt-4 space-y-2">
                {estados.map((item) => (
                  <li
                    key={item.estado}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5"
                  >
                    <span className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{
                          backgroundColor: coloresEstados[item.estado] ?? "#94A3B8",
                        }}
                      />
                      {etiquetasEstados[item.estado] ?? item.estado}
                    </span>

                    <span className="text-sm text-slate-500">
                      <span className="font-bold text-slate-800">
                        {formatearNumero(item.cantidad)}
                      </span>{" "}
                      · {((item.cantidad / totalEstados) * 100).toFixed(1)}%
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Tarjeta>
      </div>

      {/* Rankings */}
      <div className="grid gap-6 xl:grid-cols-2">
        <Ranking
          titulo="Vehículos con más consumo"
          subtitulo={`Por galones despachados · ${textoPeriodo}`}
          etiquetaValor="gal"
          loading={loading}
          error=""
          onReintentar={onReintentar}
          vacio="No hay órdenes aprobadas en este período."
          items={itemsRanking(datos?.vehiculos)}
        />

        <Ranking
          titulo="Conductores con más consumo"
          subtitulo={`Conductor responsable, por galones · ${textoPeriodo}`}
          etiquetaValor="gal"
          loading={loading}
          error=""
          onReintentar={onReintentar}
          vacio="No hay órdenes aprobadas en este período."
          items={itemsRanking(datos?.conductores)}
        />

        <Ranking
          titulo="Consumo por compra"
          subtitulo={`Galones despachados de cada compra · ${textoPeriodo}`}
          etiquetaValor="gal"
          loading={loading}
          error=""
          onReintentar={onReintentar}
          vacio="No hay órdenes aprobadas en este período."
          items={itemsRanking(datos?.compras)}
        />
      </div>
    </div>
  );
}

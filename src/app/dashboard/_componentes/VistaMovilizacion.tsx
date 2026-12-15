import { useMemo, type Dispatch, type SetStateAction } from "react";
import { CheckCircle2, Clock3, ClipboardList, Route } from "lucide-react";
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
  type ResumenDashboard,
  type MovilizacionMes,
  type KilometrosMes,
  type VehiculoMasUtilizado,
  type ConductorMasUtilizado,
  type RutaMasUtilizada,
  type OrdenPorEstado,
  type FuncionarioMasSolicitudes,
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
import type { CargaDashboard } from "./use-dashboard-data";

// =====================================================
// VISTA DE MOVILIZACIÓN DEL DASHBOARD
// =====================================================
// Indicadores, actividad mensual, estados y rankings de las órdenes de
// movilización. Los datos los carga la página y llegan por props.

type Props = {
  resumen: CargaDashboard<ResumenDashboard>;
  resumenAnterior: CargaDashboard<ResumenDashboard>;
  movilizaciones: CargaDashboard<MovilizacionMes[]>;
  kilometros: CargaDashboard<KilometrosMes[]>;
  vehiculos: CargaDashboard<VehiculoMasUtilizado[]>;
  conductores: CargaDashboard<ConductorMasUtilizado[]>;
  rutas: CargaDashboard<RutaMasUtilizada[]>;
  estados: CargaDashboard<OrdenPorEstado[]>;
  funcionarios: CargaDashboard<FuncionarioMasSolicitudes[]>;
  vista: "ordenes" | "kilometros";
  setVista: Dispatch<SetStateAction<"ordenes" | "kilometros">>;
  reintentar: () => void;
  textoPeriodo: string;
};

export default function VistaMovilizacion({
  resumen,
  resumenAnterior,
  movilizaciones,
  kilometros,
  vehiculos,
  conductores,
  rutas,
  estados,
  funcionarios,
  vista,
  setVista,
  reintentar,
  textoPeriodo,
}: Props) {
  const actividadMensual = useMemo(() => {
    const porMes = new Map<
      number,
      { mes: number; nombreMes: string; ordenes: number; kilometros: number }
    >();

    const obtener = (mes: number) => {
      const existente = porMes.get(mes);
      if (existente) return existente;

      const nuevo = {
        mes,
        nombreMes: mesesCortos[mes - 1] ?? String(mes),
        ordenes: 0,
        kilometros: 0,
      };
      porMes.set(mes, nuevo);
      return nuevo;
    };

    (movilizaciones.data ?? []).forEach((item) => {
      obtener(item.mes).ordenes = Number(item.cantidad);
    });
    (kilometros.data ?? []).forEach((item) => {
      obtener(item.mes).kilometros = Number(item.kilometros);
    });

    return Array.from(porMes.values()).sort((a, b) => a.mes - b.mes);
  }, [movilizaciones.data, kilometros.data]);

  const totalOrdenes = actividadMensual.reduce((t, m) => t + m.ordenes, 0);
  const totalKm = actividadMensual.reduce((t, m) => t + m.kilometros, 0);
  const campo = vista === "ordenes" ? "ordenes" : "kilometros";
  const totalVista = vista === "ordenes" ? totalOrdenes : totalKm;
  const mesPico = actividadMensual.reduce<(typeof actividadMensual)[number] | null>(
    (mejor, m) => (!mejor || m[campo] > mejor[campo] ? m : mejor),
    null
  );

  const totalEstados = (estados.data ?? []).reduce(
    (t, e) => t + e.cantidad,
    0
  );

  const datos = resumen.data;
  const previos = resumenAnterior.data;
  const totalOrdenesPeriodo = datos?.ordenes_periodo ?? 0;
  const porcentaje = (valor: number) =>
    totalOrdenesPeriodo > 0
      ? `${((valor / totalOrdenesPeriodo) * 100).toFixed(1)}% del total`
      : "Sin órdenes en el período";

  const tarjetas = datos
    ? [
        {
          titulo: "Órdenes del período",
          valor: formatearNumero(datos.ordenes_periodo),
          icono: ClipboardList,
          color: "bg-teal-50 text-teal-700",
          pie: (
            <Variacion
              actual={datos.ordenes_periodo}
              anterior={previos ? previos.ordenes_periodo : null}
            />
          ),
        },
        {
          titulo: "Kilómetros recorridos",
          valor: `${formatearNumero(datos.kilometros_periodo)} km`,
          icono: Route,
          color: "bg-blue-50 text-blue-700",
          pie: (
            <Variacion
              actual={Number(datos.kilometros_periodo)}
              anterior={previos ? Number(previos.kilometros_periodo) : null}
            />
          ),
        },
        {
          titulo: "Órdenes aprobadas",
          valor: formatearNumero(datos.ordenes_aprobadas),
          icono: CheckCircle2,
          color: "bg-emerald-50 text-emerald-700",
          pie: (
            <span className="text-xs text-slate-400">
              {porcentaje(datos.ordenes_aprobadas)}
            </span>
          ),
        },
        {
          titulo: "Órdenes pendientes",
          valor: formatearNumero(datos.ordenes_pendientes),
          icono: Clock3,
          color: "bg-amber-50 text-amber-700",
          pie: (
            <span className="text-xs text-slate-400">
              {porcentaje(datos.ordenes_pendientes)}
            </span>
          ),
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Indicadores */}
      <section aria-label="Resumen" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {resumen.error ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:col-span-2 xl:col-span-4">
            <ErrorCaja mensaje={resumen.error} onReintentar={reintentar} />
          </div>
        ) : resumen.loading ? (
          Array.from({ length: 4 }, (_, i) => (
            <Esqueleto key={i} className="h-36 border border-slate-200" />
          ))
        ) : (
          tarjetas.map((tarjeta) => {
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
          })
        )}
      </section>

      {/* Actividad + estado */}
      <div className="grid gap-6 xl:grid-cols-3">
        <Tarjeta
          className="xl:col-span-2"
          titulo="Actividad por mes"
          subtitulo={
            textoPeriodo
              ? `Evolución mensual · ${textoPeriodo}`
              : "Evolución mensual"
          }
        >
          <div
            role="tablist"
            aria-label="Tipo de actividad"
            className="mb-4 inline-flex rounded-lg bg-slate-100 p-1 print:hidden"
          >
            {(
              [
                ["ordenes", "Órdenes"],
                ["kilometros", "Kilómetros"],
              ] as const
            ).map(([valor, etiqueta]) => (
              <button
                key={valor}
                role="tab"
                type="button"
                aria-selected={vista === valor}
                onClick={() => setVista(valor)}
                className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${
                  vista === valor
                    ? "bg-white text-teal-700 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {etiqueta}
              </button>
            ))}
          </div>

          {movilizaciones.error || kilometros.error ? (
            <ErrorCaja
              mensaje={movilizaciones.error || kilometros.error}
              onReintentar={reintentar}
            />
          ) : movilizaciones.loading || kilometros.loading ? (
            <Esqueleto className="h-80" />
          ) : (
            <>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={actividadMensual}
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
                      allowDecimals={false}
                      width={48}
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
                        vista === "ordenes"
                          ? `${formatearNumero(Number(value ?? 0))} órdenes`
                          : `${formatearNumero(Number(value ?? 0))} km`,
                        vista === "ordenes"
                          ? "Movilizaciones"
                          : "Distancia recorrida",
                      ]}
                    />
                    <Bar
                      dataKey={campo}
                      fill={vista === "ordenes" ? "#0D9488" : "#2563EB"}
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
                    {vista === "ordenes"
                      ? "Total de movilizaciones"
                      : "Total de kilómetros"}
                  </p>
                  <p className="text-2xl font-bold text-teal-700">
                    {formatearNumero(totalVista)}
                    {vista === "kilometros" && " km"}
                  </p>
                </div>

                {mesPico && mesPico[campo] > 0 && (
                  <p className="rounded-lg bg-slate-50 px-4 py-2 text-sm text-slate-600">
                    Mes con más actividad:{" "}
                    <span className="font-semibold text-slate-800">
                      {mesesLargos[mesPico.mes - 1]}
                    </span>{" "}
                    ({formatearNumero(mesPico[campo])}
                    {vista === "kilometros" ? " km" : ""})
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
          {estados.error ? (
            <ErrorCaja mensaje={estados.error} onReintentar={reintentar} />
          ) : estados.loading ? (
            <Esqueleto className="h-80" />
          ) : totalEstados === 0 ? (
            <div className="flex min-h-60 items-center justify-center text-center text-sm text-slate-500">
              No hay órdenes registradas en este período.
            </div>
          ) : (
            <>
              <div className="relative h-52 min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={estados.data ?? []}
                      dataKey="cantidad"
                      nameKey="estado"
                      cx="50%"
                      cy="50%"
                      outerRadius={92}
                      innerRadius={62}
                      paddingAngle={2}
                      isAnimationActive={false}
                    >
                      {(estados.data ?? []).map((item) => (
                        <Cell
                          key={item.estado}
                          fill={coloresEstados[item.estado] ?? "#94A3B8"}
                        />
                      ))}
                    </Pie>

                    <Tooltip
                      formatter={(value) => [
                        `${Number(value)} órdenes`,
                        "Cantidad",
                      ]}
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
                {(estados.data ?? []).map((item) => (
                  <li
                    key={item.estado}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5"
                  >
                    <span className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{
                          backgroundColor:
                            coloresEstados[item.estado] ?? "#94A3B8",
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
          titulo="Vehículos más utilizados"
          subtitulo={`Por número de movilizaciones · ${textoPeriodo}`}
          etiquetaValor="mov."
          loading={vehiculos.loading}
          error={vehiculos.error}
          onReintentar={reintentar}
          vacio="No hay movilizaciones registradas en este período."
          items={(vehiculos.data ?? []).map((v, i) => ({
            clave: `${v.vehiculo_id ?? "historico"}-${v.placa}-${v.registro}-${i}`,
            titulo: v.placa,
            detalle:
              [v.marca, v.modelo].filter(Boolean).join(" ") ||
              "Marca y modelo no registrados",
            valor: Number(v.movilizaciones),
            extra: `${formatearNumero(Number(v.kilometros))} km`,
          }))}
        />

        <Ranking
          titulo="Conductores más utilizados"
          subtitulo={`Por número de movilizaciones · ${textoPeriodo}`}
          etiquetaValor="mov."
          loading={conductores.loading}
          error={conductores.error}
          onReintentar={reintentar}
          vacio="No hay movilizaciones registradas en este período."
          items={(conductores.data ?? []).map((c) => ({
            clave: c.identificador,
            titulo: c.nombre || "Sin nombre",
            detalle: [c.cedula, c.puesto].filter(Boolean).join(" · "),
            valor: Number(c.movilizaciones),
            extra: `${formatearNumero(Number(c.kilometros))} km`,
          }))}
        />

        <Ranking
          titulo="Rutas más utilizadas"
          subtitulo={`Por número de movilizaciones · ${textoPeriodo}`}
          etiquetaValor="mov."
          loading={rutas.loading}
          error={rutas.error}
          onReintentar={reintentar}
          vacio="No hay rutas registradas en este período."
          items={(rutas.data ?? []).map((r, i) => ({
            clave: `${r.ruta_id ?? "historica"}-${r.nombre_ruta}-${i}`,
            titulo: r.nombre_ruta,
            valor: Number(r.movilizaciones),
            extra: `${formatearNumero(Number(r.kilometros))} km`,
          }))}
        />

        <Ranking
          titulo="Funcionarios más solicitantes"
          subtitulo={`Por número de solicitudes · ${textoPeriodo}`}
          etiquetaValor="sol."
          loading={funcionarios.loading}
          error={funcionarios.error}
          onReintentar={reintentar}
          vacio="No hay solicitudes registradas en este período."
          items={(funcionarios.data ?? []).map((f, i) => ({
            clave: f.funcionario_id ?? `${f.nombre}-${i}`,
            titulo: f.nombre,
            detalle: f.cargo || "Cargo no especificado",
            valor: Number(f.solicitudes),
            extra: `${formatearNumero(Number(f.kilometros))} km`,
          }))}
        />
      </div>
    </div>
  );
}

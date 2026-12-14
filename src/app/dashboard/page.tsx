"use client";

import { useEffect, useMemo, useState } from "react";
import Breadcrumbs from "@/components/Breadcrumbs";
import { obtenerNivelCombustible } from "@/lib/semaforo-combustible";
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock3,
  ClipboardList,
  Droplets,
  Fuel,
  Minus,
  Printer,
  RefreshCw,
  Route,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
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

/* ------------------------------------------------------------------ */
/* Tipos                                                              */
/* ------------------------------------------------------------------ */

type ResumenDashboard = {
  ordenes_periodo: number;
  kilometros_periodo: number;
  ordenes_aprobadas: number;
  ordenes_pendientes: number;
};

type MovilizacionMes = { mes: number; cantidad: number };
type KilometrosMes = { mes: number; kilometros: number };

type VehiculoMasUtilizado = {
  vehiculo_id: string | null;
  placa: string;
  registro: string;
  marca: string | null;
  modelo: string | null;
  movilizaciones: number;
  kilometros: number;
};

type ConductorMasUtilizado = {
  identificador: string;
  cedula: string | null;
  nombre: string | null;
  puesto: string | null;
  movilizaciones: number;
  kilometros: number;
};

type RutaMasUtilizada = {
  ruta_id: string | null;
  nombre_ruta: string;
  movilizaciones: number;
  kilometros: number;
};

type OrdenPorEstado = { estado: string; cantidad: number };

type FuncionarioMasSolicitudes = {
  funcionario_id: string | null;
  nombre: string;
  cargo: string | null;
  solicitudes: number;
  kilometros: number;
};

type ResumenCombustible = {
  ordenes_periodo: number;
  ordenes_aprobadas: number;
  ordenes_pendientes: number;
  galones_despachados: number;
};

type RankingCombustible = {
  clave: string;
  titulo: string;
  detalle: string;
  ordenes: number;
  galones: number;
};

type DashboardCombustible = {
  resumen: ResumenCombustible;
  disponibles?: { galones_disponibles: number; tickets_disponibles: number };
  por_mes?: { anio: number; mes: number; ordenes: number; galones: number }[];
  por_estado?: OrdenPorEstado[];
  vehiculos?: RankingCombustible[];
  conductores?: RankingCombustible[];
  compras?: RankingCombustible[];
};

type TipoDashboard = "movilizacion" | "combustible";

type Filtro = { desde: string; hasta: string };

type Periodo = {
  tipo: "anual" | "mensual" | "fechas";
  anio: number;
  mes: number;
  desde: string;
  hasta: string;
};

/* ------------------------------------------------------------------ */
/* Constantes y utilidades                                            */
/* ------------------------------------------------------------------ */

const mesesCortos = [
  "Ene", "Feb", "Mar", "Abr", "May", "Jun",
  "Jul", "Ago", "Sep", "Oct", "Nov", "Dic",
];

const mesesLargos = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

const coloresEstados: Record<string, string> = {
  pendiente: "#EAB308",
  aprobada: "#0D9488",
  rechazada: "#EF4444",
  anulada: "#64748B",
};

const etiquetasEstados: Record<string, string> = {
  pendiente: "Pendientes",
  aprobada: "Aprobadas",
  rechazada: "Rechazadas",
  anulada: "Anuladas",
};

const pad = (n: number) => String(n).padStart(2, "0");

// Fecha local en formato AAAA-MM-DD (evita el desfase de toISOString con UTC).
function iso(fecha: Date) {
  return `${fecha.getFullYear()}-${pad(fecha.getMonth() + 1)}-${pad(
    fecha.getDate()
  )}`;
}

function ultimoDiaDelMes(anio: number, mes: number) {
  return new Date(anio, mes, 0).getDate();
}

function formatearFecha(fecha: string) {
  const [y, m, d] = fecha.split("-");
  return y && m && d ? `${d}/${m}/${y}` : fecha;
}

function formatearNumero(valor: number) {
  return Number(valor).toLocaleString("es-EC");
}

function calcularFiltro(p: Periodo): Filtro | null {
  if (p.tipo === "anual") {
    return { desde: `${p.anio}-01-01`, hasta: `${p.anio}-12-31` };
  }

  if (p.tipo === "mensual") {
    return {
      desde: `${p.anio}-${pad(p.mes)}-01`,
      hasta: `${p.anio}-${pad(p.mes)}-${pad(ultimoDiaDelMes(p.anio, p.mes))}`,
    };
  }

  if (!p.desde || !p.hasta || p.desde > p.hasta) return null;

  return { desde: p.desde, hasta: p.hasta };
}

// Período inmediatamente anterior, para comparar los indicadores.
function calcularFiltroAnterior(p: Periodo, f: Filtro): Filtro {
  if (p.tipo === "anual") {
    return {
      desde: `${p.anio - 1}-01-01`,
      hasta: `${p.anio - 1}-12-31`,
    };
  }

  if (p.tipo === "mensual") {
    const anio = p.mes === 1 ? p.anio - 1 : p.anio;
    const mes = p.mes === 1 ? 12 : p.mes - 1;

    return {
      desde: `${anio}-${pad(mes)}-01`,
      hasta: `${anio}-${pad(mes)}-${pad(ultimoDiaDelMes(anio, mes))}`,
    };
  }

  const dia = 86400000;
  const desde = new Date(`${f.desde}T00:00:00Z`).getTime();
  const hasta = new Date(`${f.hasta}T00:00:00Z`).getTime();
  const dias = Math.round((hasta - desde) / dia) + 1;
  const hastaAnterior = desde - dia;
  const desdeAnterior = hastaAnterior - (dias - 1) * dia;

  return {
    desde: new Date(desdeAnterior).toISOString().slice(0, 10),
    hasta: new Date(hastaAnterior).toISOString().slice(0, 10),
  };
}

function etiquetaPeriodo(p: Periodo, f: Filtro) {
  if (p.tipo === "anual") return `Año ${p.anio}`;
  if (p.tipo === "mensual") return `${mesesLargos[p.mes - 1]} ${p.anio}`;
  return `${formatearFecha(f.desde)} al ${formatearFecha(f.hasta)}`;
}

/* ------------------------------------------------------------------ */
/* Carga de datos (una sola lógica para los 8 endpoints)              */
/* ------------------------------------------------------------------ */

type EstadoCarga<T> = { clave: string; data: T | null; error: string };

function useDashboardData<T>(
  endpoint: string,
  filtro: Filtro | null,
  intento: number,
  mensajeError: string,
  parametrosExtra = ""
) {
  const clave = filtro
    ? `/api/dashboard/${endpoint}?desde=${filtro.desde}&hasta=${filtro.hasta}${
        parametrosExtra ? `&${parametrosExtra}` : ""
      }&n=${intento}`
    : null;

  const [estado, setEstado] = useState<EstadoCarga<T> | null>(null);

  useEffect(() => {
    if (!clave) return;

    let cancelado = false;

    async function cargar(url: string, key: string) {
      try {
        const response = await fetch(url, { cache: "no-store" });
        const resultado = await response.json();

        if (!response.ok) {
          throw new Error(resultado.error || mensajeError);
        }

        if (!cancelado) {
          setEstado({ clave: key, data: resultado.data ?? null, error: "" });
        }
      } catch (error) {
        if (!cancelado) {
          setEstado({
            clave: key,
            data: null,
            error: error instanceof Error ? error.message : mensajeError,
          });
        }
      }
    }

    void cargar(clave.replace(/&n=\d+$/, ""), clave);

    return () => {
      cancelado = true;
    };
  }, [clave, mensajeError]);

  const actual =
    clave !== null && estado !== null && estado.clave === clave
      ? estado
      : null;

  return {
    data: actual ? actual.data : null,
    error: actual ? actual.error : "",
    loading: actual === null,
  };
}

/* ------------------------------------------------------------------ */
/* Componentes de presentación                                        */
/* ------------------------------------------------------------------ */

function Esqueleto({ className = "" }: { className?: string }) {
  return (
    <div className={`animate-pulse rounded-lg bg-slate-100 ${className}`} />
  );
}

function ErrorCaja({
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

function Tarjeta({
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

function Variacion({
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

type ItemRanking = {
  clave: string;
  titulo: string;
  detalle?: string;
  valor: number;
  extra: string;
};

const coloresPosicion = [
  "bg-amber-100 text-amber-700",
  "bg-slate-200 text-slate-700",
  "bg-orange-100 text-orange-700",
];

function Ranking({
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

/* ------------------------------------------------------------------ */
/* Vista de combustible                                               */
/* ------------------------------------------------------------------ */

function formatearGalones(valor: number) {
  return Number(valor).toLocaleString("es-EC", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

const estilosNivel = {
  verde: { caja: "bg-emerald-50 text-emerald-700", texto: "text-emerald-700", etiqueta: "Suficiente" },
  amarillo: { caja: "bg-amber-50 text-amber-700", texto: "text-amber-700", etiqueta: "Moderado" },
  rojo: { caja: "bg-red-50 text-red-700", texto: "text-red-700", etiqueta: "Bajo" },
} as const;

function VistaCombustible({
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

/* ------------------------------------------------------------------ */
/* Página                                                             */
/* ------------------------------------------------------------------ */

export default function DashboardPage() {
  const [anioActual, setAnioActual] = useState(0);
  const [periodo, setPeriodo] = useState<Periodo | null>(null);
  const [filtro, setFiltro] = useState<Filtro | null>(null);
  const [intento, setIntento] = useState(0);
  const [vista, setVista] = useState<"ordenes" | "kilometros">("ordenes");
  const [tipoDashboard, setTipoDashboard] =
    useState<TipoDashboard>("movilizacion");

  // La fecha se obtiene en el navegador para evitar diferencias con el servidor.
  useEffect(() => {
    const hoy = new Date();
    const anio = hoy.getFullYear();
    const mes = hoy.getMonth() + 1;

    const inicial: Periodo = {
      tipo: "anual",
      anio,
      mes,
      desde: `${anio}-${pad(mes)}-01`,
      hasta: iso(hoy),
    };

    setAnioActual(anio);
    setPeriodo(inicial);
    setFiltro(calcularFiltro(inicial));
  }, []);

  function cambiarPeriodo(nuevo: Periodo) {
    setPeriodo(nuevo);

    const calculado = calcularFiltro(nuevo);
    if (calculado) setFiltro(calculado);
  }

  const reintentar = () => setIntento((n) => n + 1);

  const filtroAnterior = useMemo(
    () => (periodo && filtro ? calcularFiltroAnterior(periodo, filtro) : null),
    [periodo, filtro]
  );

  // Solo se consultan los datos de la vista visible.
  const esCombustible = tipoDashboard === "combustible";
  const filtroMov = esCombustible ? null : filtro;
  const filtroMovAnterior = esCombustible ? null : filtroAnterior;

  const combustible = useDashboardData<DashboardCombustible>(
    "combustible", esCombustible ? filtro : null, intento,
    "No se pudo cargar el dashboard de combustible."
  );
  const combustibleAnterior = useDashboardData<DashboardCombustible>(
    "combustible", esCombustible ? filtroAnterior : null, intento,
    "No se pudo cargar la comparación.", "solo=resumen"
  );

  const resumen = useDashboardData<ResumenDashboard>(
    "resumen", filtroMov, intento, "No se pudo cargar el resumen."
  );
  const resumenAnterior = useDashboardData<ResumenDashboard>(
    "resumen", filtroMovAnterior, intento, "No se pudo cargar la comparación."
  );
  const movilizaciones = useDashboardData<MovilizacionMes[]>(
    "movilizaciones-por-mes", filtroMov, intento,
    "No se pudieron cargar las estadísticas."
  );
  const kilometros = useDashboardData<KilometrosMes[]>(
    "kilometros-por-mes", filtroMov, intento,
    "No se pudieron cargar los kilómetros."
  );
  const vehiculos = useDashboardData<VehiculoMasUtilizado[]>(
    "vehiculos-mas-utilizados", filtroMov, intento,
    "No se pudo cargar el ranking de vehículos."
  );
  const conductores = useDashboardData<ConductorMasUtilizado[]>(
    "conductores-mas-utilizados", filtroMov, intento,
    "No se pudo cargar el ranking de conductores."
  );
  const rutas = useDashboardData<RutaMasUtilizada[]>(
    "rutas-mas-utilizadas", filtroMov, intento,
    "No se pudo cargar el ranking de rutas."
  );
  const estados = useDashboardData<OrdenPorEstado[]>(
    "ordenes-por-estado", filtroMov, intento,
    "No se pudo cargar la distribución por estado."
  );
  const funcionarios = useDashboardData<FuncionarioMasSolicitudes[]>(
    "funcionarios-mas-solicitudes", filtroMov, intento,
    "No se pudo cargar el ranking de funcionarios."
  );

  /* ---------- Atajos de período ---------- */

  const atajos = useMemo(() => {
    if (anioActual === 0) return [];

    const hoy = new Date();
    const anio = hoy.getFullYear();
    const mes = hoy.getMonth() + 1;
    const hace30 = new Date(hoy);
    hace30.setDate(hoy.getDate() - 29);

    return [
      {
        etiqueta: "Este mes",
        periodo: {
          tipo: "fechas" as const,
          anio,
          mes,
          desde: `${anio}-${pad(mes)}-01`,
          hasta: `${anio}-${pad(mes)}-${pad(ultimoDiaDelMes(anio, mes))}`,
        },
      },
      {
        etiqueta: "Últimos 30 días",
        periodo: {
          tipo: "fechas" as const,
          anio,
          mes,
          desde: iso(hace30),
          hasta: iso(hoy),
        },
      },
      {
        etiqueta: "Este año",
        periodo: {
          tipo: "anual" as const,
          anio,
          mes,
          desde: `${anio}-01-01`,
          hasta: iso(hoy),
        },
      },
      {
        etiqueta: "Año anterior",
        periodo: {
          tipo: "anual" as const,
          anio: anio - 1,
          mes,
          desde: `${anio - 1}-01-01`,
          hasta: `${anio - 1}-12-31`,
        },
      },
    ];
  }, [anioActual]);

  /* ---------- Datos derivados ---------- */

  const textoPeriodo =
    periodo && filtro ? etiquetaPeriodo(periodo, filtro) : "";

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

  const estilosSelect =
    "campo w-full";

  const rangoInvalido =
    periodo?.tipo === "fechas" &&
    (!periodo.desde || !periodo.hasta || periodo.desde > periodo.hasta);

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
      <Breadcrumbs />

      {/* Encabezado */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700 print:hidden">
            <BarChart3 size={25} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Dashboard de estadísticas
            </h1>
            <p className="text-sm text-slate-500">
              {textoPeriodo
                ? `Indicadores de ${esCombustible ? "combustible" : "movilización"} · ${textoPeriodo}`
                : `Indicadores y análisis de las órdenes de ${esCombustible ? "combustible" : "movilización"}`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 print:hidden">
          <div
            role="tablist"
            aria-label="Tipo de dashboard"
            className="inline-flex rounded-lg bg-slate-100 p-1"
          >
            {(
              [
                ["movilizacion", "Movilización", ClipboardList],
                ["combustible", "Combustible", Fuel],
              ] as const
            ).map(([valor, etiqueta, Icono]) => (
              <button
                key={valor}
                role="tab"
                type="button"
                aria-selected={tipoDashboard === valor}
                onClick={() => setTipoDashboard(valor)}
                className={`inline-flex items-center gap-2 rounded-md px-4 py-1.5 text-sm font-medium transition ${
                  tipoDashboard === valor
                    ? "bg-white text-teal-700 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                <Icono size={16} />
                {etiqueta}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="btn btn-secundario"
          >
            <Printer size={17} />
            Imprimir / PDF
          </button>
        </div>
      </header>

      {/* Filtros (se aplican solos) */}
      <section className="sticky top-16 z-9 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-sm backdrop-blur print:hidden">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {atajos.map((atajo) => {
              const f = calcularFiltro(atajo.periodo);
              const activo =
                !!f &&
                !!filtro &&
                f.desde === filtro.desde &&
                f.hasta === filtro.hasta;

              return (
                <button
                  key={atajo.etiqueta}
                  type="button"
                  onClick={() => cambiarPeriodo(atajo.periodo)}
                  aria-pressed={activo}
                  className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                    activo
                      ? "border-teal-700 bg-teal-700 text-white"
                      : "border-slate-200 text-slate-600 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
                  }`}
                >
                  {atajo.etiqueta}
                </button>
              );
            })}
          </div>

          {periodo && (
            <div className="flex flex-wrap items-end gap-3">
              <label className="block min-w-36">
                <span className="mb-1 block text-xs font-medium text-slate-500">
                  Período
                </span>
                <select
                  value={periodo.tipo}
                  onChange={(e) =>
                    cambiarPeriodo({
                      ...periodo,
                      tipo: e.target.value as Periodo["tipo"],
                    })
                  }
                  className={estilosSelect}
                >
                  <option value="anual">Anual</option>
                  <option value="mensual">Mensual</option>
                  <option value="fechas">Rango de fechas</option>
                </select>
              </label>

              {periodo.tipo !== "fechas" && (
                <label className="block min-w-28">
                  <span className="mb-1 block text-xs font-medium text-slate-500">
                    Año
                  </span>
                  <select
                    value={periodo.anio}
                    onChange={(e) =>
                      cambiarPeriodo({
                        ...periodo,
                        anio: Number(e.target.value),
                      })
                    }
                    className={estilosSelect}
                  >
                    {Array.from({ length: 6 }, (_, i) => anioActual - i).map(
                      (anio) => (
                        <option key={anio} value={anio}>
                          {anio}
                        </option>
                      )
                    )}
                  </select>
                </label>
              )}

              {periodo.tipo === "mensual" && (
                <label className="block min-w-32">
                  <span className="mb-1 block text-xs font-medium text-slate-500">
                    Mes
                  </span>
                  <select
                    value={periodo.mes}
                    onChange={(e) =>
                      cambiarPeriodo({
                        ...periodo,
                        mes: Number(e.target.value),
                      })
                    }
                    className={estilosSelect}
                  >
                    {mesesLargos.map((mes, i) => (
                      <option key={mes} value={i + 1}>
                        {mes}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {periodo.tipo === "fechas" && (
                <>
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-slate-500">
                      Desde
                    </span>
                    <input
                      type="date"
                      value={periodo.desde}
                      onChange={(e) =>
                        cambiarPeriodo({ ...periodo, desde: e.target.value })
                      }
                      className={estilosSelect}
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-slate-500">
                      Hasta
                    </span>
                    <input
                      type="date"
                      value={periodo.hasta}
                      min={periodo.desde || undefined}
                      onChange={(e) =>
                        cambiarPeriodo({ ...periodo, hasta: e.target.value })
                      }
                      className={estilosSelect}
                    />
                  </label>
                </>
              )}
            </div>
          )}
        </div>

        {rangoInvalido && (
          <p className="mt-2 text-sm text-red-600">
            Selecciona un rango válido: la fecha inicial no puede ser posterior
            a la final.
          </p>
        )}
      </section>

      {esCombustible ? (
        <VistaCombustible
          datos={combustible.data}
          anterior={combustibleAnterior.data?.resumen ?? null}
          loading={combustible.loading}
          error={combustible.error}
          onReintentar={reintentar}
          textoPeriodo={textoPeriodo}
        />
      ) : (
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
      )}

      <div className="space-y-6">
        <footer className="pb-3 text-center text-xs text-slate-400">
          Sistema de Gestión de Órdenes de Movilización
          <br />
          Ministerio de Infraestructura y Tecnología
        </footer>
      </div>
      </div>
    </main>
  );
}
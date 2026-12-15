"use client";

import { useMemo, useState } from "react";
import Breadcrumbs from "@/components/Breadcrumbs";
import { BarChart3, ClipboardList, Fuel, Printer } from "lucide-react";
import {
  type ResumenDashboard,
  type MovilizacionMes,
  type KilometrosMes,
  type VehiculoMasUtilizado,
  type ConductorMasUtilizado,
  type RutaMasUtilizada,
  type OrdenPorEstado,
  type FuncionarioMasSolicitudes,
  type DashboardCombustible,
  type TipoDashboard,
  type Filtro,
  type Periodo,
} from "./_componentes/tipos";
import {
  mesesLargos,
  pad,
  iso,
  useEnNavegador,
  crearPeriodoInicial,
  ultimoDiaDelMes,
  calcularFiltro,
  calcularFiltroAnterior,
  etiquetaPeriodo,
} from "./_componentes/utilidades";
import { useDashboardData } from "./_componentes/use-dashboard-data";
import VistaMovilizacion from "./_componentes/VistaMovilizacion";

import { VistaCombustible } from "./_componentes/VistaCombustible";

/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Página                                                             */
/* ------------------------------------------------------------------ */

export default function DashboardPage() {
  const enNavegador = useEnNavegador();
  const periodoInicial = useMemo(
    () => (enNavegador ? crearPeriodoInicial() : null),
    [enNavegador]
  );
  const filtroInicial = useMemo(
    () => (periodoInicial ? calcularFiltro(periodoInicial) : null),
    [periodoInicial]
  );

  // Lo que elige el usuario; mientras no elija nada se usa el período inicial.
  const [periodoElegido, setPeriodo] = useState<Periodo | null>(null);
  const [filtroElegido, setFiltro] = useState<Filtro | null>(null);
  const periodo = periodoElegido ?? periodoInicial;
  const filtro = filtroElegido ?? filtroInicial;
  const anioActual = periodoInicial?.anio ?? 0;
  const [intento, setIntento] = useState(0);
  const [vista, setVista] = useState<"ordenes" | "kilometros">("ordenes");
  const [tipoDashboard, setTipoDashboard] =
    useState<TipoDashboard>("movilizacion");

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
        <VistaMovilizacion
          resumen={resumen}
          resumenAnterior={resumenAnterior}
          movilizaciones={movilizaciones}
          kilometros={kilometros}
          vehiculos={vehiculos}
          conductores={conductores}
          rutas={rutas}
          estados={estados}
          funcionarios={funcionarios}
          vista={vista}
          setVista={setVista}
          reintentar={reintentar}
          textoPeriodo={textoPeriodo}
        />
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

import { useSyncExternalStore } from "react";
import { type Filtro, type Periodo } from "./tipos";

/* ------------------------------------------------------------------ */
/* Constantes y utilidades                                            */
/* ------------------------------------------------------------------ */

export const mesesCortos = [
  "Ene", "Feb", "Mar", "Abr", "May", "Jun",
  "Jul", "Ago", "Sep", "Oct", "Nov", "Dic",
];

export const mesesLargos = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

export const coloresEstados: Record<string, string> = {
  pendiente: "#EAB308",
  aprobada: "#0D9488",
  rechazada: "#EF4444",
  anulada: "#64748B",
};

export const etiquetasEstados: Record<string, string> = {
  pendiente: "Pendientes",
  aprobada: "Aprobadas",
  rechazada: "Rechazadas",
  anulada: "Anuladas",
};

export const pad = (n: number) => String(n).padStart(2, "0");

// Fecha local en formato AAAA-MM-DD (evita el desfase de toISOString con UTC).
export function iso(fecha: Date) {
  return `${fecha.getFullYear()}-${pad(fecha.getMonth() + 1)}-${pad(
    fecha.getDate()
  )}`;
}

// true solo en el navegador. En el servidor y al hidratar es false, así
// la fecha siempre sale del reloj del usuario sin diferencias con el servidor.
export const sinSuscripcion = () => () => {};

export function useEnNavegador() {
  return useSyncExternalStore(
    sinSuscripcion,
    () => true,
    () => false
  );
}

export function crearPeriodoInicial(): Periodo {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const mes = hoy.getMonth() + 1;

  return {
    tipo: "anual",
    anio,
    mes,
    desde: `${anio}-${pad(mes)}-01`,
    hasta: iso(hoy),
  };
}

export function ultimoDiaDelMes(anio: number, mes: number) {
  return new Date(anio, mes, 0).getDate();
}

export function formatearFecha(fecha: string) {
  const [y, m, d] = fecha.split("-");
  return y && m && d ? `${d}/${m}/${y}` : fecha;
}

export function formatearNumero(valor: number) {
  return Number(valor).toLocaleString("es-EC");
}

export function calcularFiltro(p: Periodo): Filtro | null {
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
export function calcularFiltroAnterior(p: Periodo, f: Filtro): Filtro {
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

export function etiquetaPeriodo(p: Periodo, f: Filtro) {
  if (p.tipo === "anual") return `Año ${p.anio}`;
  if (p.tipo === "mensual") return `${mesesLargos[p.mes - 1]} ${p.anio}`;
  return `${formatearFecha(f.desde)} al ${formatearFecha(f.hasta)}`;
}

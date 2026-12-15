// =====================================================
// PAGINACIÓN DE LISTADOS (servidor y navegador)
// =====================================================

export const POR_PAGINA = 50;
const MAX_POR_PAGINA = 100;

export const ESTADOS_ORDEN = [
  "pendiente",
  "aprobada",
  "rechazada",
  "anulada",
] as const;

export type EstadoFiltro = (typeof ESTADOS_ORDEN)[number] | "todas";

export type ResumenEstados = Record<(typeof ESTADOS_ORDEN)[number], number> & {
  total: number;
};

export type ParametrosPaginacion = {
  pagina: number;
  porPagina: number;
  estado: EstadoFiltro;
  busqueda: string;
};

// Lee ?pagina=&por_pagina=&estado=&q= de la URL.
export function leerParametrosPaginacion(
  searchParams: URLSearchParams
): ParametrosPaginacion {
  const pagina = Math.max(1, Math.floor(Number(searchParams.get("pagina")) || 1));
  const porPagina = Math.min(
    MAX_POR_PAGINA,
    Math.max(1, Math.floor(Number(searchParams.get("por_pagina")) || POR_PAGINA))
  );

  const estadoTexto = searchParams.get("estado") ?? "todas";
  const estado = (ESTADOS_ORDEN as readonly string[]).includes(estadoTexto)
    ? (estadoTexto as EstadoFiltro)
    : "todas";

  return {
    pagina,
    porPagina,
    estado,
    busqueda: limpiarBusqueda(searchParams.get("q") ?? ""),
  };
}

// Quita los caracteres que rompen los filtros .or() de Supabase
// (comas, paréntesis, comodines y comillas) y limita el largo.
export function limpiarBusqueda(texto: string) {
  return texto
    .replace(/[,()*%"\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

export function contarEstados(filas: { estado: string }[]): ResumenEstados {
  const resumen: ResumenEstados = {
    total: filas.length,
    pendiente: 0,
    aprobada: 0,
    rechazada: 0,
    anulada: 0,
  };

  for (const fila of filas) {
    if (fila.estado in resumen && fila.estado !== "total") {
      resumen[fila.estado as (typeof ESTADOS_ORDEN)[number]] += 1;
    }
  }

  return resumen;
}

export function totalPaginas(total: number, porPagina: number) {
  return Math.max(1, Math.ceil(total / porPagina));
}

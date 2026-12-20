import * as XLSX from 'xlsx';

// =====================================================
// FUNCIONES COMUNES PARA LEER EXCEL DE TICKETS
// =====================================================
// Las usan importar-excel-tickets.ts (lista de compras) y
// sincronizar-excel-tickets.ts (página de tickets de una compra).

export const REGEX_TICKET = /^[A-Z0-9-]{1,30}$/;
export const MAX_GALONES = 99999999.99;

export interface FilaLeida {
  // Fila real en Excel (cuenta encabezado y filas vacías).
  filaExcel: number;
  // Valores con el encabezado normalizado: "Número de Ticket" -> "numero_ticket".
  datos: Record<string, unknown>;
}

function normalizarEncabezado(col: string): string {
  return col
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    // "Galones (opcional)" -> "galones": la palabra opcional no cambia la columna.
    .replace(/_opcional$/, '');
}

// Lee la primera hoja y verifica que existan las columnas requeridas.
export async function leerFilasExcel(
  file: File,
  columnasRequeridas: readonly string[],
  ayudaColumnas: string
): Promise<FilaLeida[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });

  const nombreHoja = workbook.SheetNames[0];
  if (!nombreHoja) {
    throw new Error('El archivo Excel no contiene hojas.');
  }

  const filasRaw = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    workbook.Sheets[nombreHoja],
    { defval: '', raw: true }
  );

  if (filasRaw.length === 0) {
    throw new Error('El archivo Excel está vacío.');
  }

  const filas = filasRaw.map((fila, index) => {
    // sheet_to_json omite las filas vacías; __rowNum__ es el índice real (base 0).
    const rowNum = (fila as { __rowNum__?: unknown }).__rowNum__;

    const datos: Record<string, unknown> = {};
    for (const [clave, valor] of Object.entries(fila)) {
      const claveNormalizada = normalizarEncabezado(clave);
      if (claveNormalizada) datos[claveNormalizada] = valor;
    }

    return {
      filaExcel: typeof rowNum === 'number' ? rowNum + 1 : index + 2,
      datos,
    };
  });

  const encabezados = new Set(filas.flatMap((f) => Object.keys(f.datos)));
  const faltantes = columnasRequeridas.filter((col) => !encabezados.has(col));

  if (faltantes.length > 0) {
    throw new Error(
      `Faltan columnas en el Excel: ${faltantes.join(', ')}. ${ayudaColumnas}`
    );
  }

  return filas;
}

// Texto de una celda, sin espacios y en mayúsculas.
export function textoCelda(datos: Record<string, unknown>, columna: string) {
  return String(datos[columna] ?? '').trim().toUpperCase();
}

// Galones > 0, con máximo dos decimales. Acepta coma decimal.
export function parsearGalones(valor: unknown): number | null {
  const num =
    typeof valor === 'number'
      ? valor
      : Number(String(valor ?? '').trim().replace(',', '.'));

  if (!Number.isFinite(num) || num <= 0 || num > MAX_GALONES) return null;
  if (Math.abs(num * 100 - Math.round(num * 100)) >= 0.000001) return null;
  return num;
}

// Envía el lote a la API y traduce fila_numero (posición en el lote, base 1)
// al número de fila real del Excel.
export async function enviarLoteExcel<T extends { fila_numero: number }>(
  url: string,
  cuerpo: unknown,
  filasDePayload: number[],
  mensajeError: string
): Promise<T[]> {
  const respuesta = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
  });

  const datos = (await respuesta.json().catch(() => ({}))) as {
    resultados?: T[];
    error?: string;
  };

  if (!respuesta.ok) {
    throw new Error(datos.error || mensajeError);
  }

  return (datos.resultados ?? []).map((r) => ({
    ...r,
    fila_numero: filasDePayload[r.fila_numero - 1] ?? r.fila_numero + 1,
  }));
}

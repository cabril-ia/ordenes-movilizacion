import * as XLSX from 'xlsx';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface FilaExcelTicket {
  numero_compra: string;
  numero_ticket: string;
  galones: string;
}

export interface ResultadoFilaImportacion {
  fila_numero: number;
  numero_compra: string;
  numero_ticket: string;
  estado: 'OK' | 'ERROR' | 'PENDIENTE';
  mensaje: string;
}

export interface RespuestaImportacionExcel {
  ok: boolean;
  totalFilasValidas: number;
  resultados: ResultadoFilaImportacion[];
  errores: ResultadoFilaImportacion[];
}

const COLUMNAS_REQUERIDAS = ['numero_compra', 'numero_ticket', 'galones'] as const;
const REGEX_TICKET = /^[A-Z0-9-]{1,30}$/;

function normalizarEncabezado(col: string): string {
  return col
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function parsearGalones(valor: unknown): number | null {
  if (typeof valor === 'number') {
    return Number.isFinite(valor) && valor > 0 ? valor : null;
  }
  const limpio = String(valor ?? '')
    .trim()
    .replace(',', '.');
  if (!limpio) return null;
  const num = Number(limpio);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export async function importarExcelTickets(
  file: File,
  supabase: SupabaseClient
): Promise<RespuestaImportacionExcel> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });

  const nombreHoja = workbook.SheetNames[0];
  if (!nombreHoja) {
    throw new Error('El archivo Excel no contiene hojas.');
  }

  const hoja = workbook.Sheets[nombreHoja];
  const filasRaw = XLSX.utils.sheet_to_json<Record<string, unknown>>(hoja, {
    defval: '',
    raw: true,
  });

  if (filasRaw.length === 0) {
    throw new Error('El archivo Excel está vacío.');
  }

  // 1. Normalizar encabezados y validar que estén las 3 columnas requeridas
  const filasNormalizadas = filasRaw.map((fila) => {
    const normalizada: Record<string, unknown> = {};
    for (const [clave, valor] of Object.entries(fila)) {
      const claveNormalizada = normalizarEncabezado(clave);
      if (claveNormalizada) {
        normalizada[claveNormalizada] = valor;
      }
    }
    return normalizada;
  });

  const encabezadosPresentes = new Set<string>();
  for (const fila of filasNormalizadas) {
    for (const clave of Object.keys(fila)) {
      encabezadosPresentes.add(clave);
    }
  }

  const columnasFaltantes = COLUMNAS_REQUERIDAS.filter(
    (col) => !encabezadosPresentes.has(col)
  );

  if (columnasFaltantes.length > 0) {
    throw new Error(
      `Faltan columnas requeridas en el Excel: ${columnasFaltantes.join(', ')}. El archivo debe tener las 3 columnas: número de compra, número de ticket y galones.`
    );
  }

  // 2. Preparar filas y validar duplicados dentro del mismo archivo antes de enviar
  const vistosEnArchivo = new Map<string, number>();
  const erroresLocales: ResultadoFilaImportacion[] = [];
  const payload: FilaExcelTicket[] = [];

  filasNormalizadas.forEach((fila, index) => {
    const numeroFilaExcel = index + 2; // +2 por encabezado en fila 1 y base 0
    const numeroCompra = String(fila['numero_compra'] ?? '').trim().toUpperCase();
    const numeroTicket = String(fila['numero_ticket'] ?? '').trim().toUpperCase();
    const galonesRaw = String(fila['galones'] ?? '').trim();

    // Ignorar filas completamente vacías
    if (!numeroCompra && !numeroTicket && !galonesRaw) {
      return;
    }

    if (!numeroCompra) {
      erroresLocales.push({
        fila_numero: numeroFilaExcel,
        numero_compra: numeroCompra,
        numero_ticket: numeroTicket,
        estado: 'ERROR',
        mensaje: 'Falta el número de compra.',
      });
      return;
    }

    if (!numeroTicket || !REGEX_TICKET.test(numeroTicket)) {
      erroresLocales.push({
        fila_numero: numeroFilaExcel,
        numero_compra: numeroCompra,
        numero_ticket: numeroTicket,
        estado: 'ERROR',
        mensaje:
          'Número de ticket inválido (solo letras mayúsculas, números y guion, máx. 30 caracteres).',
      });
      return;
    }

    const galonesNum = parsearGalones(fila['galones']);
    if (galonesNum === null) {
      erroresLocales.push({
        fila_numero: numeroFilaExcel,
        numero_compra: numeroCompra,
        numero_ticket: numeroTicket,
        estado: 'ERROR',
        mensaje: 'Cantidad de galones inválida (debe ser un número mayor a 0).',
      });
      return;
    }

    const filaPrevia = vistosEnArchivo.get(numeroTicket);
    if (filaPrevia !== undefined) {
      erroresLocales.push({
        fila_numero: numeroFilaExcel,
        numero_compra: numeroCompra,
        numero_ticket: numeroTicket,
        estado: 'ERROR',
        mensaje: `Ticket repetido en el archivo (ya aparece en la fila ${filaPrevia}).`,
      });
      return;
    }

    vistosEnArchivo.set(numeroTicket, numeroFilaExcel);
    payload.push({
      numero_compra: numeroCompra,
      numero_ticket: numeroTicket,
      galones: String(galonesNum),
    });
  });

  if (payload.length === 0 && erroresLocales.length === 0) {
    throw new Error('No se encontraron filas con datos para importar.');
  }

  if (erroresLocales.length > 0) {
    return {
      ok: false,
      totalFilasValidas: payload.length,
      resultados: erroresLocales,
      errores: erroresLocales,
    };
  }

  // 3. Enviar a Supabase RPC (valida unicidad global, crea/reutiliza compra e inserta tickets)
  const { data, error } = await supabase.rpc('importar_tickets_combustible', {
    p_filas: payload,
  });

  if (error) {
    throw new Error(error.message || 'Error al importar tickets en Supabase.');
  }

  const resultados = ((data ?? []) as ResultadoFilaImportacion[]).map((r) => ({
    ...r,
    fila_numero: r.fila_numero + 1, // Ajustar a número de fila real del Excel (con fila 1 de encabezados)
  }));

  const errores = resultados.filter((r) => r.estado === 'ERROR');

  return {
    ok: errores.length === 0,
    totalFilasValidas: payload.length,
    resultados,
    errores,
  };
}
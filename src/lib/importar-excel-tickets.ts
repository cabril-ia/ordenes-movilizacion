import {
  REGEX_TICKET,
  enviarLoteExcel,
  leerFilasExcel,
  parsearGalones,
  textoCelda,
} from '@/lib/excel-tickets-comun';

// =====================================================
// IMPORTAR COMPRAS Y TICKETS DESDE EXCEL (lista de compras)
// =====================================================
// Columnas requeridas: numero_compra, numero_ticket. galones es opcional.

export interface FilaExcelTicket {
  numero_compra: string;
  numero_ticket: string;
  galones: string | null;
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

const COLUMNAS_REQUERIDAS = ['numero_compra', 'numero_ticket'] as const;

export async function importarExcelTickets(
  file: File
): Promise<RespuestaImportacionExcel> {
  const filas = await leerFilasExcel(
    file,
    COLUMNAS_REQUERIDAS,
    'El archivo debe tener las columnas numero_compra y numero_ticket (galones es opcional).'
  );

  const vistos = new Map<string, number>();
  const erroresLocales: ResultadoFilaImportacion[] = [];
  const payload: FilaExcelTicket[] = [];
  const filasDePayload: number[] = [];

  for (const { filaExcel, datos } of filas) {
    const compra = textoCelda(datos, 'numero_compra');
    const ticket = textoCelda(datos, 'numero_ticket');
    const galonesTexto = textoCelda(datos, 'galones');

    // Ignorar filas completamente vacías
    if (!compra && !ticket && !galonesTexto) continue;

    const error = (mensaje: string) =>
      erroresLocales.push({
        fila_numero: filaExcel,
        numero_compra: compra,
        numero_ticket: ticket,
        estado: 'ERROR',
        mensaje,
      });

    if (!compra) {
      error('Falta el número de compra.');
      continue;
    }

    if (!REGEX_TICKET.test(ticket)) {
      error('Número de ticket inválido (solo letras, números y guion, máx. 30 caracteres).');
      continue;
    }

    let galonesNormalizados: string | null = null;
    if (galonesTexto !== '') {
      const galones = parsearGalones(datos['galones']);
      if (galones === null) {
        error('Galones inválidos (número mayor a 0, máximo dos decimales) o déjalo vacío.');
        continue;
      }
      galonesNormalizados = String(galones);
    }

    const filaPrevia = vistos.get(ticket);
    if (filaPrevia !== undefined) {
      error(`Ticket repetido en el archivo (ya aparece en la fila ${filaPrevia}).`);
      continue;
    }

    vistos.set(ticket, filaExcel);
    filasDePayload.push(filaExcel);
    payload.push({
      numero_compra: compra,
      numero_ticket: ticket,
      galones: galonesNormalizados,
    });
  }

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

  const resultados = await enviarLoteExcel<ResultadoFilaImportacion>(
    '/api/tickets-combustible/importar-excel',
    { filas: payload },
    filasDePayload,
    'Error al importar tickets.'
  );

  const errores = resultados.filter((r) => r.estado === 'ERROR');

  return {
    ok: errores.length === 0,
    totalFilasValidas: payload.length,
    resultados,
    errores,
  };
}
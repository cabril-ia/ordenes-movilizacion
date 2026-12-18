import {
  REGEX_TICKET,
  enviarLoteExcel,
  leerFilasExcel,
  parsearGalones,
  textoCelda,
} from '@/lib/excel-tickets-comun';

// =====================================================
// AGREGAR / ACTUALIZAR TICKETS DE UNA COMPRA DESDE EXCEL
// =====================================================
// Página de tickets de una compra. Columna requerida: numero_ticket.
// galones es opcional; numero_compra es opcional (si viene, debe ser la compra de la página).

export type EstadoFilaSincronizacion =
  | 'CREADO'
  | 'ACTUALIZADO'
  | 'SIN CAMBIOS'
  | 'PENDIENTE'
  | 'ERROR';

export interface ResultadoFilaSincronizacion {
  fila_numero: number;
  numero_compra: string;
  numero_ticket: string;
  estado: EstadoFilaSincronizacion;
  mensaje: string;
}

export interface RespuestaSincronizacionExcel {
  ok: boolean;
  resultados: ResultadoFilaSincronizacion[];
  errores: ResultadoFilaSincronizacion[];
  creados: number;
  actualizados: number;
  sinCambios: number;
}

interface FilaSincronizacion {
  numero_compra: string;
  numero_ticket: string;
  galones: string | null;
}

const COLUMNAS_REQUERIDAS = ['numero_ticket'] as const;

function armarRespuesta(
  resultados: ResultadoFilaSincronizacion[]
): RespuestaSincronizacionExcel {
  const contar = (estado: EstadoFilaSincronizacion) =>
    resultados.filter((r) => r.estado === estado).length;
  const errores = resultados.filter((r) => r.estado === 'ERROR');

  return {
    ok: errores.length === 0,
    resultados,
    errores,
    creados: contar('CREADO'),
    actualizados: contar('ACTUALIZADO'),
    sinCambios: contar('SIN CAMBIOS'),
  };
}

export async function sincronizarExcelTickets(
  file: File,
  compraId: string,
  numeroCompra: string
): Promise<RespuestaSincronizacionExcel> {
  const filas = await leerFilasExcel(
    file,
    COLUMNAS_REQUERIDAS,
    'Debe tener numero_ticket (galones y numero_compra son opcionales).'
  );

  const compraPagina = numeroCompra.trim().toUpperCase();
  const vistos = new Map<string, number>();
  const erroresLocales: ResultadoFilaSincronizacion[] = [];
  const payload: FilaSincronizacion[] = [];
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
        numero_compra: compra || compraPagina,
        numero_ticket: ticket,
        estado: 'ERROR',
        mensaje,
      });

    if (compra && compra !== compraPagina) {
      error(`La fila indica la compra ${compra}, pero estás en la compra ${compraPagina}.`);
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
    throw new Error('No se encontraron filas con datos para procesar.');
  }

  if (erroresLocales.length > 0) {
    return armarRespuesta(erroresLocales);
  }

  const resultados = await enviarLoteExcel<ResultadoFilaSincronizacion>(
    '/api/tickets-combustible/sincronizar-excel',
    { compra_id: compraId, filas: payload },
    filasDePayload,
    'No se pudieron procesar los tickets.'
  );

  return armarRespuesta(resultados);
}
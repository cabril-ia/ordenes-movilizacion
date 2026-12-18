import * as XLSX from 'xlsx';

// =====================================================
// PLANTILLAS DE EXCEL PARA TICKETS
// =====================================================
// Los encabezados se normalizan al leer: "Número ticket" -> numero_ticket.
// No usar "Número de ticket": se leería como numero_de_ticket.

const ENCABEZADOS = ['Número compra', 'Número ticket', 'Galones (opcional)'];

type Celda = string | number;

function hojaDesdeFilas(filas: Celda[][], anchos: number[]) {
  const hoja = XLSX.utils.aoa_to_sheet(filas);
  hoja['!cols'] = anchos.map((wch) => ({ wch }));

  // Galones con dos decimales (columna C, desde la fila 2).
  for (let fila = 1; fila < filas.length; fila++) {
    const celda = hoja[XLSX.utils.encode_cell({ r: fila, c: 2 })];
    if (celda && typeof celda.v === 'number') celda.z = '0.00';
  }

  return hoja;
}

function hojaInstrucciones(lineas: string[]) {
  const hoja = XLSX.utils.aoa_to_sheet(lineas.map((l) => [l]));
  hoja['!cols'] = [{ wch: 100 }];
  return hoja;
}

function nombreSeguro(texto: string) {
  return texto.replace(/[^A-Za-z0-9-]+/g, '_').replace(/^_+|_+$/g, '') || 'compra';
}

// La app lee siempre la PRIMERA hoja: los datos van primero.
function descargar(
  hojaDatos: XLSX.WorkSheet,
  instrucciones: string[],
  nombreArchivo: string
) {
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hojaDatos, 'Tickets');
  XLSX.utils.book_append_sheet(libro, hojaInstrucciones(instrucciones), 'Instrucciones');
  XLSX.writeFile(libro, nombreArchivo);
}

const REGLAS_COMUNES = [
  'Número ticket: letras, números o guion (máximo 30 caracteres). Se guarda en mayúsculas.',
  'Galones (opcional): si lo llenas, debe ser mayor que 0 con máximo 2 decimales (ej.: 10.5 o 10,50). Puedes dejarlo vacío.',
  "Si el ticket empieza con cero (ej.: 007), escríbelo con un apóstrofo delante ('007) para que Excel no quite el cero.",
  'No cambies los nombres de las columnas. Las filas vacías se ignoran.',
  'Solo se lee la primera hoja (Tickets). Esta hoja de instrucciones no se procesa.',
  'Si alguna fila tiene error, no se guarda ningún cambio: corrige y vuelve a subir el archivo.',
];

// -----------------------------------------------------
// Importar tickets (lista de compras): compra + ticket + galones opcionales
// -----------------------------------------------------
export function descargarPlantillaImportacion() {
  const hoja = hojaDesdeFilas([ENCABEZADOS], [18, 18, 18]);

  descargar(
    hoja,
    [
      'PLANTILLA PARA IMPORTAR TICKETS DE COMBUSTIBLE',
      '',
      'Llena una fila por ticket en la hoja "Tickets".',
      'Número compra: debe ser una compra que ya exista en el sistema.',
      ...REGLAS_COMUNES,
      'Un mismo ticket no puede repetirse dentro de la misma compra.',
      '',
      'Ejemplo:',
      'Número compra | Número ticket | Galones (opcional)',
      'ORDEN-01      | 1001          | ',
      'ORDEN-01      | 1002          | 15.50',
    ],
    'plantilla-importar-tickets.xlsx'
  );
}

// -----------------------------------------------------
// Sincronizar tickets de una compra: trae los tickets actuales
// -----------------------------------------------------
export type TicketPlantilla = {
  numero_ticket: string;
  cantidad_galones: number | null;
  estado_ticket: 'disponible' | 'reservado' | 'utilizado';
};

const ETIQUETA_ESTADO: Record<TicketPlantilla['estado_ticket'], string> = {
  disponible: 'Disponible',
  reservado: 'Reservado (no se puede cambiar)',
  utilizado: 'Utilizado (no se puede cambiar)',
};

export function descargarPlantillaSincronizacion(
  numeroCompra: string,
  tickets: TicketPlantilla[]
) {
  const ordenados = [...tickets].sort((a, b) =>
    a.numero_ticket.localeCompare(b.numero_ticket, 'es', { numeric: true })
  );

  const filas: Celda[][] = [
    [...ENCABEZADOS, 'Estado (solo informativo)'],
    ...ordenados.map((t) => [
      numeroCompra,
      String(t.numero_ticket),
      t.cantidad_galones == null ? '' : Number(t.cantidad_galones),
      ETIQUETA_ESTADO[t.estado_ticket],
    ]),
  ];

  descargar(
    hojaDesdeFilas(filas, [18, 18, 18, 32]),
    [
      `PLANTILLA PARA AGREGAR / ACTUALIZAR TICKETS DE LA COMPRA ${numeroCompra}`,
      '',
      'La hoja "Tickets" trae los tickets activos actuales de la compra.',
      'Para AGREGAR tickets: añade filas nuevas al final.',
      'Para CAMBIAR galones: edita la columna Galones de un ticket disponible (o déjala vacía).',
      'Los tickets reservados o utilizados no se pueden cambiar; si los dejas igual, no pasa nada.',
      'Los tickets que borres del archivo NO se eliminan del sistema (para eso usa "Dar de baja").',
      `Número compra puede quedar vacío, pero si lo llenas debe ser ${numeroCompra}.`,
      'La columna "Estado" es solo informativa y no se procesa.',
      ...REGLAS_COMUNES,
    ],
    `tickets-${nombreSeguro(numeroCompra)}.xlsx`
  );
}
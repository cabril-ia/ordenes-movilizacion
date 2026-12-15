import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import {
  ESTADOS_ORDEN,
  leerParametrosPaginacion,
  type ResumenEstados,
} from "@/lib/paginacion";
import { TODOS_LOS_ROLES, exigirPermiso } from "@/lib/permisos";

// =====================================================
// ESQUEMA DE VALIDACIÓN
// =====================================================

const crearOrdenSchema = z
  .object({
    fecha: z.string().date("La fecha no es válida."),
    tarjeta: z
      .string()
      .regex(
        /^[A-Z]{2}-\d{2}-\d{2}$/,
        "El formato de la tarjeta no es válido."
      ),
    conductor_id: z.string().uuid("Selecciona un conductor válido."),
    funcionario_id: z
      .string()
      .uuid("Selecciona un funcionario solicitante válido."),
    vehiculo_id: z.string().uuid("Selecciona un vehículo válido."),
    hora_salida: z.string().regex(
      /^([01]\d|2[0-3]):[0-5]\d$/,
      "La hora de salida no es válida."
    ),
    hora_llegada: z.string().regex(
      /^([01]\d|2[0-3]):[0-5]\d$/,
      "La hora de llegada no es válida."
    ),
    kilometraje_salida: z.coerce
      .number()
      .finite()
      .min(0, "El kilometraje no puede ser negativo."),
    ruta_id: z.string().uuid("Selecciona una ruta válida."),
    observaciones: z
      .string()
      .max(2000, "Las observaciones son demasiado largas.")
      .nullable()
      .optional(),
    unidad_administrativa: z
      .string()
      .trim()
      .min(1, "La unidad administrativa es obligatoria.")
      .max(200)
      .default("DIRECCION DE TRANSPORTE Y OBRAS PUBLICAS ZONAL 7"),
  })
  .strict();

const COLUMNAS_LISTADO = `
  id,
  numero_orden,
  fecha,
  tarjeta,
  unidad_administrativa,
  funcionario_id,
  nombre_funcionario,
  cargo_funcionario,
  conductor_id,
  vehiculo_id,
  cedula_conductor,
  nombre_conductor,
  puesto_conductor,
  placa_vehiculo,
  registro_vehiculo,
  hora_salida,
  hora_llegada,
  kilometraje_salida,
  kilometraje_llegada,
  destino,
  ruta_id,
  nombre_ruta,
  kilometros_ruta,
  observaciones,
  estado,
  creado_por,
  aprobado_por,
  aprobado_at,
  motivo_rechazo,
  motivo_anulacion,
  created_at,
  updated_at
`;

// =====================================================
// GET: CONSULTAR ÓRDENES
// ADMINISTRADOR Y OPERADOR
// =====================================================

export async function GET(request: Request) {
  try {
    const { supabase, respuesta: error } = await exigirPermiso(
      TODOS_LOS_ROLES,
      "No tienes permisos para consultar órdenes."
    );

    if (error) {
      return error;
    }

    // Siempre paginado (?pagina=1&por_pagina=50 por defecto) para no
    // descargar todas las órdenes de una vez.
    const { searchParams } = new URL(request.url);

    return await listarPagina(supabase, searchParams);
  } catch (error) {
    console.error("Error inesperado al consultar órdenes:", error);

    return NextResponse.json(
      { error: "Ocurrió un error inesperado." },
      { status: 500 }
    );
  }
}

// =====================================================
// TOTALES POR ESTADO
// Solo cuenta (head: true): no descarga ninguna fila, así que tarda lo
// mismo con 100 que con 100.000 órdenes. Respeta RLS como antes.
// =====================================================

async function contarPorEstado(
  supabase: Awaited<ReturnType<typeof createClient>>
): Promise<{ resumen: ResumenEstados | null; error: unknown }> {
  const contar = (estado?: string) => {
    let consulta = supabase
      .from("ordenes_movilizacion")
      .select("id", { count: "exact", head: true });

    if (estado) consulta = consulta.eq("estado", estado);

    return consulta;
  };

  const [total, ...porEstado] = await Promise.all([
    contar(),
    ...ESTADOS_ORDEN.map((estado) => contar(estado)),
  ]);

  const fallo = [total, ...porEstado].find((resultado) => resultado.error);

  if (fallo) return { resumen: null, error: fallo.error };

  const resumen = { total: total.count ?? 0 } as ResumenEstados;

  ESTADOS_ORDEN.forEach((estado, indice) => {
    resumen[estado] = porEstado[indice].count ?? 0;
  });

  return { resumen, error: null };
}

// =====================================================
// GET PAGINADO: ?pagina=1&por_pagina=50&estado=pendiente&q=texto
// =====================================================

async function listarPagina(
  supabase: Awaited<ReturnType<typeof createClient>>,
  searchParams: URLSearchParams
) {
  const { pagina, porPagina, estado, busqueda } =
    leerParametrosPaginacion(searchParams);
  const desde = (pagina - 1) * porPagina;

  let consulta = supabase
    .from("ordenes_movilizacion")
    .select(COLUMNAS_LISTADO, { count: "exact" });

  if (estado !== "todas") {
    consulta = consulta.eq("estado", estado);
  }

  if (busqueda) {
    const patron = `*${busqueda}*`;
    const condiciones = [
      `nombre_conductor.ilike.${patron}`,
      `cedula_conductor.ilike.${patron}`,
      `placa_vehiculo.ilike.${patron}`,
      `destino.ilike.${patron}`,
    ];

    if (/^\d{1,9}$/.test(busqueda)) {
      condiciones.push(`numero_orden.eq.${busqueda}`);
    }

    consulta = consulta.or(condiciones.join(","));
  }

  const [paginaResultado, estados] = await Promise.all([
    consulta
      .order("created_at", { ascending: false })
      .order("id")
      .range(desde, desde + porPagina - 1),
    // Totales por estado (sin filtros) para las tarjetas y los botones.
    contarPorEstado(supabase),
  ]);

  if (paginaResultado.error || estados.error) {
    console.error(
      "Error al consultar órdenes paginadas:",
      paginaResultado.error ?? estados.error
    );

    return NextResponse.json(
      { error: "No se pudieron consultar las órdenes." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      data: paginaResultado.data ?? [],
      total: paginaResultado.count ?? 0,
      pagina,
      por_pagina: porPagina,
      resumen: estados.resumen,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

// =====================================================
// POST: CREAR ORDEN
// ADMINISTRADOR Y OPERADOR
// =====================================================

export async function POST(request: Request) {
  try {
    const { supabase, respuesta: error } = await exigirPermiso(
      TODOS_LOS_ROLES,
      "No tienes permisos para crear órdenes."
    );

    if (error) {
      return error;
    }

    const body = await request.json();

    const validacion = crearOrdenSchema.safeParse(body);

    if (!validacion.success) {
      return NextResponse.json(
        {
          error: "Los datos proporcionados no son válidos.",
          detalles: validacion.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const datos = validacion.data;

    const { data: ordenId, error: rpcError } = await supabase.rpc(
      "crear_orden",
      {
        p_fecha: datos.fecha,
        p_tarjeta: datos.tarjeta,
        p_conductor_id: datos.conductor_id,
        p_vehiculo_id: datos.vehiculo_id,
        p_hora_salida: datos.hora_salida,
        p_hora_llegada: datos.hora_llegada,
        p_kilometraje_salida: datos.kilometraje_salida,
        p_ruta_id: datos.ruta_id,
        p_funcionario_id: datos.funcionario_id,
        p_observaciones: datos.observaciones ?? null,
        p_unidad_administrativa: datos.unidad_administrativa,
      }
    );

    if (rpcError) {
  console.error("Error al crear orden:", rpcError);

  const mensajeError = rpcError.message || "";

  const esErrorKilometraje =
    mensajeError.toLowerCase().includes("kilometraje de salida");

  return NextResponse.json(
    {
      error: esErrorKilometraje
        ? mensajeError
        : "No se pudo crear la orden. Verifica los datos e inténtalo nuevamente.",
    },
    { status: 400 }
  );
}

    return NextResponse.json(
      {
        mensaje: "Orden creada y enviada para revisión correctamente.",
        id: ordenId,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error inesperado al crear orden:", error);

    return NextResponse.json(
      { error: "Ocurrió un error inesperado." },
      { status: 500 }
    );
  }
}
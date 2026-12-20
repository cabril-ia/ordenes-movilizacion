import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { traerTodo } from "@/lib/supabase/traer-todo";
import { contarEstados, leerParametrosPaginacion } from "@/lib/paginacion";
import { TODOS_LOS_ROLES, exigirPermiso } from "@/lib/permisos";

// =====================================================
// ESQUEMA DE VALIDACIÓN
// =====================================================

const crearOrdenCombustibleSchema = z.object({
  compra_combustible_id: z
    .string()
    .uuid("Selecciona una compra de combustible."),

  ticket_combustible_id: z
    .string()
    .uuid("Selecciona un ticket disponible."),

  conductor_responsable_id: z
    .string()
    .uuid("Selecciona el conductor responsable."),

  conductor_tanqueo_id: z
    .string()
    .uuid("Selecciona el conductor de tanqueo."),

  vehiculo_id: z
    .string()
    .uuid("Selecciona un vehículo."),

  kilometraje: z.coerce
    .number()
    .finite()
    .min(0, "El kilometraje no puede ser negativo."),

  cantidad_galones: z.coerce
    .number()
    .finite()
    .positive("La cantidad de galones debe ser mayor que cero.")
    .max(99999999.99, "La cantidad de galones supera el límite permitido."),

  galones_tanque: z.coerce
    .number()
    .finite()
    .min(0, "Los galones en el tanque no pueden ser negativos."),

  fecha: z.string().date("La fecha no es válida."),
});

// =====================================================
// GENERAR TARJETA
// =====================================================

function generarTarjeta(nombre: string, fecha: string): string {
  if (!nombre || !fecha) return "";

  const palabras = nombre.trim().split(/\s+/);

  if (palabras.length < 2) return "";

  const inicialNombre = palabras[0][0];
  const inicialApellido =
    palabras.length >= 4 ? palabras[2][0] : palabras[1][0];

  const [, mes, dia] = fecha.split("-");

  if (!mes || !dia) return "";

  return (
    `${inicialNombre}${inicialApellido}`.toUpperCase() + `-${mes}-${dia}`
  );
}

const COLUMNAS_LISTADO = `
  *,
  compra:compras_combustible (
    numero_compra
  ),
  ticket:tickets_combustible (
    numero_ticket,
    cantidad_galones
  )
`;

type Relacion<T> = T | T[] | null;

type FilaListado = {
  [columna: string]: unknown;
  compra: Relacion<{ numero_compra: string }>;
  ticket: Relacion<{ numero_ticket: string; cantidad_galones: number | null }>;
};

function primero<T>(valor: Relacion<T>): T | null {
  return Array.isArray(valor) ? (valor[0] ?? null) : valor;
}

// Pasa compra y ticket a campos simples, como espera la página.
function aplanarOrden<
  T extends {
    compra: Relacion<{ numero_compra: string }>;
    ticket: Relacion<{ numero_ticket: string; cantidad_galones: number | null }>;
  },
>(orden: T) {
  const compra = primero(orden.compra);
  const ticket = primero(orden.ticket);

  return {
    ...orden,
    numero_compra: compra?.numero_compra ?? "",
    numero_ticket: ticket?.numero_ticket ?? null,
    cantidad_galones: ticket?.cantidad_galones ?? 0,
  };
}

// =====================================================
// GET: LISTAR ÓRDENES DE COMBUSTIBLE
// =====================================================

export async function GET(request: Request) {
  try {
    const { supabase, respuesta: permisoError } = await exigirPermiso(
      TODOS_LOS_ROLES,
      "No tienes permisos para realizar esta operación."
    );

    if (permisoError) return permisoError;

    // Siempre paginado (?pagina=1&por_pagina=50 por defecto) para no
    // descargar todas las órdenes de una vez.
    const { searchParams } = new URL(request.url);

    return await listarPagina(supabase, searchParams);
  } catch (error) {
    console.error("Error inesperado al consultar órdenes de combustible:", error);

    return NextResponse.json(
      { error: "Ocurrió un error inesperado." },
      { status: 500 }
    );
  }
}

// =====================================================
// GET PAGINADO: ?pagina=1&por_pagina=50&estado=pendiente&q=texto
// =====================================================

const MAX_IDS_BUSQUEDA = 50;

async function listarPagina(
  supabase: Awaited<ReturnType<typeof createClient>>,
  searchParams: URLSearchParams
) {
  const { pagina, porPagina, estado, busqueda } =
    leerParametrosPaginacion(searchParams);
  const desde = (pagina - 1) * porPagina;

  // El número de compra y de ticket están en otras tablas:
  // se buscan primero sus ids y luego se filtran las órdenes.
  let condiciones: string | null = null;

  if (busqueda) {
    const patron = `*${busqueda}*`;

    const [compras, tickets] = await Promise.all([
      supabase
        .from("compras_combustible")
        .select("id")
        .ilike("numero_compra", `%${busqueda}%`)
        .limit(MAX_IDS_BUSQUEDA),
      supabase
        .from("tickets_combustible")
        .select("id")
        .ilike("numero_ticket", `%${busqueda}%`)
        .limit(MAX_IDS_BUSQUEDA),
    ]);

    if (compras.error || tickets.error) {
      console.error("Error buscando compras/tickets:", compras.error ?? tickets.error);

      return NextResponse.json(
        { error: "No se pudo realizar la búsqueda." },
        { status: 500 }
      );
    }

    const lista = [
      `tarjeta.ilike.${patron}`,
      `nombre_conductor_responsable.ilike.${patron}`,
      `nombre_conductor_tanqueo.ilike.${patron}`,
      `placa.ilike.${patron}`,
    ];

    // numero_solicitud es numérico: solo se busca el número exacto.
    if (/^\d{1,15}$/.test(busqueda)) {
      lista.push(`numero_solicitud.eq.${busqueda}`);
    }

    const idsCompras = (compras.data ?? []).map((c) => c.id);
    const idsTickets = (tickets.data ?? []).map((t) => t.id);

    if (idsCompras.length > 0) {
      lista.push(`compra_combustible_id.in.(${idsCompras.join(",")})`);
    }

    if (idsTickets.length > 0) {
      lista.push(`ticket_combustible_id.in.(${idsTickets.join(",")})`);
    }

    condiciones = lista.join(",");
  }

  // Misma consulta con los mismos filtros, para la página y para los galones del resultado.
  function consultaFiltrada(columnas: string, contar = false) {
    let consulta = supabase
      .from("ordenes_combustible")
      .select(columnas, contar ? { count: "exact" } : undefined);

    if (estado !== "todas") consulta = consulta.eq("estado", estado);
    if (condiciones) consulta = consulta.or(condiciones);

    return consulta;
  }

  const [paginaResultado, filtradas, todas] = await Promise.all([
    consultaFiltrada(COLUMNAS_LISTADO, true)
      .order("fecha", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(desde, desde + porPagina - 1)
      .overrideTypes<FilaListado[], { merge: false }>(),
    // Galones de todo el resultado filtrado (no solo de esta página).
    traerTodo<{ ticket: Relacion<{ cantidad_galones: number | null }> }>((inicio, fin) =>
      consultaFiltrada("ticket:tickets_combustible ( cantidad_galones )")
        .order("id")
        .range(inicio, fin)
        .overrideTypes<{ ticket: Relacion<{ cantidad_galones: number | null }> }[], { merge: false }>()
    ),
    // Totales generales (sin filtros) para las tarjetas y los botones.
    traerTodo<{
      estado: string;
      vehiculo_id: string | null;
      ticket: Relacion<{ cantidad_galones: number | null }>;
    }>((inicio, fin) =>
      supabase
        .from("ordenes_combustible")
        .select("estado, vehiculo_id, ticket:tickets_combustible ( cantidad_galones )")
        .order("id")
        .range(inicio, fin)
    ),
  ]);

  const errorConsulta = paginaResultado.error ?? filtradas.error ?? todas.error;

  if (errorConsulta) {
    console.error("Error al consultar órdenes de combustible paginadas:", errorConsulta);

    return NextResponse.json(
      { error: "No se pudieron consultar las órdenes de combustible." },
      { status: 500 }
    );
  }

  const galones = (filas: { ticket: Relacion<{ cantidad_galones: number | null }> }[]) =>
    Math.round(
      filas.reduce(
        (total, fila) => total + Number(primero(fila.ticket)?.cantidad_galones ?? 0),
        0
      ) * 100
    ) / 100;

  return NextResponse.json(
    {
      data: (paginaResultado.data ?? []).map(aplanarOrden),
      total: paginaResultado.count ?? 0,
      pagina,
      por_pagina: porPagina,
      galones_resultado: galones(filtradas.data),
      resumen: {
        ...contarEstados(todas.data),
        galones: galones(todas.data),
        vehiculos: new Set(
          todas.data.map((fila) => fila.vehiculo_id).filter(Boolean)
        ).size,
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

// =====================================================
// POST: CREAR ORDEN DE COMBUSTIBLE
// =====================================================

export async function POST(request: Request) {
  try {
    const { supabase, user, respuesta: permisoError } = await exigirPermiso(
      TODOS_LOS_ROLES,
      "No tienes permisos para realizar esta operación."
    );

    if (permisoError || !user) return permisoError;

    const body = await request.json();

    const validacion = crearOrdenCombustibleSchema.safeParse(body);

    if (!validacion.success) {
      return NextResponse.json(
        {
          error: validacion.error.issues[0]?.message ?? "Los datos enviados no son válidos.",
        },
        { status: 400 }
      );
    }

    const datos = validacion.data;

    // -------------------------------------------------
    // Validar compra de combustible
    // -------------------------------------------------

    const { data: compra, error: compraError } = await supabase
      .from("compras_combustible")
      .select("id, numero_compra, activo")
      .eq("id", datos.compra_combustible_id)
      .maybeSingle();

    if (compraError || !compra || !compra.activo) {
      return NextResponse.json(
        { error: "La compra de combustible no existe o está inactiva." },
        { status: 400 }
      );
    }

    // -------------------------------------------------
    // Validar ticket seleccionado
    // -------------------------------------------------

    const { data: ticket, error: ticketError } = await supabase
      .from("tickets_combustible")
      .select("id, numero_ticket, cantidad_galones, compra_combustible_id, activo")
      .eq("id", datos.ticket_combustible_id)
      .eq("compra_combustible_id", compra.id)
      .maybeSingle();

    if (ticketError || !ticket || !ticket.activo) {
      return NextResponse.json(
        { error: "El ticket no existe, está inactivo o no pertenece a la compra seleccionada." },
        { status: 400 }
      );
    }

    // -------------------------------------------------
    // Verificar que el ticket esté disponible
    // -------------------------------------------------

    const { data: ordenExistente, error: ordenExistenteError } =
      await supabase
        .from("ordenes_combustible")
        .select("id")
        .eq("ticket_combustible_id", ticket.id)
        .in("estado", ["pendiente", "aprobada"])
        .maybeSingle();

    if (ordenExistenteError) {
      console.error("Error al verificar disponibilidad del ticket:", ordenExistenteError);

      return NextResponse.json(
        { error: "No se pudo verificar la disponibilidad del ticket." },
        { status: 500 }
      );
    }

    if (ordenExistente) {
      return NextResponse.json(
        { error: "El ticket seleccionado ya está reservado o utilizado en otra orden." },
        { status: 409 }
      );
    }

    // -------------------------------------------------
    // Consultar conductores
    // -------------------------------------------------

    const { data: conductorResponsable, error: responsableError } =
      await supabase
        .from("conductores")
        .select("id, nombre, activo")
        .eq("id", datos.conductor_responsable_id)
        .maybeSingle();

    if (responsableError || !conductorResponsable || !conductorResponsable.activo) {
      return NextResponse.json(
        { error: "El conductor responsable no existe o está inactivo." },
        { status: 400 }
      );
    }

    const { data: conductorTanqueo, error: tanqueoError } = await supabase
      .from("conductores")
      .select("id, nombre, activo")
      .eq("id", datos.conductor_tanqueo_id)
      .maybeSingle();

    if (tanqueoError || !conductorTanqueo || !conductorTanqueo.activo) {
      return NextResponse.json(
        { error: "El conductor de tanqueo no existe o está inactivo." },
        { status: 400 }
      );
    }

    // -------------------------------------------------
    // Consultar vehículo y tipo
    // -------------------------------------------------

    const { data: vehiculo, error: vehiculoError } = await supabase
      .from("vehiculos")
      .select(`
        id,
        placa,
        registro,
        marca,
        activo,
        tipo_vehiculo_id,
        tipos_vehiculo (
          id,
          nombre
        )
      `)
      .eq("id", datos.vehiculo_id)
      .maybeSingle();

    if (vehiculoError || !vehiculo || !vehiculo.activo) {
      return NextResponse.json(
        { error: "El vehículo no existe o está inactivo." },
        { status: 400 }
      );
    }

    // -------------------------------------------------
    // Generar tarjeta desde conductor de tanqueo
    // -------------------------------------------------

    const tarjeta = generarTarjeta(conductorTanqueo.nombre, datos.fecha);

    if (!tarjeta) {
      return NextResponse.json(
        {
          error: "No se pudo generar la tarjeta. Verifica el nombre del conductor de tanqueo.",
        },
        { status: 400 }
      );
    }

    // -------------------------------------------------
    // Obtener nombre del tipo de vehículo
    // -------------------------------------------------

    const tipoVehiculo = Array.isArray(vehiculo.tipos_vehiculo)
      ? vehiculo.tipos_vehiculo[0]
      : vehiculo.tipos_vehiculo;

    // -------------------------------------------------
    // Insertar orden (sin cantidad_galones en ordenes_combustible)
    // -------------------------------------------------

    const { data: orden, error: insertError } = await supabase
      .from("ordenes_combustible")
      .insert({
        compra_combustible_id: compra.id,
        ticket_combustible_id: ticket.id,

        conductor_responsable_id: conductorResponsable.id,
        nombre_conductor_responsable: conductorResponsable.nombre,

        conductor_tanqueo_id: conductorTanqueo.id,
        nombre_conductor_tanqueo: conductorTanqueo.nombre,

        vehiculo_id: vehiculo.id,
        codigo_vehiculo_mtop: vehiculo.registro,
        tipo_vehiculo_id: vehiculo.tipo_vehiculo_id,
        nombre_tipo_vehiculo: tipoVehiculo?.nombre ?? null,
        marca: vehiculo.marca,
        placa: vehiculo.placa,

        kilometraje: datos.kilometraje,
        galones_tanque: datos.galones_tanque,

        tarjeta,
        fecha: datos.fecha,
        created_by: user.id,
      })
      .select("id, numero_solicitud")
      .single();

    if (insertError || !orden) {
      console.error("Error al crear orden de combustible:", insertError);

      return NextResponse.json(
        { error: "No se pudo crear la orden de combustible." },
        { status: 500 }
      );
    }

    // Guardar la cantidad de galones en el ticket de la orden.
    // Se hace con una función SQL porque el operador no puede modificar
    // tickets directamente (supabase/guardar-galones-orden-combustible.sql).
    const { error: errorTicketGalones } = await supabase.rpc(
      "guardar_galones_orden_combustible",
      { p_orden_id: orden.id, p_galones: datos.cantidad_galones }
    );

    if (errorTicketGalones) {
      console.error("Error guardando galones del ticket:", errorTicketGalones);

      return NextResponse.json(
        {
          error: `La orden se creó, pero no se pudieron guardar los galones: ${errorTicketGalones.message} Edita la orden para ingresarlos de nuevo.`,
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        message: "Orden de combustible creada correctamente.",
        id: orden.id,
        numero_solicitud: orden.numero_solicitud,
        tarjeta,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error inesperado al crear orden de combustible:", error);

    return NextResponse.json(
      { error: "Ocurrió un error inesperado." },
      { status: 500 }
    );
  }
}
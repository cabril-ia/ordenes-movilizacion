import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

// =====================================================
// VERIFICAR USUARIO Y PERMISOS
// =====================================================

async function verificarUsuario() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      supabase,
      error: NextResponse.json(
        { error: "No autorizado. Inicia sesión nuevamente." },
        { status: 401 }
      ),
    };
  }

  const { data: perfil, error: perfilError } = await supabase
    .from("profiles")
    .select("rol, activo")
    .eq("id", user.id)
    .single();

  if (
    perfilError ||
    !perfil ||
    !perfil.activo ||
    !["administrador", "operador"].includes(perfil.rol)
  ) {
    return {
      supabase,
      error: NextResponse.json(
        { error: "No tienes permisos para consultar esta orden." },
        { status: 403 }
      ),
    };
  }

  return { supabase, error: null };
}

// =====================================================
// CONSULTAR ORDEN DE COMBUSTIBLE POR ID
// =====================================================

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { supabase, error: permisoError } =
      await verificarUsuario();

    if (permisoError) {
      return permisoError;
    }

    const { id } = await params;

    const validacionId = z.string().uuid().safeParse(id);

    if (!validacionId.success) {
      return NextResponse.json(
        { error: "El identificador de la orden no es válido." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("ordenes_combustible")
      .select(`
        *,
        compra:compras_combustible (
          numero_compra
        ),
        ticket:tickets_combustible (
          numero_ticket,
          cantidad_galones
        )
      `)
      .eq("id", id)
      .maybeSingle();

    if (error) {
      console.error(
        "Error al consultar orden de combustible:",
        error
      );

      return NextResponse.json(
        { error: "No se pudo consultar la orden de combustible." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "No se encontró la orden de combustible." },
        { status: 404 }
      );
    }

    const compra = Array.isArray(data.compra)
      ? data.compra[0]
      : data.compra;

    const ticket = Array.isArray(data.ticket)
      ? data.ticket[0]
      : data.ticket;

    const orden = {
      ...data,
      numero_compra: compra?.numero_compra ?? "",
      numero_ticket: ticket?.numero_ticket ?? null,
      cantidad_galones: ticket?.cantidad_galones ?? 0,
    };

    // Consultar historial de aprobaciones
    const { data: historial, error: historialError } = await supabase
      .from("aprobaciones_combustible")
      .select(`
        id,
        orden_combustible_id,
        usuario_id,
        decision,
        comentario,
        created_at,
        profiles (
          nombre
        )
      `)
      .eq("orden_combustible_id", id)
      .order("created_at", { ascending: true });

    if (historialError) {
      console.error(
        "Error al consultar historial de combustible:",
        historialError
      );

      return NextResponse.json(
        { error: "No se pudo consultar el historial de la orden." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        data: orden,
        historial: historial ?? [],
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error(
      "Error inesperado al consultar orden de combustible:",
      error
    );

    return NextResponse.json(
      { error: "Ocurrió un error inesperado al consultar la orden." },
      { status: 500 }
    );
  }
}

// =====================================================
// PATCH: EDITAR ORDEN DE COMBUSTIBLE
// Administrador: órdenes pendientes o rechazadas.
// Operador: solo sus propias órdenes pendientes o rechazadas.
// =====================================================

const editarOrdenCombustibleSchema = z.object({
  compra_combustible_id: z.string().uuid(
    "Selecciona una compra de combustible."
  ),

  ticket_combustible_id: z.string().uuid(
    "Selecciona un ticket disponible."
  ),

  conductor_responsable_id: z.string().uuid(
    "Selecciona el conductor responsable."
  ),

  conductor_tanqueo_id: z.string().uuid(
    "Selecciona el conductor de tanqueo."
  ),

  vehiculo_id: z.string().uuid(
    "Selecciona un vehículo."
  ),

  kilometraje: z.coerce.number().finite().min(
    0,
    "El kilometraje no puede ser negativo."
  ),

  galones_tanque: z.coerce.number().finite().min(
    0,
    "Los galones en el tanque no pueden ser negativos."
  ),

  fecha: z.string().date("La fecha no es válida."),
});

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

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "No autorizado. Inicia sesión nuevamente." },
        { status: 401 }
      );
    }

    const { data: perfil, error: perfilError } = await supabase
      .from("profiles")
      .select("rol, activo")
      .eq("id", user.id)
      .maybeSingle();

    if (
      perfilError ||
      !perfil ||
      !perfil.activo ||
      !["administrador", "operador"].includes(perfil.rol)
    ) {
      return NextResponse.json(
        { error: "No tienes permisos para editar esta orden." },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json(
        { error: "El identificador de la orden no es válido." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const validacion = editarOrdenCombustibleSchema.safeParse(body);

    if (!validacion.success) {
      return NextResponse.json(
        {
          error:
            validacion.error.issues[0]?.message ??
            "Los datos enviados no son válidos.",
        },
        { status: 400 }
      );
    }

    const datos = validacion.data;

    // -------------------------------------------------
    // Orden actual y permisos de edición
    // -------------------------------------------------

    const { data: ordenActual, error: ordenError } = await supabase
      .from("ordenes_combustible")
      .select(`
        id,
        estado,
        created_by,
        vehiculo_id,
        kilometraje,
        compra_combustible_id,
        ticket_combustible_id
      `)
      .eq("id", id)
      .maybeSingle();

    if (ordenError) {
      console.error("Error al consultar orden de combustible:", ordenError);

      return NextResponse.json(
        { error: "No se pudo consultar la orden de combustible." },
        { status: 500 }
      );
    }

    if (!ordenActual) {
      return NextResponse.json(
        { error: "No se encontró la orden de combustible." },
        { status: 404 }
      );
    }

    const estadoEditable =
      ordenActual.estado === "pendiente" ||
      ordenActual.estado === "rechazada";

    const puedeEditar =
      estadoEditable &&
      (perfil.rol === "administrador" ||
        ordenActual.created_by === user.id);

    if (!puedeEditar) {
      return NextResponse.json(
        {
          error:
            "Solo se pueden editar órdenes pendientes o rechazadas. El operador solo puede editar sus propias órdenes.",
        },
        { status: 403 }
      );
    }

    // =====================================================
    // VALIDAR COMPRA DE COMBUSTIBLE
    // =====================================================

    const { data: compra, error: compraError } = await supabase
      .from("compras_combustible")
      .select("id, numero_compra, activo")
      .eq("id", datos.compra_combustible_id)
      .maybeSingle();

    if (compraError) {
      return NextResponse.json(
        { error: "No se pudo verificar la compra de combustible." },
        { status: 500 }
      );
    }

    if (!compra || !compra.activo) {
      return NextResponse.json(
        { error: "La compra seleccionada no existe o está inactiva." },
        { status: 400 }
      );
    }

    // =====================================================
    // VALIDAR TICKET DE COMBUSTIBLE
    // =====================================================

    const { data: ticket, error: ticketError } = await supabase
      .from("tickets_combustible")
      .select("id, numero_ticket, cantidad_galones, compra_combustible_id, activo")
      .eq("id", datos.ticket_combustible_id)
      .eq("compra_combustible_id", compra.id)
      .maybeSingle();

    if (ticketError) {
      return NextResponse.json(
        { error: "No se pudo verificar el ticket de combustible." },
        { status: 500 }
      );
    }

    if (!ticket || !ticket.activo) {
      return NextResponse.json(
        { error: "El ticket no existe, está inactivo o no pertenece a la compra seleccionada." },
        { status: 400 }
      );
    }

    // =====================================================
    // VERIFICAR DISPONIBILIDAD DEL TICKET
    // =====================================================

    if (ticket.id !== ordenActual.ticket_combustible_id) {
      const { data: ticketOcupado, error: ocupacionError } = await supabase
        .from("ordenes_combustible")
        .select("id")
        .eq("ticket_combustible_id", ticket.id)
        .in("estado", ["pendiente", "aprobada"])
        .neq("id", id)
        .maybeSingle();

      if (ocupacionError) {
        return NextResponse.json(
          { error: "No se pudo verificar la disponibilidad del ticket." },
          { status: 500 }
        );
      }

      if (ticketOcupado) {
        return NextResponse.json(
          { error: "Este ticket ya está reservado o utilizado en otra orden." },
          { status: 409 }
        );
      }
    }

    // -------------------------------------------------
    // Conductores
    // -------------------------------------------------

    const { data: conductorResponsable, error: responsableError } = await supabase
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
    // Vehículo y tipo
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
    // Tarjeta y tipo de vehículo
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

    const tipoVehiculo = Array.isArray(vehiculo.tipos_vehiculo)
      ? vehiculo.tipos_vehiculo[0]
      : vehiculo.tipos_vehiculo;

    // -------------------------------------------------
    // Actualizar orden
    // -------------------------------------------------

    const { data: ordenActualizada, error: updateError } = await supabase
      .from("ordenes_combustible")
      .update({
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
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (updateError) {
      console.error("Error al actualizar orden de combustible:", updateError);

      if (updateError.code === "23505") {
        return NextResponse.json(
          {
            error: "Este ticket ya está reservado o utilizado en otra orden.",
          },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { error: "No se pudo actualizar la orden de combustible." },
        { status: 500 }
      );
    }

    // Si la política RLS no permite UPDATE, no se modifica ninguna fila.
    if (!ordenActualizada) {
      return NextResponse.json(
        {
          error:
            "La base de datos no permitió actualizar la orden. Verifica la política de actualización (RLS) de la tabla ordenes_combustible.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json({
      message: "Orden de combustible actualizada correctamente.",
      id,
      tarjeta,
    });
  } catch (error) {
    console.error("Error inesperado al editar orden de combustible:", error);

    return NextResponse.json(
      { error: "Ocurrió un error inesperado al editar la orden." },
      { status: 500 }
    );
  }
}
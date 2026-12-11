import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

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

  galones_tanque: z.coerce
    .number()
    .finite()
    .min(0, "Los galones en el tanque no pueden ser negativos."),

  fecha: z.string().date("La fecha no es válida."),
});

// =====================================================
// VERIFICACIÓN DE USUARIO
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
      user: null,
      error: NextResponse.json(
        { error: "No has iniciado sesión." },
        { status: 401 }
      ),
    };
  }

  const { data: perfil, error: perfilError } = await supabase
    .from("profiles")
    .select("rol, activo")
    .eq("id", user.id)
    .maybeSingle();

  if (perfilError || !perfil || !perfil.activo) {
    return {
      supabase,
      user: null,
      error: NextResponse.json(
        { error: "Usuario inactivo o perfil no disponible." },
        { status: 403 }
      ),
    };
  }

  if (!["administrador", "operador"].includes(perfil.rol)) {
    return {
      supabase,
      user: null,
      error: NextResponse.json(
        { error: "No tienes permisos para realizar esta operación." },
        { status: 403 }
      ),
    };
  }

  return {
    supabase,
    user,
    error: null,
  };
}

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

// =====================================================
// GET: LISTAR ÓRDENES DE COMBUSTIBLE
// =====================================================

export async function GET() {
  try {
    const { supabase, error: permisoError } = await verificarUsuario();

    if (permisoError) return permisoError;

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
      .order("fecha", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error al consultar órdenes de combustible:", error);

      return NextResponse.json(
        { error: "No se pudieron consultar las órdenes de combustible." },
        { status: 500 }
      );
    }

    const ordenes = (data ?? []).map((orden) => {
      const compra = Array.isArray(orden.compra)
        ? orden.compra[0]
        : orden.compra;

      const ticket = Array.isArray(orden.ticket)
        ? orden.ticket[0]
        : orden.ticket;

      return {
        ...orden,
        numero_compra: compra?.numero_compra ?? "",
        numero_ticket: ticket?.numero_ticket ?? null,
        cantidad_galones: ticket?.cantidad_galones ?? 0,
      };
    });

    return NextResponse.json(
      { data: ordenes },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Error inesperado al consultar órdenes de combustible:", error);

    return NextResponse.json(
      { error: "Ocurrió un error inesperado." },
      { status: 500 }
    );
  }
}

// =====================================================
// POST: CREAR ORDEN DE COMBUSTIBLE
// =====================================================

export async function POST(request: Request) {
  try {
    const { supabase, user, error: permisoError } = await verificarUsuario();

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
    // Insertar orden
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

    if (insertError) {
      console.error("Error al crear orden de combustible:", insertError);

      return NextResponse.json(
        { error: "No se pudo crear la orden de combustible." },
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
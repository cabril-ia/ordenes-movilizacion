import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

// =====================================================
// ESQUEMA DE VALIDACIÓN
// =====================================================

const crearOrdenCombustibleSchema = z.object({
  numero_orden_combustible: z
    .string()
    .trim()
    .min(1, "Ingresa el número de orden de combustible."),
  numero_ticket: z.string().trim().min(1, "Ingresa el número de ticket."),

  conductor_responsable_id: z.string().uuid("Selecciona el conductor responsable."),
  conductor_tanqueo_id: z.string().uuid("Selecciona el conductor de tanqueo."),
  vehiculo_id: z.string().uuid("Selecciona un vehículo."),

  kilometraje: z.coerce.number().finite().min(0, "El kilometraje no puede ser negativo."),
  cantidad_galones: z.coerce.number().finite().positive("La cantidad de galones debe ser mayor que cero."),
  galones_tanque: z.coerce.number().finite().min(0, "Los galones en el tanque no pueden ser negativos."),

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
      .select("*")
      .order("fecha", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error al consultar órdenes de combustible:", error);

      return NextResponse.json(
        { error: "No se pudieron consultar las órdenes de combustible." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { data: data ?? [] },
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
    // Validar último kilometraje
    // -------------------------------------------------

    const { data: ultimoKilometraje, error: kilometrajeError } =
      await supabase.rpc("obtener_ultimo_kilometraje_vehiculo", {
        p_vehiculo_id: datos.vehiculo_id,
        p_orden_id: null,
      });

    if (kilometrajeError) {
      console.error("Error al validar kilometraje:", kilometrajeError);

      return NextResponse.json(
        { error: "No se pudo validar el último kilometraje del vehículo." },
        { status: 500 }
      );
    }

    if (
      ultimoKilometraje !== null &&
      datos.kilometraje < Number(ultimoKilometraje)
    ) {
      return NextResponse.json(
        {
          error: `El kilometraje ingresado (${datos.kilometraje}) no puede ser inferior al último registrado (${ultimoKilometraje}).`,
        },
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
        numero_orden_combustible: datos.numero_orden_combustible,
        numero_ticket: datos.numero_ticket,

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
        cantidad_galones: datos.cantidad_galones,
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
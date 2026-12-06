import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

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

// =====================================================
// VERIFICAR USUARIO ACTIVO Y ROL
// =====================================================

async function verificarUsuario(
  rolesPermitidos: string[],
  mensajePermiso: string
) {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      supabase,
      error: NextResponse.json(
        { error: "No has iniciado sesión." },
        { status: 401 }
      ),
    };
  }

  const { data: perfil, error: perfilError } = await supabase
    .from("profiles")
    .select("id, rol, activo")
    .eq("id", user.id)
    .maybeSingle();

  if (perfilError || !perfil || !perfil.activo) {
    return {
      supabase,
      error: NextResponse.json(
        { error: "Usuario inactivo o perfil no disponible." },
        { status: 403 }
      ),
    };
  }

  if (!rolesPermitidos.includes(perfil.rol)) {
    return {
      supabase,
      error: NextResponse.json(
        { error: mensajePermiso },
        { status: 403 }
      ),
    };
  }

  return {
    supabase,
    error: null,
  };
}

// =====================================================
// GET: CONSULTAR ÓRDENES
// ADMINISTRADOR Y OPERADOR
// =====================================================

export async function GET() {
  try {
    const { supabase, error } = await verificarUsuario(
      ["administrador", "operador"],
      "No tienes permisos para consultar órdenes."
    );

    if (error) {
      return error;
    }

    const { data, error: consultaError } = await supabase
      .from("ordenes_movilizacion")
      .select(`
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
      `)
      .order("created_at", { ascending: false });

    if (consultaError) {
      console.error("Error al consultar órdenes:", consultaError);

      return NextResponse.json(
        { error: "No se pudieron consultar las órdenes." },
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
    console.error("Error inesperado al consultar órdenes:", error);

    return NextResponse.json(
      { error: "Ocurrió un error inesperado." },
      { status: 500 }
    );
  }
}

// =====================================================
// POST: CREAR ORDEN
// ADMINISTRADOR Y OPERADOR
// =====================================================

export async function POST(request: Request) {
  try {
    const { supabase, error } = await verificarUsuario(
      ["administrador", "operador"],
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
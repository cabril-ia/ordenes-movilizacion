import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const textoOpcional = (max: number) =>
  z.string().trim().max(max).nullish().transform((value) => value || null);

const anioSchema = z.preprocess(
  (value) => value === "" || value === null || value === undefined
    ? null
    : Number(value),
  z.number()
    .int()
    .min(1900)
    .max(new Date().getFullYear() + 1)
    .nullable()
);

const fechaSchema = z.preprocess(
  (value) => value === "" || value === undefined ? null : value,
  z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida.")
    .nullable()
);

const editarSchema = z.object({
  placa: z.string().trim().min(3).max(15),
  registro: z.string().trim().min(1).max(20),
  anio_fabricacion: anioSchema,
  modelo: textoOpcional(60),
  marca: textoOpcional(60),
  color: textoOpcional(40),
  vigencia_matricula: fechaSchema,
  tipo_vehiculo_id: z.string().uuid().nullable(),
  conductor_responsable_id: z.string().uuid(),
}).strict();

const estadoSchema = z.object({
  activo: z.boolean(),
}).strict();

async function verificarAdministrador() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      autorizado: false as const,
      supabase,
      respuesta: NextResponse.json(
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

  if (
    perfilError ||
    !perfil ||
    !perfil.activo ||
    perfil.rol !== "administrador"
  ) {
    return {
      autorizado: false as const,
      supabase,
      respuesta: NextResponse.json(
        { error: "No tienes permisos para realizar esta operación." },
        { status: 403 }
      ),
    };
  }

  return {
    autorizado: true as const,
    supabase,
    respuesta: null,
  };
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { autorizado, supabase, respuesta } =
    await verificarAdministrador();

  if (!autorizado) {
    return respuesta;
  }

  try {
    const { id } = await params;

    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json(
        { error: "El identificador del vehículo no es válido." },
        { status: 400 }
      );
    }

    const body = await request.json();

    // Cambio de estado
    const validacionEstado = estadoSchema.safeParse(body);

    if (validacionEstado.success) {
      const { error } = await supabase.rpc("cambiar_estado_vehiculo", {
        p_id: id,
        p_activo: validacionEstado.data.activo,
      });

      if (error) {
        return NextResponse.json(
          { error: error.message },
          { status: 400 }
        );
      }

      return NextResponse.json({
        mensaje: "Estado del vehículo actualizado correctamente.",
      });
    }

    // Edición de datos del vehículo
    const validacionEdicion = editarSchema.safeParse(body);

    if (!validacionEdicion.success) {
      return NextResponse.json(
        { error: "Los datos del vehículo no son válidos." },
        { status: 400 }
      );
    }

    const {
      placa,
      registro,
      anio_fabricacion,
      modelo,
      marca,
      color,
      vigencia_matricula,
      tipo_vehiculo_id,
      conductor_responsable_id,
    } = validacionEdicion.data;

    const { error } = await supabase.rpc("actualizar_vehiculo", {
      p_id: id,
      p_placa: placa,
      p_registro: registro,
      p_anio_fabricacion: anio_fabricacion,
      p_modelo: modelo,
      p_marca: marca,
      p_color: color,
      p_vigencia_matricula: vigencia_matricula,
      p_tipo_vehiculo_id: tipo_vehiculo_id,
      p_conductor_responsable_id: conductor_responsable_id,
    });

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          {
            error:
              "La placa, el registro o el conductor responsable ya están asignados.",
          },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    return NextResponse.json({
      mensaje: "Vehículo actualizado correctamente.",
    });
  } catch {
    return NextResponse.json(
      { error: "No se pudo procesar la solicitud." },
      { status: 400 }
    );
  }
}
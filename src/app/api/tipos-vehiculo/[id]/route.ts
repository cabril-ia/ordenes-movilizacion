
import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const actualizarTipoSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(100, "El nombre no puede superar los 100 caracteres."),
});

const estadoTipoSchema = z.object({
  activo: z.boolean(),
});

async function verificarAdministrador(
  supabase: Awaited<ReturnType<typeof createClient>>
) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      autorizado: false,
      status: 401,
      error: "Debes iniciar sesión.",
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
      autorizado: false,
      status: 403,
      error: "No tienes permisos para administrar tipos de vehículos.",
    };
  }

  return {
    autorizado: true,
    status: 200,
    error: "",
  };
}

// ACTUALIZAR TIPO DE VEHÍCULO
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();

    const autorizacion = await verificarAdministrador(supabase);

    if (!autorizacion.autorizado) {
      return NextResponse.json(
        { error: autorizacion.error },
        { status: autorizacion.status }
      );
    }

    const { id } = await params;

    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json(
        { error: "El identificador del tipo de vehículo no es válido." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const validacion = actualizarTipoSchema.safeParse(body);

    if (!validacion.success) {
      return NextResponse.json(
        {
          error:
            validacion.error.issues[0]?.message ??
            "Los datos del tipo de vehículo no son válidos.",
        },
        { status: 400 }
      );
    }

    const { nombre } = validacion.data;

    const { data, error } = await supabase
      .from("tipos_vehiculo")
      .update({
        nombre,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("Error actualizando tipo de vehículo:", error.message);

      if (error.code === "23505") {
        return NextResponse.json(
          { error: "Ya existe otro tipo de vehículo con ese nombre." },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { error: "No se pudo actualizar el tipo de vehículo." },
        { status: 400 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "No se encontró el tipo de vehículo." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      mensaje: "Tipo de vehículo actualizado correctamente.",
      id: data.id,
    });
  } catch (error) {
    console.error("Error en PUT tipos de vehículos:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al actualizar el tipo de vehículo." },
      { status: 500 }
    );
  }
}

// ACTIVAR / DESACTIVAR TIPO DE VEHÍCULO
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();

    const autorizacion = await verificarAdministrador(supabase);

    if (!autorizacion.autorizado) {
      return NextResponse.json(
        { error: autorizacion.error },
        { status: autorizacion.status }
      );
    }

    const { id } = await params;

    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json(
        { error: "El identificador del tipo de vehículo no es válido." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const validacion = estadoTipoSchema.safeParse(body);

    if (!validacion.success) {
      return NextResponse.json(
        { error: "El estado del tipo de vehículo no es válido." },
        { status: 400 }
      );
    }

    const { activo } = validacion.data;

    const { data, error } = await supabase
      .from("tipos_vehiculo")
      .update({
        activo,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("Error cambiando estado del tipo de vehículo:", error.message);

      return NextResponse.json(
        { error: "No se pudo cambiar el estado del tipo de vehículo." },
        { status: 400 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "No se encontró el tipo de vehículo." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      mensaje: activo
        ? "Tipo de vehículo activado correctamente."
        : "Tipo de vehículo desactivado correctamente.",
      id: data.id,
    });
  } catch (error) {
    console.error("Error en PATCH tipos de vehículos:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al cambiar el estado." },
      { status: 500 }
    );
  }
}

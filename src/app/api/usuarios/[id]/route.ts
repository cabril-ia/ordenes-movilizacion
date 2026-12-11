
import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

const usuarioSchema = z.object({
  nombre: z.string().trim().min(2).max(100),
  rol: z.enum(["administrador", "operador"]),
  activo: z.boolean(),
});

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(
  request: Request,
  context: RouteContext
) {
  try {
    const { id } = await context.params;

    const idValido = z.string().uuid().safeParse(id);

    if (!idValido.success) {
      return NextResponse.json(
        { error: "El identificador del usuario no es válido." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const validacion = usuarioSchema.safeParse(body);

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

    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Debes iniciar sesión." },
        { status: 401 }
      );
    }

    // Verificar que el usuario que realiza la operación
    // sea un administrador activo.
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
      return NextResponse.json(
        { error: "No tienes permisos para administrar usuarios." },
        { status: 403 }
      );
    }

    // La función SQL realiza las validaciones y la actualización
    // dentro de una transacción.
    const { error: actualizacionError } = await supabase.rpc(
      "administrar_usuario",
      {
        p_usuario_id: id,
        p_nombre: validacion.data.nombre,
        p_rol: validacion.data.rol,
        p_activo: validacion.data.activo,
      }
    );

    if (actualizacionError) {
      const mensaje = actualizacionError.message;

      const errorControlado = [
        "No puedes quitarte tus propios permisos ni desactivarte.",
        "No puedes modificar al último administrador activo.",
        "No tienes permisos para administrar usuarios.",
        "El usuario no existe.",
        "Los datos del usuario no son válidos.",
      ].find((texto) => mensaje.includes(texto));

      return NextResponse.json(
        {
          error: errorControlado ?? "No se pudo actualizar el usuario.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      mensaje: "Usuario actualizado correctamente.",
    });
  } catch (error) {
    console.error("Error al actualizar usuario:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al actualizar el usuario." },
      { status: 500 }
    );
  }
}


import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

const funcionarioSchema = z.object({
  cedula: z.string().trim().regex(
    /^\d{10}$/,
    "La cédula debe tener exactamente 10 dígitos."
  ),
  nombre: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres.").max(150),
  cargo: z.string().trim().min(2, "El cargo debe tener al menos 2 caracteres.").max(150),
  unidad_administrativa: z.string().trim().max(200).optional().default(""),
  telefono: z.string().trim().max(20).optional().default(""),
});

const estadoSchema = z.object({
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
      error: "No tienes permisos para administrar funcionarios.",
    };
  }

  return {
    autorizado: true,
    status: 200,
    error: "",
  };
}

// Actualizar los datos de un funcionario.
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

    const idSchema = z.string().uuid();
    if (!idSchema.safeParse(id).success) {
      return NextResponse.json(
        { error: "El identificador del funcionario no es válido." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const validacion = funcionarioSchema.safeParse(body);

    if (!validacion.success) {
      return NextResponse.json(
        {
          error:
            validacion.error.issues[0]?.message ??
            "Los datos del funcionario no son válidos.",
        },
        { status: 400 }
      );
    }

    const {
      cedula,
      nombre,
      cargo,
      unidad_administrativa,
      telefono,
    } = validacion.data;

    const { error } = await supabase.rpc("actualizar_funcionario", {
      p_id: id,
      p_cedula: cedula,
      p_nombre: nombre,
      p_cargo: cargo,
      p_unidad_administrativa: unidad_administrativa || null,
      p_telefono: telefono || null,
    });

    if (error) {
      console.error("Error actualizando funcionario:", error.message);

      if (
        error.code === "23505" ||
        error.message.toLowerCase().includes("duplicate")
      ) {
        return NextResponse.json(
          { error: "Ya existe otro funcionario registrado con esa cédula." },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { error: "No se pudo actualizar el funcionario." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      mensaje: "Funcionario actualizado correctamente.",
    });
  } catch (error) {
    console.error("Error en PUT funcionario:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al actualizar el funcionario." },
      { status: 500 }
    );
  }
}

// Activar o desactivar un funcionario.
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
        { error: "El identificador del funcionario no es válido." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const validacion = estadoSchema.safeParse(body);

    if (!validacion.success) {
      return NextResponse.json(
        { error: "El estado del funcionario no es válido." },
        { status: 400 }
      );
    }

    const { error } = await supabase.rpc("cambiar_estado_funcionario", {
      p_id: id,
      p_activo: validacion.data.activo,
    });

    if (error) {
      console.error("Error cambiando estado del funcionario:", error.message);

      return NextResponse.json(
        { error: "No se pudo cambiar el estado del funcionario." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      mensaje: validacion.data.activo
        ? "Funcionario activado correctamente."
        : "Funcionario desactivado correctamente.",
    });
  } catch (error) {
    console.error("Error en PATCH funcionario:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al cambiar el estado." },
      { status: 500 }
    );
  }
}

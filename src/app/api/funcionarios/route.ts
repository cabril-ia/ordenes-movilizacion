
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

// Consultar funcionarios.
// RLS permite la consulta a administradores y operadores.
export async function GET() {
  try {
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

    const { data: funcionarios, error } = await supabase
      .from("funcionarios")
      .select(
        "id, cedula, nombre, cargo, unidad_administrativa, telefono, activo, created_at, updated_at"
      )
      .order("nombre", { ascending: true });

    if (error) {
      console.error("Error consultando funcionarios:", error.message);

      return NextResponse.json(
        { error: "No se pudieron consultar los funcionarios." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { funcionarios: funcionarios ?? [] },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Error en GET funcionarios:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno." },
      { status: 500 }
    );
  }
}

// Registrar un funcionario.
// Solo administradores pueden hacerlo.
export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const autorizacion = await verificarAdministrador(supabase);

    if (!autorizacion.autorizado) {
      return NextResponse.json(
        { error: autorizacion.error },
        { status: autorizacion.status }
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

    const { error } = await supabase.rpc("crear_funcionario", {
      p_cedula: cedula,
      p_nombre: nombre,
      p_cargo: cargo,
      p_unidad_administrativa: unidad_administrativa || null,
      p_telefono: telefono || null,
    });

    if (error) {
      console.error("Error creando funcionario:", error.message);

      if (
        error.code === "23505" ||
        error.message.toLowerCase().includes("duplicate")
      ) {
        return NextResponse.json(
          { error: "Ya existe un funcionario registrado con esa cédula." },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { error: "No se pudo registrar el funcionario." },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { mensaje: "Funcionario registrado correctamente." },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error en POST funcionarios:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al registrar el funcionario." },
      { status: 500 }
    );
  }
}

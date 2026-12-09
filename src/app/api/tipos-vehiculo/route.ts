
import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const tipoVehiculoSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(100, "El nombre no puede superar los 100 caracteres."),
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

// CONSULTAR TIPOS DE VEHÍCULOS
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
        { error: "No tienes permisos para consultar tipos de vehículos." },
        { status: 403 }
      );
    }

    const { data: tipos, error } = await supabase
      .from("tipos_vehiculo")
      .select("id, nombre, activo, created_at")
      .order("nombre", { ascending: true });

    if (error) {
      console.error("Error consultando tipos de vehículos:", error.message);

      return NextResponse.json(
        { error: "No se pudieron consultar los tipos de vehículos." },
        { status: 500 }
      );
    }

    const tiposDisponibles =
      perfil.rol === "administrador"
        ? tipos ?? []
        : (tipos ?? []).filter((tipo) => tipo.activo);

    return NextResponse.json(
      {
        tipos: tiposDisponibles,
        rol: perfil.rol,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Error en GET tipos de vehículos:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno." },
      { status: 500 }
    );
  }
}

// CREAR TIPO DE VEHÍCULO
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
    const validacion = tipoVehiculoSchema.safeParse(body);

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
      .insert({ nombre })
      .select("id")
      .single();

    if (error) {
      console.error("Error creando tipo de vehículo:", error.message);

      if (error.code === "23505") {
        return NextResponse.json(
          { error: "Ya existe un tipo de vehículo con ese nombre." },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { error: "No se pudo registrar el tipo de vehículo." },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        mensaje: "Tipo de vehículo registrado correctamente.",
        id: data.id,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error en POST tipos de vehículos:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al registrar el tipo de vehículo." },
      { status: 500 }
    );
  }
}

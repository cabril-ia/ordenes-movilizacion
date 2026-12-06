import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type Params = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, { params }: Params) {
  try {
    const { id } = await params;

    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "No has iniciado sesión." },
        { status: 401 }
      );
    }

    const { data: perfil, error: perfilError } = await supabase
      .from("profiles")
      .select("rol, activo")
      .eq("id", user.id)
      .maybeSingle();

    if (perfilError || !perfil || !perfil.activo) {
      return NextResponse.json(
        { error: "Usuario inactivo o perfil no disponible." },
        { status: 403 }
      );
    }

    if (!["administrador", "operador"].includes(perfil.rol)) {
      return NextResponse.json(
        { error: "No tienes permisos para consultar este kilometraje." },
        { status: 403 }
      );
    }

    const url = new URL(request.url);
    const ordenId = url.searchParams.get("orden_id");

    const { data, error } = await supabase.rpc(
      "obtener_ultimo_kilometraje_vehiculo",
      {
        p_vehiculo_id: id,
        p_orden_id: ordenId || null,
      }
    );

    if (error) {
      console.error("Error al consultar último kilometraje:", error);

      return NextResponse.json(
        { error: "No se pudo consultar el último kilometraje." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        kilometraje: data !== null ? Number(data) : null,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Error inesperado al consultar kilometraje:", error);

    return NextResponse.json(
      { error: "Ocurrió un error inesperado." },
      { status: 500 }
    );
  }
}
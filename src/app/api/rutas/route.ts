
import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { SOLO_ADMIN, TODOS_LOS_ROLES, verificarPermiso } from "@/lib/permisos";

const rutaSchema = z.object({
  nombre: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres.").max(150),
  kilometros: z.number().positive("Los kilómetros deben ser mayores que cero.").max(100000),
});

// CONSULTAR RUTAS
export async function GET() {
  try {
    const supabase = await createClient();

    const permiso = await verificarPermiso(
      supabase,
      TODOS_LOS_ROLES,
      "No tienes permisos para consultar rutas."
    );

    if (!permiso.autorizado) {
      return permiso.respuesta;
    }

    const { perfil } = permiso;

    const { data: rutas, error } = await supabase
      .from("rutas")
      .select("id, nombre, kilometros, activo, created_at")
      .order("nombre", { ascending: true });

    if (error) {
      console.error("Error consultando rutas:", error.message);

      return NextResponse.json(
        { error: "No se pudieron consultar las rutas." },
        { status: 500 }
      );
    }

    const rutasDisponibles =
      perfil.rol === "administrador"
        ? rutas ?? []
        : (rutas ?? []).filter((ruta) => ruta.activo);

    return NextResponse.json(
  {
    rutas: rutasDisponibles,
    rol: perfil.rol,
  },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Error en GET rutas:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno." },
      { status: 500 }
    );
  }
}

// CREAR RUTA
export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const autorizacion = await verificarPermiso(
      supabase,
      SOLO_ADMIN,
      "No tienes permisos para administrar rutas."
    );

    if (!autorizacion.autorizado) {
      return NextResponse.json(
        { error: autorizacion.error },
        { status: autorizacion.status }
      );
    }

    const body = await request.json();
    const validacion = rutaSchema.safeParse(body);

    if (!validacion.success) {
      return NextResponse.json(
        {
          error:
            validacion.error.issues[0]?.message ??
            "Los datos de la ruta no son válidos.",
        },
        { status: 400 }
      );
    }

    const { nombre, kilometros } = validacion.data;

    const { data, error } = await supabase.rpc("crear_ruta", {
      p_nombre: nombre,
      p_kilometros: kilometros,
    });

    if (error) {
      console.error("Error creando ruta:", error.message);

      if (error.code === "23505") {
        return NextResponse.json(
          { error: "Ya existe una ruta con ese nombre." },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { error: "No se pudo registrar la ruta." },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        mensaje: "Ruta registrada correctamente.",
        id: data,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error en POST rutas:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al registrar la ruta." },
      { status: 500 }
    );
  }
}


import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { SOLO_ADMIN, verificarPermiso } from "@/lib/permisos";

const actualizarRutaSchema = z.object({
  nombre: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres.").max(150),
  kilometros: z.number().positive("Los kilómetros deben ser mayores que cero.").max(100000),
});

const estadoRutaSchema = z.object({
  activo: z.boolean(),
});

// ACTUALIZAR RUTA
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id } = await params;

    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json(
        { error: "El identificador de la ruta no es válido." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const validacion = actualizarRutaSchema.safeParse(body);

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

    const { data, error } = await supabase.rpc("actualizar_ruta", {
      p_id: id,
      p_nombre: nombre,
      p_kilometros: kilometros,
    });

    if (error) {
      console.error("Error actualizando ruta:", error.message);

      if (error.code === "23505") {
        return NextResponse.json(
          { error: "Ya existe otra ruta con ese nombre." },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { error: "No se pudo actualizar la ruta." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      mensaje: "Ruta actualizada correctamente.",
      id: data,
    });
  } catch (error) {
    console.error("Error en PUT rutas:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al actualizar la ruta." },
      { status: 500 }
    );
  }
}

// ACTIVAR / DESACTIVAR RUTA
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id } = await params;

    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json(
        { error: "El identificador de la ruta no es válido." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const validacion = estadoRutaSchema.safeParse(body);

    if (!validacion.success) {
      return NextResponse.json(
        { error: "El estado de la ruta no es válido." },
        { status: 400 }
      );
    }

    const { activo } = validacion.data;

    const { data, error } = await supabase.rpc("cambiar_estado_ruta", {
      p_id: id,
      p_activo: activo,
    });

    if (error) {
      console.error("Error cambiando estado de ruta:", error.message);

      return NextResponse.json(
        { error: "No se pudo cambiar el estado de la ruta." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      mensaje: activo
        ? "Ruta activada correctamente."
        : "Ruta desactivada correctamente.",
      id: data,
    });
  } catch (error) {
    console.error("Error en PATCH rutas:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al cambiar el estado de la ruta." },
      { status: 500 }
    );
  }
}

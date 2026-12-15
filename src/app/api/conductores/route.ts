
import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { SOLO_ADMIN, TODOS_LOS_ROLES, verificarPermiso } from "@/lib/permisos";

const conductorSchema = z.object({
  cedula: z.string().trim().regex(
    /^\d{10}$/,
    "La cédula debe tener exactamente 10 dígitos."
  ),
  nombre: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres.").max(150),
  puesto: z.string().trim().min(2, "El puesto debe tener al menos 2 caracteres.").max(150),
  tipo_licencia: z.string().trim().min(1, "Selecciona el tipo de licencia.").max(20),
  vigencia_licencia: z.string().date("La vigencia de la licencia debe ser una fecha válida."),
});

// Consultar conductores.
// RLS determina cuáles puede consultar cada usuario.
export async function GET() {
  try {
    const supabase = await createClient();

    const permiso = await verificarPermiso(supabase, TODOS_LOS_ROLES);

    if (!permiso.autorizado) {
      return permiso.respuesta;
    }

    const { data: conductores, error } = await supabase
      .from("conductores")
      .select("id, cedula, nombre, puesto, tipo_licencia, vigencia_licencia, activo, created_at, updated_at")
      .order("nombre", { ascending: true });

    if (error) {
      console.error("Error consultando conductores:", error.message);

      return NextResponse.json(
        { error: "No se pudieron consultar los conductores." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { conductores: conductores ?? [] },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Error en GET conductores:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno." },
      { status: 500 }
    );
  }
}

// Registrar un conductor.
// Solo administradores pueden hacerlo.
export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const autorizacion = await verificarPermiso(
      supabase,
      SOLO_ADMIN,
      "No tienes permisos para administrar conductores."
    );

    if (!autorizacion.autorizado) {
      return NextResponse.json(
        { error: autorizacion.error },
        { status: autorizacion.status }
      );
    }

    const body = await request.json();
    const validacion = conductorSchema.safeParse(body);

    if (!validacion.success) {
      return NextResponse.json(
        {
          error:
            validacion.error.issues[0]?.message ??
            "Los datos del conductor no son válidos.",
        },
        { status: 400 }
      );
    }

    const {
      cedula,
      nombre,
      puesto,
      tipo_licencia,
      vigencia_licencia,
    } = validacion.data;

    const { error } = await supabase.rpc("crear_conductor", {
      p_cedula: cedula,
      p_nombre: nombre,
      p_puesto: puesto,
      p_tipo_licencia: tipo_licencia,
      p_vigencia_licencia: vigencia_licencia,
    });

    if (error) {
      console.error("Error creando conductor:", error.message);

      if (error.message.toLowerCase().includes("duplicate")) {
        return NextResponse.json(
          { error: "Ya existe un conductor registrado con esa cédula." },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { error: "No se pudo registrar el conductor." },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { mensaje: "Conductor registrado correctamente." },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error en POST conductores:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al registrar el conductor." },
      { status: 500 }
    );
  }
}

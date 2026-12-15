
import { NextResponse } from "next/server";
import { z } from "zod";
import { SOLO_ADMIN, exigirPermiso } from "@/lib/permisos";

const editarSchema = z
  .object({
    cedula: z.string().trim().regex(/^\d{10}$/, "La cédula debe tener 10 dígitos."),
    nombre: z.string().trim().min(2).max(150),
    puesto: z.string().trim().min(2).max(150),
    tipo_licencia: z.string().trim().min(1, "Selecciona el tipo de licencia.").max(20),
    vigencia_licencia: z.string().date("La vigencia de la licencia debe ser una fecha válida."),
  })
  .strict();

const estadoSchema = z
  .object({
    activo: z.boolean(),
  })
  .strict();

type Contexto = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: Contexto) {
  try {
    const resultado = await exigirPermiso(
      SOLO_ADMIN,
      "No tienes permisos para realizar esta acción."
    );

    if (!resultado.autorizado) {
      return resultado.respuesta;
    }

    const { id } = await context.params;

    const uuidSchema = z.string().uuid();

    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json(
        { error: "El identificador del conductor no es válido." },
        { status: 400 }
      );
    }

    const body = await request.json();

    const validacionEstado = estadoSchema.safeParse(body);

    if (validacionEstado.success) {
      const { error } = await resultado.supabase.rpc(
        "cambiar_estado_conductor",
        {
          p_id: id,
          p_activo: validacionEstado.data.activo,
        }
      );

      if (error) {
        return NextResponse.json(
          { error: error.message },
          { status: 400 }
        );
      }

      return NextResponse.json({
        mensaje: validacionEstado.data.activo
          ? "Conductor activado correctamente."
          : "Conductor desactivado correctamente.",
      });
    }

    const validacionEdicion = editarSchema.safeParse(body);

    if (!validacionEdicion.success) {
      return NextResponse.json(
        {
          error: "Los datos del conductor no son válidos.",
          detalles: validacionEdicion.error.flatten(),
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
    } = validacionEdicion.data;

    const { error } = await resultado.supabase.rpc(
      "actualizar_conductor",
      {
        p_id: id,
        p_cedula: cedula,
        p_nombre: nombre,
        p_puesto: puesto,
        p_tipo_licencia: tipo_licencia,
        p_vigencia_licencia: vigencia_licencia,
      }
    );

    if (error) {
      const duplicado = error.message.toLowerCase().includes("duplicate");

      return NextResponse.json(
        {
          error: duplicado
            ? "Ya existe un conductor registrado con esa cédula."
            : error.message,
        },
        { status: duplicado ? 409 : 400 }
      );
    }

    return NextResponse.json({
      mensaje: "Conductor actualizado correctamente.",
    });
  } catch {
    return NextResponse.json(
      { error: "Ocurrió un error interno al procesar la solicitud." },
      { status: 500 }
    );
  }
}

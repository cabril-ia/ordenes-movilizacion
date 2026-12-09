
import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

// =====================================================
// VALIDACIÓN
// =====================================================

const accionSchema = z
  .object({
    accion: z.enum([
      "aprobar",
      "rechazar",
      "anular",
      "reenviar",
    ]),
    motivo: z.string().optional(),
    comentario: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.accion === "rechazar" ||
      data.accion === "anular"
    ) {
      const motivo = data.motivo?.trim() ?? "";

      if (motivo.length < 3 || motivo.length > 1000) {
        ctx.addIssue({
          code: "custom",
          path: ["motivo"],
          message: "El motivo debe tener entre 3 y 1000 caracteres.",
        });
      }
    }

    if (
      data.accion === "aprobar" ||
      data.accion === "reenviar"
    ) {
      if ((data.comentario?.trim().length ?? 0) > 1000) {
        ctx.addIssue({
          code: "custom",
          path: ["comentario"],
          message: "El comentario no puede superar 1000 caracteres.",
        });
      }
    }
  });

// =====================================================
// EJECUTAR ACCIÓN SOBRE UNA ORDEN
// =====================================================

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();

    // Verificar sesión
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "No autorizado. Inicia sesión nuevamente." },
        { status: 401 }
      );
    }

    // Verificar perfil y rol
    const { data: perfil, error: perfilError } = await supabase
      .from("profiles")
      .select("rol, activo")
      .eq("id", user.id)
      .single();

    if (
      perfilError ||
      !perfil ||
      !perfil.activo ||
      perfil.rol !== "administrador"
    ) {
      return NextResponse.json(
        { error: "Solo un administrador puede gestionar las órdenes de combustible." },
        { status: 403 }
      );
    }

    // Validar ID
    const { id } = await params;
    const validacionId = z.string().uuid().safeParse(id);

    if (!validacionId.success) {
      return NextResponse.json(
        { error: "El identificador de la orden no es válido." },
        { status: 400 }
      );
    }

    // Validar cuerpo
    const cuerpo = await request.json();
    const validacion = accionSchema.safeParse(cuerpo);

    if (!validacion.success) {
      return NextResponse.json(
        {
          error: "Los datos enviados no son válidos.",
          detalles: validacion.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { accion, motivo, comentario } = validacion.data;

    // Ejecutar función correspondiente
    let resultado;

    switch (accion) {
      case "aprobar":
        resultado = await supabase.rpc(
          "aprobar_orden_combustible",
          {
            p_id: id,
            p_comentario: comentario?.trim() || null,
          }
        );
        break;

      case "rechazar":
        resultado = await supabase.rpc(
          "rechazar_orden_combustible",
          {
            p_id: id,
            p_motivo: motivo!.trim(),
          }
        );
        break;

      case "anular":
        resultado = await supabase.rpc(
          "anular_orden_combustible",
          {
            p_id: id,
            p_motivo: motivo!.trim(),
          }
        );
        break;

      case "reenviar":
        resultado = await supabase.rpc(
          "enviar_orden_combustible",
          {
            p_id: id,
            p_comentario: comentario?.trim() || null,
          }
        );
        break;
    }

    if (resultado.error) {
      console.error(
        `Error al ejecutar acción ${accion} en orden de combustible:`,
        resultado.error
      );

      return NextResponse.json(
        {
          error:
            resultado.error.message ||
            "No se pudo ejecutar la acción sobre la orden.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        message: "La acción se ejecutó correctamente.",
        accion,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error(
      "Error inesperado al gestionar orden de combustible:",
      error
    );

    return NextResponse.json(
      { error: "Ocurrió un error inesperado al gestionar la orden." },
      { status: 500 }
    );
  }
}

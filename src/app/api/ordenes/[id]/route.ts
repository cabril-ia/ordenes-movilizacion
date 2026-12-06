import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// =====================================================
// ESQUEMAS DE VALIDACIÓN
// =====================================================

const horaSchema = z.string().regex(
  /^([01]\d|2[0-3]):[0-5]\d$/,
  "La hora no es válida."
);

const editarOrdenSchema = z.object({
  accion: z.literal("editar"),
  fecha: z.string().date("La fecha no es válida."),
  tarjeta: z.string().regex(
    /^[A-Z]{2}-\d{2}-\d{2}$/,
    "El formato de la tarjeta no es válido."
  ),
  conductor_id: z.string().uuid("Selecciona un conductor válido."),
  funcionario_id: z.string().uuid("Selecciona un funcionario solicitante válido."),
  vehiculo_id: z.string().uuid("Selecciona un vehículo válido."),
  hora_salida: horaSchema,
  hora_llegada: horaSchema.nullable().optional(),
  kilometraje_salida: z.coerce.number().finite().min(0),
  ruta_id: z.string().uuid("Selecciona una ruta válida."),
  observaciones: z.string().max(2000).nullable().optional(),
  unidad_administrativa: z.string().trim().min(1).max(200),
}).strict();

const enviarOrdenSchema = z.object({
  accion: z.literal("enviar"),
  comentario: z.string().max(1000).nullable().optional(),
}).strict();

const aprobarOrdenSchema = z.object({
  accion: z.literal("aprobar"),
  comentario: z.string().max(1000).nullable().optional(),
}).strict();

const rechazarOrdenSchema = z.object({
  accion: z.literal("rechazar"),
  motivo: z.string().trim().min(3).max(1000),
}).strict();

const anularOrdenSchema = z.object({
  accion: z.literal("anular"),
  motivo: z.string().trim().min(3).max(1000),
}).strict();

// =====================================================
// VERIFICAR USUARIO ACTIVO
// =====================================================

async function verificarUsuario() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      autorizado: false as const,
      supabase,
      respuesta: NextResponse.json(
        { error: "No has iniciado sesión." },
        { status: 401 }
      ),
    };
  }

  const { data: perfil, error: perfilError } = await supabase
    .from("profiles")
    .select("id, rol, activo")
    .eq("id", user.id)
    .maybeSingle();

  if (perfilError || !perfil || !perfil.activo) {
    return {
      autorizado: false as const,
      supabase,
      respuesta: NextResponse.json(
        { error: "Usuario inactivo o perfil no disponible." },
        { status: 403 }
      ),
    };
  }

  return {
    autorizado: true as const,
    supabase,
    respuesta: null,
  };
}

// =====================================================
// GET: CONSULTAR DETALLE DE UNA ORDEN E HISTORIAL
// =====================================================

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { autorizado, supabase, respuesta } =
    await verificarUsuario();

  if (!autorizado) {
    return respuesta;
  }

  try {
    const { id } = await params;

    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json(
        { error: "El identificador de la orden no es válido." },
        { status: 400 }
      );
    }

    // Consultar la orden respetando RLS.
    const { data: orden, error: ordenError } = await supabase
      .from("ordenes_movilizacion")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (ordenError) {
      console.error("Error al consultar orden:", ordenError);

      return NextResponse.json(
        { error: "No se pudo consultar la orden." },
        { status: 500 }
      );
    }

    if (!orden) {
      return NextResponse.json(
        { error: "La orden no existe o no tienes permiso para consultarla." },
        { status: 404 }
      );
    }

    // Consultar historial de aprobaciones.
    const { data: historial, error: historialError } =
      await supabase
        .from("aprobaciones")
        .select("id, usuario_id, decision, comentario, created_at")
        .eq("orden_id", id)
        .order("created_at", { ascending: true });

    if (historialError) {
      console.error("Error al consultar historial:", historialError);

      return NextResponse.json(
        { error: "No se pudo consultar el historial de la orden." },
        { status: 500 }
      );
    }

    // Obtener los nombres de los usuarios que realizaron acciones.
    const usuarioIds = [
      ...new Set((historial ?? []).map((registro) => registro.usuario_id)),
    ];

    const supabaseAdmin = createAdminClient();

    const { data: perfiles, error: perfilesError } =
      usuarioIds.length > 0
        ? await supabaseAdmin
            .from("profiles")
            .select("id, nombre")
            .in("id", usuarioIds)
        : { data: [], error: null };

    if (perfilesError) {
      console.error("Error al consultar nombres del historial:", perfilesError);

      return NextResponse.json(
        { error: "No se pudieron consultar los responsables del historial." },
        { status: 500 }
      );
    }

    const nombresPorUsuario = new Map(
      (perfiles ?? []).map((perfil) => [perfil.id, perfil.nombre])
    );

    const historialConNombres = (historial ?? []).map((registro) => ({
      ...registro,
      nombre_usuario: nombresPorUsuario.get(registro.usuario_id) ?? "Usuario",
    }));

    return NextResponse.json({
      data: {
        orden,
        historial: historialConNombres,
      },
    });

  } catch (error) {
    console.error("Error inesperado al consultar orden:", error);

    return NextResponse.json(
      { error: "Ocurrió un error inesperado." },
      { status: 500 }
    );
  }
}

// =====================================================
// PATCH: EDITAR Y GESTIONAR ÓRDENES
// =====================================================

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { autorizado, supabase, respuesta } =
    await verificarUsuario();

  if (!autorizado) {
    return respuesta;
  }

  try {
    const { id } = await params;

    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json(
        { error: "El identificador de la orden no es válido." },
        { status: 400 }
      );
    }

    const body: unknown = await request.json();

    if (
      typeof body !== "object" ||
      body === null ||
      !("accion" in body) ||
      typeof body.accion !== "string"
    ) {
      return NextResponse.json(
        { error: "Debes especificar una acción válida." },
        { status: 400 }
      );
    }

    // -------------------------------------------------
    // EDITAR ORDEN
    // -------------------------------------------------

    if (body.accion === "editar") {
      const validacion = editarOrdenSchema.safeParse(body);

      if (!validacion.success) {
        return NextResponse.json(
          {
            error: "Los datos de la orden no son válidos.",
            detalles: validacion.error.flatten().fieldErrors,
          },
          { status: 400 }
        );
      }

      const datos = validacion.data;

      const { error } = await supabase.rpc("actualizar_orden", {
        p_id: id,
        p_fecha: datos.fecha,
        p_tarjeta: datos.tarjeta,
        p_conductor_id: datos.conductor_id,
        p_funcionario_id: datos.funcionario_id,
        p_vehiculo_id: datos.vehiculo_id,
        p_hora_salida: datos.hora_salida,
        p_hora_llegada: datos.hora_llegada ?? null,
        p_kilometraje_salida: datos.kilometraje_salida,
        p_ruta_id: datos.ruta_id,
        p_observaciones: datos.observaciones ?? null,
        p_unidad_administrativa: datos.unidad_administrativa,
      });

      if (error) {
        console.error("Error al editar orden:", error);

        return NextResponse.json(
          { error: "No se pudo actualizar la orden. Verifica los datos e inténtalo nuevamente." },
          { status: 400 }
        );
      }

      return NextResponse.json({
        mensaje: "Orden actualizada correctamente.",
      });
    }

    // -------------------------------------------------
    // ENVIAR ORDEN
    // -------------------------------------------------

    if (body.accion === "enviar") {
      const validacion = enviarOrdenSchema.safeParse(body);

      if (!validacion.success) {
        return NextResponse.json(
          { error: "Los datos para enviar la orden no son válidos." },
          { status: 400 }
        );
      }

      const { error } = await supabase.rpc("enviar_orden", {
        p_id: id,
        p_comentario: validacion.data.comentario ?? null,
      });

      if (error) {
        console.error("Error al enviar orden:", error);

        return NextResponse.json(
          { error: "No se pudo enviar la orden para aprobación. Inténtalo nuevamente." },
          { status: 400 }
        );
      }

      return NextResponse.json({
        mensaje: "Orden enviada para aprobación correctamente.",
      });
    }

    // -------------------------------------------------
    // APROBAR ORDEN
    // -------------------------------------------------

    if (body.accion === "aprobar") {
      const validacion = aprobarOrdenSchema.safeParse(body);

      if (!validacion.success) {
        return NextResponse.json(
          { error: "Los datos para aprobar la orden no son válidos." },
          { status: 400 }
        );
      }

      const { error } = await supabase.rpc("aprobar_orden", {
        p_id: id,
        p_comentario: validacion.data.comentario ?? null,
      });

      if (error) {
        console.error("Error al aprobar orden:", error);

        return NextResponse.json(
          { error: "No se pudo aprobar la orden. Inténtalo nuevamente." },
          { status: 400 }
        );
      }

      return NextResponse.json({
        mensaje: "Orden aprobada correctamente.",
      });
    }

    // -------------------------------------------------
    // RECHAZAR ORDEN
    // -------------------------------------------------

    if (body.accion === "rechazar") {
      const validacion = rechazarOrdenSchema.safeParse(body);

      if (!validacion.success) {
        return NextResponse.json(
          {
            error: "Debes proporcionar un motivo de rechazo válido.",
            detalles: validacion.error.flatten().fieldErrors,
          },
          { status: 400 }
        );
      }

      const { error } = await supabase.rpc("rechazar_orden", {
        p_id: id,
        p_motivo: validacion.data.motivo,
      });

      if (error) {
        console.error("Error al rechazar orden:", error);

        return NextResponse.json(
          { error: "No se pudo rechazar la orden. Inténtalo nuevamente." },
          { status: 400 }
        );
      }

      return NextResponse.json({
        mensaje: "Orden rechazada correctamente.",
      });
    }

    // -------------------------------------------------
    // ANULAR ORDEN
    // -------------------------------------------------

    if (body.accion === "anular") {
      const validacion = anularOrdenSchema.safeParse(body);

      if (!validacion.success) {
        return NextResponse.json(
          {
            error: "Debes proporcionar un motivo de anulación válido.",
            detalles: validacion.error.flatten().fieldErrors,
          },
          { status: 400 }
        );
      }

      const { error } = await supabase.rpc("anular_orden", {
        p_id: id,
        p_motivo: validacion.data.motivo,
      });

      if (error) {
        console.error("Error al anular orden:", error);

        return NextResponse.json(
          { error: "No se pudo anular la orden. Inténtalo nuevamente." },
          { status: 400 }
        );
      }

      return NextResponse.json({
        mensaje: "Orden anulada correctamente.",
      });
    }

    return NextResponse.json(
      { error: "La acción solicitada no está permitida." },
      { status: 400 }
    );

  } catch (error) {
    console.error("Error inesperado al gestionar orden:", error);

    return NextResponse.json(
      { error: "Ocurrió un error inesperado." },
      { status: 500 }
    );
  }
}
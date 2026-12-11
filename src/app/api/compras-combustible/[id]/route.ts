import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const compraSchema = z.object({
  numero_compra: z
    .string()
    .trim()
    .min(1, "Ingresa el número de compra.")
    .max(50, "El número de compra no puede superar 50 caracteres."),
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
      error: "No tienes permisos para administrar compras de combustible.",
    };
  }

  return {
    autorizado: true,
    status: 200,
    error: "",
  };
}

// =====================================================
// EDITAR COMPRA DE COMBUSTIBLE
// =====================================================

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

    const validacion = compraSchema.safeParse(await request.json());

    if (!validacion.success) {
      return NextResponse.json(
        {
          error:
            validacion.error.issues[0]?.message ??
            "Los datos de la compra no son válidos.",
        },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("compras_combustible")
      .update({
        numero_compra: validacion.data.numero_compra,
      })
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("Error actualizando compra:", error.message);

      if (error.code === "23505") {
        return NextResponse.json(
          { error: "Ya existe otra compra con ese número." },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { error: "No se pudo actualizar la compra." },
        { status: 400 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "No se encontró la compra solicitada." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      mensaje: "Compra actualizada correctamente.",
    });
  } catch (error) {
    console.error("Error en PUT compras de combustible:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al actualizar la compra." },
      { status: 500 }
    );
  }
}

// =====================================================
// DAR DE BAJA COMPRA DE COMBUSTIBLE
// =====================================================

export async function DELETE(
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

    // Verificar que la compra exista y esté activa.
    const { data: compra, error: errorCompra } = await supabase
      .from("compras_combustible")
      .select("id, activo")
      .eq("id", id)
      .maybeSingle();

    if (errorCompra) {
      console.error("Error consultando compra:", errorCompra.message);

      return NextResponse.json(
        { error: "No se pudo consultar la compra." },
        { status: 400 }
      );
    }

    if (!compra || !compra.activo) {
      return NextResponse.json(
        { error: "La compra no existe o ya está dada de baja." },
        { status: 404 }
      );
    }

    // Verificar si tiene tickets registrados.
    const { data: tickets, error: errorTickets } = await supabase
      .from("tickets_combustible")
      .select("id")
      .eq("compra_combustible_id", id)
      .limit(1);

    if (errorTickets) {
      console.error("Error consultando tickets:", errorTickets.message);

      return NextResponse.json(
        { error: "No se pudieron verificar los tickets de la compra." },
        { status: 400 }
      );
    }

    if (tickets && tickets.length > 0) {
      return NextResponse.json(
        {
          error:
            "No se puede dar de baja esta compra porque tiene tickets registrados.",
        },
        { status: 409 }
      );
    }

    // Baja lógica: conservar el registro en la base de datos.
    const { data, error } = await supabase
      .from("compras_combustible")
      .update({
        activo: false,
        eliminado_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("activo", true)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("Error dando de baja compra:", error.message);

      return NextResponse.json(
        { error: "No se pudo dar de baja la compra." },
        { status: 400 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "La compra ya fue dada de baja o no existe." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      mensaje: "Compra dada de baja correctamente.",
    });
  } catch (error) {
    console.error("Error en DELETE compras de combustible:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al dar de baja la compra." },
      { status: 500 }
    );
  }
}

// =====================================================
// REACTIVAR COMPRA DE COMBUSTIBLE
// =====================================================

export async function POST(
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

    // Verificar que la compra exista y esté inactiva.
    const { data: compra, error: errorCompra } = await supabase
      .from("compras_combustible")
      .select("id, activo")
      .eq("id", id)
      .maybeSingle();

    if (errorCompra) {
      console.error("Error consultando compra:", errorCompra.message);

      return NextResponse.json(
        { error: "No se pudo consultar la compra." },
        { status: 400 }
      );
    }

    if (!compra) {
      return NextResponse.json(
        { error: "No se encontró la compra solicitada." },
        { status: 404 }
      );
    }

    if (compra.activo) {
      return NextResponse.json(
        { error: "La compra ya se encuentra activa." },
        { status: 409 }
      );
    }

    // Reactivar compra y limpiar fecha de baja.
    const { data, error } = await supabase
      .from("compras_combustible")
      .update({
        activo: true,
        eliminado_at: null,
      })
      .eq("id", id)
      .eq("activo", false)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("Error reactivando compra:", error.message);

      return NextResponse.json(
        { error: "No se pudo reactivar la compra." },
        { status: 400 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "La compra ya fue modificada o no existe." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      mensaje: "Compra reactivada correctamente.",
    });
  } catch (error) {
    console.error("Error en POST reactivar compra:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al reactivar la compra." },
      { status: 500 }
    );
  }
}
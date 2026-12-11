import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const ticketSchema = z.object({
  compra_combustible_id: z.string().uuid("Selecciona una compra válida."),
  numero_ticket: z
    .string()
    .trim()
    .min(1, "El número de ticket es obligatorio.")
    .max(30, "El número de ticket no puede superar 30 caracteres.")
    .regex(
      /^[A-Z0-9-]+$/i,
      "El número de ticket solo puede contener letras, números y guiones."
    )
    .transform((valor) => valor.toUpperCase()),
  cantidad_galones: z.coerce
    .number()
    .positive("La cantidad de galones debe ser mayor que cero.")
    .max(99999999.99, "La cantidad de galones es demasiado grande."),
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
      error: "No tienes permisos para administrar tickets de combustible.",
    };
  }

  return {
    autorizado: true,
    status: 200,
    error: "",
  };
}

// =====================================================
// VERIFICAR SI EL TICKET ESTÁ ASOCIADO A UNA ORDEN
// =====================================================

async function verificarTicketEnOrden(
  supabase: Awaited<ReturnType<typeof createClient>>,
  ticketId: string
) {
  const { data, error } = await supabase
    .from("ordenes_combustible")
    .select("id")
    .eq("ticket_combustible_id", ticketId)
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("Error verificando uso del ticket:", error.message);

    return {
      ocupado: false,
      error: true,
    };
  }

  return {
    ocupado: !!data,
    error: false,
  };
}

async function verificarTicketReservadoOUtilizado(
  supabase: Awaited<ReturnType<typeof createClient>>,
  ticketId: string
) {
  const { data, error } = await supabase
    .from("ordenes_combustible")
    .select("id, estado")
    .eq("ticket_combustible_id", ticketId)
    .in("estado", ["pendiente", "aprobada"])
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("Error verificando disponibilidad del ticket:", error.message);

    return {
      ocupado: false,
      error: true,
    };
  }

  return {
    ocupado: !!data,
    error: false,
  };
}

// =====================================================
// EDITAR TICKET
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

    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json(
        { error: "El identificador del ticket no es válido." },
        { status: 400 }
      );
    }

    const validacion = ticketSchema.safeParse(await request.json());

    if (!validacion.success) {
      return NextResponse.json(
        {
          error:
            validacion.error.issues[0]?.message ??
            "Los datos del ticket no son válidos.",
        },
        { status: 400 }
      );
    }

    const uso = await verificarTicketEnOrden(supabase, id);

    if (uso.error) {
      return NextResponse.json(
        { error: "No se pudo verificar el estado del ticket." },
        { status: 500 }
      );
    }

    if (uso.ocupado) {
      return NextResponse.json(
        {
          error:
            "No se puede editar este ticket porque está asociado a una orden de combustible.",
        },
        { status: 409 }
      );
    }

    const { data, error } = await supabase
      .from("tickets_combustible")
      .update(validacion.data)
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("Error actualizando ticket:", error.message);

      if (error.code === "23505") {
        return NextResponse.json(
          { error: "Ya existe ese número de ticket en esta compra." },
          { status: 409 }
        );
      }

      if (error.code === "23503") {
        return NextResponse.json(
          { error: "La compra seleccionada no existe." },
          { status: 400 }
        );
      }

      return NextResponse.json(
        { error: "No se pudo actualizar el ticket." },
        { status: 400 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "No se encontró el ticket solicitado." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      mensaje: "Ticket actualizado correctamente.",
    });
  } catch (error) {
    console.error("Error en PUT tickets de combustible:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al actualizar el ticket." },
      { status: 500 }
    );
  }
}

// =====================================================
// ELIMINAR TICKET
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

    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json(
        { error: "El identificador del ticket no es válido." },
        { status: 400 }
      );
    }

    // Verificar que el ticket exista y esté activo.
    const { data: ticket, error: errorTicket } = await supabase
      .from("tickets_combustible")
      .select("id, activo")
      .eq("id", id)
      .maybeSingle();

    if (errorTicket) {
      console.error("Error consultando ticket:", errorTicket.message);

      return NextResponse.json(
        { error: "No se pudo consultar el ticket." },
        { status: 500 }
      );
    }

    if (!ticket || !ticket.activo) {
      return NextResponse.json(
        { error: "El ticket no existe o ya está dado de baja." },
        { status: 404 }
      );
    }

    // Verificar que no esté reservado ni utilizado.
    const uso = await verificarTicketReservadoOUtilizado(supabase, id);

    if (uso.error) {
      return NextResponse.json(
        { error: "No se pudo verificar la disponibilidad del ticket." },
        { status: 500 }
      );
    }

    if (uso.ocupado) {
      return NextResponse.json(
        {
          error:
            "No se puede dar de baja este ticket porque está reservado o utilizado en una orden de combustible.",
        },
        { status: 409 }
      );
    }

    // Baja lógica: conservar el registro y su historial.
    const { data, error } = await supabase
      .from("tickets_combustible")
      .update({
        activo: false,
        eliminado_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("activo", true)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("Error dando de baja ticket:", error.message);

      return NextResponse.json(
        { error: "No se pudo dar de baja el ticket." },
        { status: 400 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "El ticket ya fue dado de baja o no existe." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      mensaje: "Ticket dado de baja correctamente.",
    });
  } catch (error) {
    console.error("Error en DELETE tickets de combustible:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al dar de baja el ticket." },
      { status: 500 }
    );
  }
}

// =====================================================
// REACTIVAR TICKET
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

    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json(
        { error: "El identificador del ticket no es válido." },
        { status: 400 }
      );
    }

    // Consultar ticket y compra asociada.
    const { data: ticket, error: errorTicket } = await supabase
      .from("tickets_combustible")
      .select("id, activo, compra_combustible_id")
      .eq("id", id)
      .maybeSingle();

    if (errorTicket) {
      console.error("Error consultando ticket:", errorTicket.message);

      return NextResponse.json(
        { error: "No se pudo consultar el ticket." },
        { status: 500 }
      );
    }

    if (!ticket) {
      return NextResponse.json(
        { error: "No se encontró el ticket solicitado." },
        { status: 404 }
      );
    }

    if (ticket.activo) {
      return NextResponse.json(
        { error: "El ticket ya se encuentra activo." },
        { status: 409 }
      );
    }

    // Verificar que la compra asociada esté activa.
    const { data: compra, error: errorCompra } = await supabase
      .from("compras_combustible")
      .select("id, activo")
      .eq("id", ticket.compra_combustible_id)
      .maybeSingle();

    if (errorCompra) {
      console.error("Error consultando compra del ticket:", errorCompra.message);

      return NextResponse.json(
        { error: "No se pudo verificar la compra asociada." },
        { status: 500 }
      );
    }

    if (!compra || !compra.activo) {
      return NextResponse.json(
        {
          error:
            "No se puede reactivar el ticket porque su compra está inactiva. Primero reactiva la compra.",
        },
        { status: 409 }
      );
    }

    // Verificar que no esté reservado ni utilizado.
    const uso = await verificarTicketReservadoOUtilizado(supabase, id);

    if (uso.error) {
      return NextResponse.json(
        { error: "No se pudo verificar la disponibilidad del ticket." },
        { status: 500 }
      );
    }

    if (uso.ocupado) {
      return NextResponse.json(
        {
          error:
            "No se puede reactivar este ticket porque está reservado o utilizado en una orden de combustible.",
        },
        { status: 409 }
      );
    }

    // Reactivar ticket y limpiar fecha de baja.
    const { data, error } = await supabase
      .from("tickets_combustible")
      .update({
        activo: true,
        eliminado_at: null,
      })
      .eq("id", id)
      .eq("activo", false)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("Error reactivando ticket:", error.message);

      if (error.code === "23505") {
        return NextResponse.json(
          {
            error:
              "No se pudo reactivar el ticket por un conflicto de numeración.",
          },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { error: "No se pudo reactivar el ticket." },
        { status: 400 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "El ticket ya fue modificado o no existe." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      mensaje: "Ticket reactivado correctamente.",
    });
  } catch (error) {
    console.error("Error en POST reactivar ticket:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al reactivar el ticket." },
      { status: 500 }
    );
  }
}
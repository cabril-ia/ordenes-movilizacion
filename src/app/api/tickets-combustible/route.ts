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

async function verificarUsuario(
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
      rol: "",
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
    !["administrador", "operador"].includes(perfil.rol)
  ) {
    return {
      autorizado: false,
      status: 403,
      error: "No tienes permisos para consultar tickets de combustible.",
      rol: "",
    };
  }

  return {
    autorizado: true,
    status: 200,
    error: "",
    rol: perfil.rol,
  };
}

async function verificarAdministrador(
  supabase: Awaited<ReturnType<typeof createClient>>
) {
  const usuario = await verificarUsuario(supabase);

  if (!usuario.autorizado) {
    return usuario;
  }

  if (usuario.rol !== "administrador") {
    return {
      ...usuario,
      autorizado: false,
      status: 403,
      error: "Solo los administradores pueden administrar tickets.",
    };
  }

  return usuario;
}

// =====================================================
// CONSULTAR TICKETS Y SU DISPONIBILIDAD
// =====================================================

export async function GET(request: Request) {
  try {
    const supabase = await createClient();

    const autorizacion = await verificarUsuario(supabase);

    if (!autorizacion.autorizado) {
      return NextResponse.json(
        { error: autorizacion.error },
        { status: autorizacion.status }
      );
    }

    const { searchParams } = new URL(request.url);
    const compraId = searchParams.get("compra_id");
    const estado = searchParams.get("estado") ?? "activas";

    if (!compraId || !z.string().uuid().safeParse(compraId).success) {
      return NextResponse.json(
        { error: "Debes seleccionar una compra válida." },
        { status: 400 }
      );
    }

    if (!["activas", "inactivas", "todas"].includes(estado)) {
      return NextResponse.json(
        { error: "El filtro de estado no es válido." },
        { status: 400 }
      );
    }

    const { data: compra, error: errorCompra } = await supabase
      .from("compras_combustible")
      .select("id, activo")
      .eq("id", compraId)
      .maybeSingle();

    if (errorCompra) {
      return NextResponse.json(
        { error: "No se pudo verificar la compra." },
        { status: 500 }
      );
    }

    if (!compra || !compra.activo) {
      return NextResponse.json(
        { error: "La compra no existe o está dada de baja." },
        { status: 404 }
      );
    }

    // Consultamos todos los tickets para calcular correctamente el resumen.
    const { data: todosLosTickets, error } = await supabase
      .from("tickets_combustible")
      .select(
        "id, compra_combustible_id, numero_ticket, cantidad_galones, created_at, activo, eliminado_at"
      )
      .eq("compra_combustible_id", compraId);

    if (error) {
      console.error("Error consultando tickets:", error.message);

      return NextResponse.json(
        { error: "No se pudieron consultar los tickets." },
        { status: 500 }
      );
    }

    const ticketsBase = todosLosTickets ?? [];
    ticketsBase.sort((a, b) =>
      a.numero_ticket.localeCompare(b.numero_ticket, "es", {
        numeric: true,
        sensitivity: "base",
      })
    );
    const ticketIds = ticketsBase.map((ticket) => ticket.id);

    let ordenes: {
      id: string;
      ticket_combustible_id: string;
      estado: string;
    }[] = [];

    if (ticketIds.length > 0) {
      const { data, error: ordenesError } = await supabase
        .from("ordenes_combustible")
        .select("id, ticket_combustible_id, estado")
        .in("ticket_combustible_id", ticketIds);

      if (ordenesError) {
        console.error(
          "Error consultando historial de tickets:",
          ordenesError.message
        );

        return NextResponse.json(
          { error: "No se pudo consultar el historial de los tickets." },
          { status: 500 }
        );
      }

      ordenes = data ?? [];
    }

    const historialPorTicket = new Set(
      ordenes.map((orden) => orden.ticket_combustible_id)
    );

    const ordenesActivasPorTicket = new Map(
      ordenes
        .filter((orden) =>
          ["pendiente", "aprobada"].includes(orden.estado)
        )
        .map((orden) => [orden.ticket_combustible_id, orden])
    );

    const ticketsConEstado = ticketsBase.map((ticket) => {
      const orden = ordenesActivasPorTicket.get(ticket.id);

      let estado_ticket: "disponible" | "reservado" | "utilizado" =
        "disponible";

      if (orden?.estado === "pendiente") {
        estado_ticket = "reservado";
      } else if (orden?.estado === "aprobada") {
        estado_ticket = "utilizado";
      }

      return {
        ...ticket,
        estado_ticket,
        orden_id: orden?.id ?? null,
        tiene_historial: historialPorTicket.has(ticket.id),
      };
    });

    const resumen = {
      total: ticketsBase.length,
      disponibles: ticketsConEstado.filter(
        (ticket) => ticket.activo && ticket.estado_ticket === "disponible"
      ).length,
      reservados: ticketsConEstado.filter(
        (ticket) => ticket.activo && ticket.estado_ticket === "reservado"
      ).length,
      utilizados: ticketsConEstado.filter(
        (ticket) => ticket.activo && ticket.estado_ticket === "utilizado"
      ).length,
      inactivos: ticketsBase.filter((ticket) => !ticket.activo).length,
    };

    const ticketsFiltrados = ticketsConEstado.filter((ticket) => {
      if (estado === "activas") return ticket.activo;
      if (estado === "inactivas") return !ticket.activo;
      return true;
    });

    return NextResponse.json(
      {
        tickets: ticketsFiltrados,
        resumen,
        rol: autorizacion.rol,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Error en GET tickets de combustible:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno." },
      { status: 500 }
    );
  }
}

// =====================================================
// CREAR TICKET
// =====================================================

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

    const { data: compra, error: errorCompra } = await supabase
      .from("compras_combustible")
      .select("id, activo")
      .eq("id", validacion.data.compra_combustible_id)
      .maybeSingle();

    if (errorCompra) {
      return NextResponse.json(
        { error: "No se pudo verificar la compra seleccionada." },
        { status: 500 }
      );
    }

    if (!compra || !compra.activo) {
      return NextResponse.json(
        { error: "No puedes agregar tickets a una compra dada de baja." },
        { status: 409 }
      );
    }

    const { data, error } = await supabase
      .from("tickets_combustible")
      .insert(validacion.data)
      .select("id")
      .single();

    if (error) {
      console.error("Error creando ticket:", error.message);

      if (error.code === "23505") {
        return NextResponse.json(
          {
            error: "Ya existe ese número de ticket en esta compra.",
          },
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
        { error: "No se pudo registrar el ticket." },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        mensaje: "Ticket registrado correctamente.",
        id: data.id,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error en POST tickets de combustible:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al registrar el ticket." },
      { status: 500 }
    );
  }
}
import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { traerTodo, traerTodoPorLotes } from "@/lib/supabase/traer-todo";
import { SOLO_ADMIN, TODOS_LOS_ROLES, verificarPermiso } from "@/lib/permisos";

// =====================================================
// ESQUEMA DE VALIDACIÓN
// =====================================================

const galonesOpcionalesSchema = z.preprocess(
  (val) => (val === "" || val === undefined || val === null ? null : val),
  z.coerce
    .number()
    .positive("La cantidad de galones debe ser mayor que cero.")
    .max(99999999.99, "La cantidad de galones supera el límite permitido.")
    .refine(
      (valor) => Math.abs(valor * 100 - Math.round(valor * 100)) < 0.000001,
      "La cantidad de galones admite máximo dos decimales."
    )
    .nullable()
);

const ticketSchema = z.object({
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

  cantidad_galones: galonesOpcionalesSchema.optional().default(null),
});

const compraSchema = z.object({
  numero_compra: z
    .string()
    .trim()
    .min(1, "Ingresa el número de compra.")
    .max(50, "El número de compra no puede superar 50 caracteres."),

  tickets: z.array(ticketSchema).default([]),
});

// =====================================================
// CONSULTAR COMPRAS DE COMBUSTIBLE
// =====================================================

export async function GET(request: Request) {
  try {
    const supabase = await createClient();

    const permiso = await verificarPermiso(
      supabase,
      TODOS_LOS_ROLES,
      "No tienes permisos para consultar las compras."
    );

    if (!permiso.autorizado) {
      return permiso.respuesta;
    }

    const { perfil } = permiso;

    const { searchParams } = new URL(request.url);
    const estado = searchParams.get("estado") ?? "activas";

    if (!["activas", "inactivas", "todas"].includes(estado)) {
      return NextResponse.json(
        { error: "El filtro de estado no es válido." },
        { status: 400 }
      );
    }

    const { data: compras, error } = await traerTodo((desde, hasta) => {
      let consulta = supabase
        .from("compras_combustible")
        .select("id, numero_compra, created_at, activo, eliminado_at")
        .order("numero_compra", { ascending: true })
        .order("id");

      if (estado === "activas") {
        consulta = consulta.eq("activo", true);
      } else if (estado === "inactivas") {
        consulta = consulta.eq("activo", false);
      }

      return consulta.range(desde, hasta);
    });

    if (error) {
      console.error("Error consultando compras:", error.message);

      return NextResponse.json(
        { error: "No se pudieron consultar las compras de combustible." },
        { status: 500 }
      );
    }

    const comprasIds = (compras ?? []).map((compra) => compra.id);

    let ticketsPorCompra: Record<string, number> = {};

    if (comprasIds.length > 0) {
      const { data: tickets, error: ticketsError } = await traerTodoPorLotes(
        comprasIds,
        (lote, desde, hasta) =>
          supabase
            .from("tickets_combustible")
            .select("compra_combustible_id")
            .in("compra_combustible_id", lote)
            .order("id")
            .range(desde, hasta)
      );

      if (ticketsError) {
        console.error(
          "Error consultando conteo de tickets:",
          ticketsError.message
        );

        return NextResponse.json(
          { error: "No se pudieron consultar los tickets de las compras." },
          { status: 500 }
        );
      }

      ticketsPorCompra = (tickets ?? []).reduce(
        (acumulado, ticket) => {
          const compraId = ticket.compra_combustible_id;
          acumulado[compraId] = (acumulado[compraId] ?? 0) + 1;
          return acumulado;
        },
        {} as Record<string, number>
      );
    }

    const comprasConTickets = (compras ?? []).map((compra) => ({
      ...compra,
      total_tickets: ticketsPorCompra[compra.id] ?? 0,
    }));

    return NextResponse.json(
      {
        compras: comprasConTickets,
        rol: perfil.rol,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Error en GET compras de combustible:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al consultar las compras." },
      { status: 500 }
    );
  }
}

// =====================================================
// CREAR COMPRA Y SUS TICKETS EN UNA SOLA TRANSACCIÓN
// =====================================================

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const autorizacion = await verificarPermiso(
      supabase,
      SOLO_ADMIN,
      "No tienes permisos para administrar compras de combustible."
    );

    if (!autorizacion.autorizado) {
      return NextResponse.json(
        { error: autorizacion.error },
        { status: autorizacion.status }
      );
    }

    const body = await request.json();
    const validacion = compraSchema.safeParse(body);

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

    const { numero_compra, tickets } = validacion.data;

    // Evitar números de ticket repetidos en la misma solicitud.
    const numerosTickets = tickets.map((ticket) =>
      ticket.numero_ticket.toUpperCase()
    );

    if (new Set(numerosTickets).size !== numerosTickets.length) {
      return NextResponse.json(
        { error: "No puedes registrar números de ticket duplicados." },
        { status: 400 }
      );
    }

    const ticketsNormalizados = tickets.map((ticket) => ({
      numero_ticket: ticket.numero_ticket.toUpperCase(),
      cantidad_galones: ticket.cantidad_galones ?? null,
    }));

    // Ejecutar la función SQL transaccional.
    const { data, error } = await supabase.rpc(
      "crear_compra_combustible_con_tickets",
      {
        p_numero_compra: numero_compra.toUpperCase(),
        p_tickets: ticketsNormalizados,
      }
    );

    if (error) {
      console.error("Error creando compra y tickets:", error.message);

      if (error.code === "23505") {
        if (error.message.includes("numero_ticket")) {
          return NextResponse.json(
            {
              error:
                "Uno de los números de ticket ya existe para esta compra.",
            },
            { status: 409 }
          );
        }

        return NextResponse.json(
          { error: "Ya existe una compra con ese número." },
          { status: 409 }
        );
      }

      return NextResponse.json(
        {
          error:
            error.message ||
            "No se pudo registrar la compra y sus tickets.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        mensaje: "Compra de combustible y tickets registrados correctamente.",
        id: data.id,
        numero_compra: data.numero_compra,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error en POST compras de combustible:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al registrar la compra." },
      { status: 500 }
    );
  }
}
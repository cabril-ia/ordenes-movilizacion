import "server-only";

import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

// =====================================================
// VALIDACIÓN Y PERMISOS PARA IMPORTAR / SINCRONIZAR TICKETS DESDE EXCEL
// =====================================================
// El navegador lee el Excel y envía las filas a /api/tickets-combustible/importar-excel
// y /api/tickets-combustible/sincronizar-excel.
// Aquí se vuelve a validar todo antes de llamar a la función SQL.

const MAX_FILAS_EXCEL = 5000;

// Validaciones compartidas por importar y sincronizar.
const numeroTicketSchema = z
  .string()
  .trim()
  .min(1, "El número de ticket es obligatorio.")
  .max(30, "El número de ticket no puede superar 30 caracteres.")
  .regex(
    /^[A-Z0-9-]+$/i,
    "El número de ticket solo puede contener letras, números y guiones."
  )
  .transform((valor) => valor.toUpperCase());

const galonesSchema = z.coerce
  .number()
  .positive("La cantidad de galones debe ser mayor que cero.")
  .max(99999999.99, "La cantidad de galones supera el límite permitido.")
  .refine(
    (valor) => Math.abs(valor * 100 - Math.round(valor * 100)) < 0.000001,
    "La cantidad de galones admite máximo dos decimales."
  )
  .transform((valor) => String(valor));

const filaExcelSchema = z.object({
  numero_compra: z
    .string()
    .trim()
    .min(1, "Falta el número de compra.")
    .max(50, "El número de compra no puede superar 50 caracteres.")
    .transform((valor) => valor.toUpperCase()),

  numero_ticket: numeroTicketSchema,

  galones: galonesSchema,
});

const solicitudExcelSchema = z.object({
  filas: z
    .array(filaExcelSchema)
    .min(1, "No se encontraron filas para procesar.")
    .max(
      MAX_FILAS_EXCEL,
      `El archivo no puede tener más de ${MAX_FILAS_EXCEL} filas.`
    ),
});

type ClienteSupabase = Awaited<ReturnType<typeof createClient>>;

async function verificarAdministrador(supabase: ClienteSupabase) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { autorizado: false, status: 401, error: "Debes iniciar sesión." };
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

  return { autorizado: true, status: 200, error: "" };
}

// Procesa una solicitud de Excel: verifica administrador, valida filas
// y ejecuta la función SQL indicada con { p_filas }.
export async function procesarSolicitudExcel(
  request: Request,
  funcionSql: "importar_tickets_combustible"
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

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "La solicitud no tiene un formato válido." },
        { status: 400 }
      );
    }

    const validacion = solicitudExcelSchema.safeParse(body);

    if (!validacion.success) {
      const problema = validacion.error.issues[0];

      return NextResponse.json(
        {
          error: problema?.message ?? "Los datos del Excel no son válidos.",
        },
        { status: 400 }
      );
    }

    const { filas } = validacion.data;

    const tickets = filas.map((fila) => fila.numero_ticket);

    if (new Set(tickets).size !== tickets.length) {
      return NextResponse.json(
        { error: "El archivo tiene números de ticket repetidos." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase.rpc(funcionSql, {
      p_filas: filas,
    });

    if (error) {
      console.error(`Error en ${funcionSql}:`, error.message);

      return NextResponse.json(
        {
          error:
            error.message ||
            "No se pudieron procesar los tickets en la base de datos.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({ resultados: data ?? [] }, { status: 200 });
  } catch (error) {
    console.error(`Error interno en ${funcionSql}:`, error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al procesar el Excel." },
      { status: 500 }
    );
  }
}

// =====================================================
// AGREGAR / ACTUALIZAR TICKETS DE UNA COMPRA (página de tickets)
// =====================================================

const filaSincronizacionSchema = z.object({
  numero_compra: z
    .string()
    .trim()
    .max(50, "El número de compra no puede superar 50 caracteres.")
    .optional()
    .default("")
    .transform((valor) => valor.toUpperCase()),

  numero_ticket: numeroTicketSchema,

  galones: galonesSchema,
});

const solicitudSincronizacionSchema = z.object({
  compra_id: z.string().uuid("La compra indicada no es válida."),
  filas: z
    .array(filaSincronizacionSchema)
    .min(1, "No se encontraron filas para procesar.")
    .max(
      MAX_FILAS_EXCEL,
      `El archivo no puede tener más de ${MAX_FILAS_EXCEL} filas.`
    ),
});

// Crea los tickets nuevos y actualiza los existentes de UNA compra.
export async function procesarSincronizacionExcel(request: Request) {
  try {
    const supabase = await createClient();

    const autorizacion = await verificarAdministrador(supabase);

    if (!autorizacion.autorizado) {
      return NextResponse.json(
        { error: autorizacion.error },
        { status: autorizacion.status }
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "La solicitud no tiene un formato válido." },
        { status: 400 }
      );
    }

    const validacion = solicitudSincronizacionSchema.safeParse(body);

    if (!validacion.success) {
      return NextResponse.json(
        {
          error:
            validacion.error.issues[0]?.message ??
            "Los datos del Excel no son válidos.",
        },
        { status: 400 }
      );
    }

    const { compra_id, filas } = validacion.data;

    const { data, error } = await supabase.rpc(
      "sincronizar_tickets_compra_excel",
      {
        p_compra_id: compra_id,
        p_filas: filas,
      }
    );

    if (error) {
      console.error("Error en sincronizar_tickets_compra_excel:", error.message);

      return NextResponse.json(
        {
          error:
            error.message ||
            "No se pudieron procesar los tickets en la base de datos.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({ resultados: data ?? [] }, { status: 200 });
  } catch (error) {
    console.error("Error interno en sincronizar_tickets_compra_excel:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al procesar el Excel." },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

// =====================================================
// VERIFICAR USUARIO Y PERMISOS
// =====================================================

async function verificarUsuario() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      supabase,
      error: NextResponse.json(
        { error: "No autorizado. Inicia sesión nuevamente." },
        { status: 401 }
      ),
    };
  }

  const { data: perfil, error: perfilError } = await supabase
    .from("profiles")
    .select("rol, activo")
    .eq("id", user.id)
    .single();

  if (
    perfilError ||
    !perfil ||
    !perfil.activo ||
    !["administrador", "operador"].includes(perfil.rol)
  ) {
    return {
      supabase,
      error: NextResponse.json(
        { error: "No tienes permisos para consultar esta orden." },
        { status: 403 }
      ),
    };
  }

  return { supabase, error: null };
}

// =====================================================
// CONSULTAR ORDEN DE COMBUSTIBLE POR ID
// =====================================================

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { supabase, error: permisoError } =
      await verificarUsuario();

    if (permisoError) {
      return permisoError;
    }

    const { id } = await params;

    const validacionId = z.string().uuid().safeParse(id);

    if (!validacionId.success) {
      return NextResponse.json(
        { error: "El identificador de la orden no es válido." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("ordenes_combustible")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      console.error(
        "Error al consultar orden de combustible:",
        error
      );

      return NextResponse.json(
        { error: "No se pudo consultar la orden de combustible." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "No se encontró la orden de combustible." },
        { status: 404 }
      );
    }

    // Consultar historial de aprobaciones
    const { data: historial, error: historialError } = await supabase
  .from("aprobaciones_combustible")
  .select(`
    id,
    orden_combustible_id,
    usuario_id,
    decision,
    comentario,
    created_at,
    profiles (
      nombre
    )
  `)
  .eq("orden_combustible_id", id)
  .order("created_at", { ascending: true });

    if (historialError) {
      console.error(
        "Error al consultar historial de combustible:",
        historialError
      );

      return NextResponse.json(
        { error: "No se pudo consultar el historial de la orden." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        data,
        historial: historial ?? [],
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error(
      "Error inesperado al consultar orden de combustible:",
      error
    );

    return NextResponse.json(
      { error: "Ocurrió un error inesperado al consultar la orden." },
      { status: 500 }
    );
  }
}
// =====================================================
// PATCH: EDITAR ORDEN DE COMBUSTIBLE
// Administrador: órdenes pendientes o rechazadas.
// Operador: solo sus propias órdenes pendientes o rechazadas.
// =====================================================

const editarOrdenCombustibleSchema = z.object({
  numero_orden_combustible: z
    .string()
    .trim()
    .min(1, "Ingresa el número de orden de combustible."),
  numero_ticket: z.string().trim().min(1, "Ingresa el número de ticket."),

  conductor_responsable_id: z.string().uuid("Selecciona el conductor responsable."),
  conductor_tanqueo_id: z.string().uuid("Selecciona el conductor de tanqueo."),
  vehiculo_id: z.string().uuid("Selecciona un vehículo."),

  kilometraje: z.coerce.number().finite().min(0, "El kilometraje no puede ser negativo."),
  cantidad_galones: z.coerce.number().finite().positive("La cantidad de galones debe ser mayor que cero."),
  galones_tanque: z.coerce.number().finite().min(0, "Los galones en el tanque no pueden ser negativos."),

  fecha: z.string().date("La fecha no es válida."),
});

function generarTarjeta(nombre: string, fecha: string): string {
  if (!nombre || !fecha) return "";

  const palabras = nombre.trim().split(/\s+/);

  if (palabras.length < 2) return "";

  const inicialNombre = palabras[0][0];
  const inicialApellido =
    palabras.length >= 4 ? palabras[2][0] : palabras[1][0];

  const [, mes, dia] = fecha.split("-");

  if (!mes || !dia) return "";

  return (
    `${inicialNombre}${inicialApellido}`.toUpperCase() + `-${mes}-${dia}`
  );
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();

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
      return NextResponse.json(
        { error: "No tienes permisos para editar esta orden." },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json(
        { error: "El identificador de la orden no es válido." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const validacion = editarOrdenCombustibleSchema.safeParse(body);

    if (!validacion.success) {
      return NextResponse.json(
        {
          error:
            validacion.error.issues[0]?.message ??
            "Los datos enviados no son válidos.",
        },
        { status: 400 }
      );
    }

    const datos = validacion.data;

    // -------------------------------------------------
    // Orden actual y permisos de edición
    // -------------------------------------------------

    const { data: ordenActual, error: ordenError } = await supabase
      .from("ordenes_combustible")
      .select("id, estado, created_by, vehiculo_id, kilometraje")
      .eq("id", id)
      .maybeSingle();

    if (ordenError) {
      console.error("Error al consultar orden de combustible:", ordenError);

      return NextResponse.json(
        { error: "No se pudo consultar la orden de combustible." },
        { status: 500 }
      );
    }

    if (!ordenActual) {
      return NextResponse.json(
        { error: "No se encontró la orden de combustible." },
        { status: 404 }
      );
    }

    const estadoEditable =
      ordenActual.estado === "pendiente" ||
      ordenActual.estado === "rechazada";

    const puedeEditar =
      estadoEditable &&
      (perfil.rol === "administrador" ||
        ordenActual.created_by === user.id);

    if (!puedeEditar) {
      return NextResponse.json(
        {
          error:
            "Solo se pueden editar órdenes pendientes o rechazadas. El operador solo puede editar sus propias órdenes.",
        },
        { status: 403 }
      );
    }

    // -------------------------------------------------
    // Conductores
    // -------------------------------------------------

    const { data: conductorResponsable } = await supabase
      .from("conductores")
      .select("id, nombre, activo")
      .eq("id", datos.conductor_responsable_id)
      .maybeSingle();

    if (!conductorResponsable || !conductorResponsable.activo) {
      return NextResponse.json(
        { error: "El conductor responsable no existe o está inactivo." },
        { status: 400 }
      );
    }

    const { data: conductorTanqueo } = await supabase
      .from("conductores")
      .select("id, nombre, activo")
      .eq("id", datos.conductor_tanqueo_id)
      .maybeSingle();

    if (!conductorTanqueo || !conductorTanqueo.activo) {
      return NextResponse.json(
        { error: "El conductor de tanqueo no existe o está inactivo." },
        { status: 400 }
      );
    }

    // -------------------------------------------------
    // Vehículo y tipo
    // -------------------------------------------------

    const { data: vehiculo } = await supabase
      .from("vehiculos")
      .select(`
        id,
        placa,
        registro,
        marca,
        activo,
        tipo_vehiculo_id,
        tipos_vehiculo (
          id,
          nombre
        )
      `)
      .eq("id", datos.vehiculo_id)
      .maybeSingle();

    if (!vehiculo || !vehiculo.activo) {
      return NextResponse.json(
        { error: "El vehículo no existe o está inactivo." },
        { status: 400 }
      );
    }

    // -------------------------------------------------
    // Validar último kilometraje.
    // Si el último kilometraje registrado es el de esta
    // misma orden, no se bloquea su corrección.
    // -------------------------------------------------

    const { data: ultimoKilometraje, error: kilometrajeError } =
      await supabase.rpc("obtener_ultimo_kilometraje_vehiculo", {
        p_vehiculo_id: datos.vehiculo_id,
        p_orden_id: null,
      });

    if (kilometrajeError) {
      console.error("Error al validar kilometraje:", kilometrajeError);

      return NextResponse.json(
        { error: "No se pudo validar el último kilometraje del vehículo." },
        { status: 500 }
      );
    }

    const esKilometrajeDeEstaOrden =
      datos.vehiculo_id === ordenActual.vehiculo_id &&
      Number(ultimoKilometraje) === Number(ordenActual.kilometraje);

    if (
      ultimoKilometraje !== null &&
      !esKilometrajeDeEstaOrden &&
      datos.kilometraje < Number(ultimoKilometraje)
    ) {
      return NextResponse.json(
        {
          error: `El kilometraje ingresado (${datos.kilometraje}) no puede ser inferior al último registrado (${ultimoKilometraje}).`,
        },
        { status: 400 }
      );
    }

    // -------------------------------------------------
    // Tarjeta y tipo de vehículo
    // -------------------------------------------------

    const tarjeta = generarTarjeta(conductorTanqueo.nombre, datos.fecha);

    if (!tarjeta) {
      return NextResponse.json(
        {
          error: "No se pudo generar la tarjeta. Verifica el nombre del conductor de tanqueo.",
        },
        { status: 400 }
      );
    }

    const tipoVehiculo = Array.isArray(vehiculo.tipos_vehiculo)
      ? vehiculo.tipos_vehiculo[0]
      : vehiculo.tipos_vehiculo;

    // -------------------------------------------------
    // Actualizar orden
    // -------------------------------------------------

    const { data: ordenActualizada, error: updateError } = await supabase
      .from("ordenes_combustible")
      .update({
        numero_orden_combustible: datos.numero_orden_combustible,
        numero_ticket: datos.numero_ticket,

        conductor_responsable_id: conductorResponsable.id,
        nombre_conductor_responsable: conductorResponsable.nombre,

        conductor_tanqueo_id: conductorTanqueo.id,
        nombre_conductor_tanqueo: conductorTanqueo.nombre,

        vehiculo_id: vehiculo.id,
        codigo_vehiculo_mtop: vehiculo.registro,
        tipo_vehiculo_id: vehiculo.tipo_vehiculo_id,
        nombre_tipo_vehiculo: tipoVehiculo?.nombre ?? null,
        marca: vehiculo.marca,
        placa: vehiculo.placa,

        kilometraje: datos.kilometraje,
        cantidad_galones: datos.cantidad_galones,
        galones_tanque: datos.galones_tanque,

        tarjeta,
        fecha: datos.fecha,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (updateError) {
      console.error("Error al editar orden de combustible:", updateError);

      return NextResponse.json(
        { error: "No se pudo actualizar la orden de combustible." },
        { status: 500 }
      );
    }

    // Si la política RLS no permite UPDATE, no se modifica ninguna fila.
    if (!ordenActualizada) {
      return NextResponse.json(
        {
          error:
            "La base de datos no permitió actualizar la orden. Verifica la política de actualización (RLS) de la tabla ordenes_combustible.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json({
      message: "Orden de combustible actualizada correctamente.",
      id,
      tarjeta,
    });
  } catch (error) {
    console.error("Error inesperado al editar orden de combustible:", error);

    return NextResponse.json(
      { error: "Ocurrió un error inesperado al editar la orden." },
      { status: 500 }
    );
  }
}

import { NextResponse, connection } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { traerTodo } from "@/lib/supabase/traer-todo";
import { TODOS_LOS_ROLES, verificarPermiso } from "@/lib/permisos";
import { calcularCombustibleDisponible } from "@/lib/combustible-disponible";
import {
  obtenerNivelCombustible,
  UMBRALES_COMBUSTIBLE,
} from "@/lib/semaforo-combustible";
import {
  DIAS_AVISO_VENCIMIENTO,
  obtenerEstadoVigencia,
} from "@/lib/vencimientos";
import { ORDEN_NIVEL, plural, type Aviso } from "@/lib/avisos";

// =====================================================
// GET /api/avisos
// =====================================================
// Administrador: órdenes por aprobar, combustible bajo y vencimientos.
// Operador: sus órdenes rechazadas y combustible bajo.
// Si una parte falla, se omite ese aviso y se devuelven los demás.

type ClienteSupabase = Awaited<ReturnType<typeof createClient>>;

async function contar(
  consulta: PromiseLike<{ count: number | null; error: { message: string } | null }>
) {
  const { count, error } = await consulta;
  if (error) throw new Error(error.message);
  return count ?? 0;
}

async function avisosPendientes(supabase: ClienteSupabase): Promise<Aviso[]> {
  const [movilizacion, combustible] = await Promise.all([
    contar(
      supabase
        .from("ordenes_movilizacion")
        .select("id", { count: "exact", head: true })
        .eq("estado", "pendiente")
    ),
    contar(
      supabase
        .from("ordenes_combustible")
        .select("id", { count: "exact", head: true })
        .eq("estado", "pendiente")
    ),
  ]);

  const avisos: Aviso[] = [];

  if (movilizacion > 0) {
    avisos.push({
      id: "pendientes-movilizacion",
      nivel: "info",
      titulo: "Órdenes de movilización por aprobar",
      detalle: `${plural(movilizacion, "orden pendiente", "órdenes pendientes")} de revisión.`,
      href: "/ordenes",
    });
  }

  if (combustible > 0) {
    avisos.push({
      id: "pendientes-combustible",
      nivel: "info",
      titulo: "Órdenes de combustible por aprobar",
      detalle: `${plural(combustible, "orden pendiente", "órdenes pendientes")} de revisión.`,
      href: "/ordenes-combustible",
    });
  }

  return avisos;
}

async function avisosRechazadas(
  supabase: ClienteSupabase,
  usuarioId: string
): Promise<Aviso[]> {
  const [movilizacion, combustible] = await Promise.all([
    contar(
      supabase
        .from("ordenes_movilizacion")
        .select("id", { count: "exact", head: true })
        .eq("estado", "rechazada")
        .eq("creado_por", usuarioId)
    ),
    contar(
      supabase
        .from("ordenes_combustible")
        .select("id", { count: "exact", head: true })
        .eq("estado", "rechazada")
        .eq("created_by", usuarioId)
    ),
  ]);

  const avisos: Aviso[] = [];

  if (movilizacion > 0) {
    avisos.push({
      id: "rechazadas-movilizacion",
      nivel: "advertencia",
      titulo: "Órdenes de movilización rechazadas",
      detalle: `Tienes ${plural(movilizacion, "orden rechazada", "órdenes rechazadas")} para corregir.`,
      href: "/ordenes",
    });
  }

  if (combustible > 0) {
    avisos.push({
      id: "rechazadas-combustible",
      nivel: "advertencia",
      titulo: "Órdenes de combustible rechazadas",
      detalle: `Tienes ${plural(combustible, "orden rechazada", "órdenes rechazadas")} para corregir.`,
      href: "/ordenes-combustible",
    });
  }

  return avisos;
}

async function avisoCombustible(
  supabase: ClienteSupabase,
  esAdministrador: boolean
): Promise<Aviso[]> {
  const { galones_disponibles, tickets_disponibles } =
    await calcularCombustibleDisponible(supabase);

  const { nivel, critico } = obtenerNivelCombustible(galones_disponibles);

  if (nivel === "verde") return [];

  const galones = galones_disponibles.toLocaleString("es-EC", {
    maximumFractionDigits: 2,
  });

  return [
    {
      id: "combustible-bajo",
      nivel: nivel === "rojo" ? "alerta" : "advertencia",
      titulo: critico ? "Combustible en nivel crítico" : "Combustible disponible bajo",
      detalle:
        `Quedan ${galones} galones en ${plural(tickets_disponibles, "ticket", "tickets")} ` +
        `(nivel recomendado: ${UMBRALES_COMBUSTIBLE.verde} galones o más).`,
      href: esAdministrador ? "/compras-combustible" : "/ordenes-combustible/nueva",
    },
  ];
}

async function avisosVencimientos(supabase: ClienteSupabase): Promise<Aviso[]> {
  const [conductores, vehiculos] = await Promise.all([
    traerTodo<{ vigencia_licencia: string | null }>((desde, hasta) =>
      supabase
        .from("conductores")
        .select("vigencia_licencia")
        .eq("activo", true)
        .order("id")
        .range(desde, hasta)
    ),
    traerTodo<{ vigencia_matricula: string | null }>((desde, hasta) =>
      supabase
        .from("vehiculos")
        .select("vigencia_matricula")
        .eq("activo", true)
        .order("id")
        .range(desde, hasta)
    ),
  ]);

  const error = conductores.error ?? vehiculos.error;
  if (error) throw new Error(error.message);

  function resumir(fechas: (string | null)[]) {
    let vencidas = 0;
    let porVencer = 0;

    for (const fecha of fechas) {
      const { estado } = obtenerEstadoVigencia(fecha);
      if (estado === "vencida") vencidas++;
      if (estado === "por_vencer") porVencer++;
    }

    return { vencidas, porVencer };
  }

  function detalle(vencidas: number, porVencer: number, cosa: [string, string]) {
    const partes = [];
    if (vencidas > 0) partes.push(`${plural(vencidas, cosa[0], cosa[1])} vencida${vencidas === 1 ? "" : "s"}`);
    if (porVencer > 0)
      partes.push(
        `${plural(porVencer, cosa[0], cosa[1])} por vencer en los próximos ${DIAS_AVISO_VENCIMIENTO} días`
      );
    return partes.join(" y ") + ".";
  }

  const avisos: Aviso[] = [];
  const licencias = resumir(conductores.data.map((c) => c.vigencia_licencia));
  const matriculas = resumir(vehiculos.data.map((v) => v.vigencia_matricula));

  if (licencias.vencidas + licencias.porVencer > 0) {
    avisos.push({
      id: "licencias",
      nivel: licencias.vencidas > 0 ? "alerta" : "advertencia",
      titulo: "Licencias de conductores",
      detalle: detalle(licencias.vencidas, licencias.porVencer, ["licencia", "licencias"]),
      href: "/conductores",
    });
  }

  if (matriculas.vencidas + matriculas.porVencer > 0) {
    avisos.push({
      id: "matriculas",
      nivel: matriculas.vencidas > 0 ? "alerta" : "advertencia",
      titulo: "Matrículas de vehículos",
      detalle: detalle(matriculas.vencidas, matriculas.porVencer, ["matrícula", "matrículas"]),
      href: "/vehiculos",
    });
  }

  return avisos;
}

export async function GET() {
  await connection();

  try {
    const supabase = await createClient();
    const permiso = await verificarPermiso(
      supabase,
      TODOS_LOS_ROLES,
      "No tienes permisos para consultar los avisos."
    );

    if (!permiso.autorizado) {
      return permiso.respuesta;
    }

    const esAdministrador = permiso.perfil.rol === "administrador";

    const partes = esAdministrador
      ? [
          avisosPendientes(supabase),
          avisoCombustible(supabase, true),
          avisosVencimientos(supabase),
        ]
      : [
          avisosRechazadas(supabase, permiso.user.id),
          avisoCombustible(supabase, false),
        ];

    const resultados = await Promise.allSettled(partes);
    const avisos: Aviso[] = [];

    for (const resultado of resultados) {
      if (resultado.status === "fulfilled") {
        avisos.push(...resultado.value);
      } else {
        console.error("Error calculando avisos:", resultado.reason);
      }
    }

    avisos.sort((a, b) => ORDEN_NIVEL[a.nivel] - ORDEN_NIVEL[b.nivel]);

    return NextResponse.json(
      { avisos },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Error inesperado al consultar avisos:", error);

    return NextResponse.json(
      { error: "No se pudieron consultar los avisos." },
      { status: 500 }
    );
  }
}

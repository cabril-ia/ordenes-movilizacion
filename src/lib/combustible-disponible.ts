import "server-only";

import { createClient } from "@/lib/supabase/server";

// =====================================================
// COMBUSTIBLE DISPONIBLE
// =====================================================
// Galones disponibles = tickets activos sin orden pendiente ni aprobada.
// Lo usan el dashboard de combustible y los avisos.
//
// El cálculo lo hace la función SQL public.combustible_disponible()
// (supabase/combustible-disponible.sql), que devuelve una sola fila en
// lugar de descargar todos los tickets y órdenes.

type ClienteSupabase = Awaited<ReturnType<typeof createClient>>;

type FilaDisponible = {
  galones_disponibles: number | string | null;
  tickets_disponibles: number | null;
};

export async function calcularCombustibleDisponible(supabase: ClienteSupabase) {
  const { data, error } = await supabase.rpc("combustible_disponible");

  if (error) throw new Error(error.message);

  // La función devuelve una tabla de una sola fila.
  const fila = ((data ?? []) as FilaDisponible[])[0];

  return {
    galones_disponibles:
      Math.round(Number(fila?.galones_disponibles ?? 0) * 100) / 100,
    tickets_disponibles: Number(fila?.tickets_disponibles ?? 0),
  };
}

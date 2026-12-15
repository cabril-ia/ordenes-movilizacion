import "server-only";

import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

// =====================================================
// PERMISOS DE LAS RUTAS DE LA API
// =====================================================
// Comprueba que haya sesión, que el perfil exista y esté activo,
// y que el rol esté entre los permitidos.

export type Rol = "administrador" | "operador";

export const SOLO_ADMIN: readonly Rol[] = ["administrador"];
export const TODOS_LOS_ROLES: readonly Rol[] = ["administrador", "operador"];

type ClienteSupabase = Awaited<ReturnType<typeof createClient>>;

export type PerfilUsuario = {
  id: string;
  nombre: string | null;
  rol: Rol;
  activo: boolean;
};

export type ResultadoPermiso =
  | {
      autorizado: true;
      status: 200;
      error: "";
      respuesta: null;
      user: User;
      perfil: PerfilUsuario;
    }
  | {
      autorizado: false;
      status: 401 | 403;
      error: string;
      respuesta: NextResponse;
      user: null;
      perfil: null;
    };

function denegar(status: 401 | 403, error: string): ResultadoPermiso {
  return {
    autorizado: false,
    status,
    error,
    respuesta: NextResponse.json({ error }, { status }),
    user: null,
    perfil: null,
  };
}

/**
 * Verifica el permiso con un cliente de Supabase ya creado.
 * Si no está autorizado, `respuesta` trae el error listo para devolver.
 */
export async function verificarPermiso(
  supabase: ClienteSupabase,
  roles: readonly Rol[],
  mensajeSinPermiso = "No tienes permisos para realizar esta operación."
): Promise<ResultadoPermiso> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return denegar(401, "Debes iniciar sesión.");
  }

  const { data: perfil, error: perfilError } = await supabase
    .from("profiles")
    .select("id, nombre, rol, activo")
    .eq("id", user.id)
    .maybeSingle<PerfilUsuario>();

  if (perfilError || !perfil || !perfil.activo) {
    return denegar(403, "Usuario inactivo o perfil no disponible.");
  }

  if (!roles.includes(perfil.rol)) {
    return denegar(403, mensajeSinPermiso);
  }

  return {
    autorizado: true,
    status: 200,
    error: "",
    respuesta: null,
    user,
    perfil,
  };
}

/**
 * Igual que verificarPermiso, pero crea el cliente de Supabase
 * y lo devuelve junto al resultado.
 */
export async function exigirPermiso(
  roles: readonly Rol[],
  mensajeSinPermiso?: string
) {
  const supabase = await createClient();
  const resultado = await verificarPermiso(supabase, roles, mensajeSinPermiso);

  return { ...resultado, supabase };
}

import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { SOLO_ADMIN, verificarPermiso } from "@/lib/permisos";
import {
  DIAS_VIGENCIA,
  generarPasswordTemporal,
  nuevaVigencia,
} from "@/lib/password-temporal";

// =====================================================
// RESTABLECER LA CONTRASEÑA DE UN USUARIO
// =====================================================
// Genera una contraseña temporal nueva y la devuelve una sola vez, para
// que el administrador la entregue. La anterior deja de servir, se quita
// el bloqueo por intentos fallidos y el usuario deberá cambiarla al entrar.

type RouteContext = {
  params: Promise<{ id: string }>;
};

function responderError(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;

    if (!z.string().uuid().safeParse(id).success) {
      return responderError("El identificador del usuario no es válido.", 400);
    }

    const supabase = await createClient();

    const permiso = await verificarPermiso(
      supabase,
      SOLO_ADMIN,
      "No tienes permisos para administrar usuarios."
    );

    if (!permiso.autorizado) {
      return permiso.respuesta;
    }

    // Se cerraría su propia sesión y podría quedarse sin acceso.
    if (id === permiso.user.id) {
      return responderError(
        "No puedes restablecer tu propia contraseña. Cámbiala en Mi perfil.",
        400
      );
    }

    const admin = createAdminClient();

    const { data: perfil, error: errorPerfil } = await admin
      .from("profiles")
      .select("activo, debe_cambiar_password")
      .eq("id", id)
      .maybeSingle();

    if (errorPerfil) {
      console.error("Error consultando el perfil:", errorPerfil.message);
      return responderError("No se pudo restablecer la contraseña.", 500);
    }

    if (!perfil) {
      return responderError("No se encontró el usuario.", 404);
    }

    if (!perfil.activo) {
      return responderError(
        "El usuario está inactivo. Actívalo antes de restablecer su contraseña.",
        400
      );
    }

    // 1. Obligar al cambio. Va primero: así la contraseña temporal nunca
    //    queda como definitiva si algo falla después.
    const { error: errorMarcar } = await admin
      .from("profiles")
      .update({ debe_cambiar_password: true })
      .eq("id", id);

    if (errorMarcar) {
      console.error("Error marcando el cambio:", errorMarcar.message);
      return responderError("No se pudo restablecer la contraseña.", 500);
    }

    // 2. Poner la contraseña nueva, su fecha de caducidad y quitar el bloqueo.
    const password = generarPasswordTemporal();

    const { data: actualizado, error: errorPassword } =
      await admin.auth.admin.updateUserById(id, {
        password,
        app_metadata: nuevaVigencia(),
        ban_duration: "none",
      });

    if (errorPassword || !actualizado.user) {
      console.error("Error cambiando la contraseña:", errorPassword?.message);

      // La contraseña anterior sigue valiendo: dejar el perfil como estaba.
      await admin
        .from("profiles")
        .update({ debe_cambiar_password: perfil.debe_cambiar_password })
        .eq("id", id);

      return responderError("No se pudo restablecer la contraseña.", 500);
    }

    // 3. Borrar los intentos fallidos. Si falla no se cancela: la contraseña
    //    ya cambió y el administrador necesita verla.
    if (actualizado.user.email) {
      const { error: errorLimpiar } = await admin.rpc(
        "login_limpiar_intentos",
        { p_email: actualizado.user.email }
      );

      if (errorLimpiar) {
        console.error("Error limpiando intentos de login:", errorLimpiar.message);
      }
    }

    return NextResponse.json(
      { password, dias: DIAS_VIGENCIA },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Error inesperado al restablecer la contraseña:", error);
    return responderError("Ocurrió un error al restablecer la contraseña.", 500);
  }
}

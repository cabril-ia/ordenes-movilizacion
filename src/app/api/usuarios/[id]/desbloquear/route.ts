import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { SOLO_ADMIN, verificarPermiso } from "@/lib/permisos";

// =====================================================
// DESBLOQUEAR UN USUARIO (intentos fallidos de inicio de sesión)
// =====================================================
// Quita el bloqueo de 15 minutos antes de tiempo: borra el contador de
// intentos y levanta el bloqueo en Supabase Auth. Solo el administrador.

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;

    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json(
        { error: "El identificador del usuario no es válido." },
        { status: 400 }
      );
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

    const admin = createAdminClient();

    const { data: encontrado, error: errorUsuario } =
      await admin.auth.admin.getUserById(id);

    if (errorUsuario || !encontrado?.user) {
      return NextResponse.json(
        { error: "No se encontró el usuario." },
        { status: 404 }
      );
    }

    const email = encontrado.user.email ?? "";

    if (email) {
      const { error: errorLimpiar } = await admin.rpc(
        "login_limpiar_intentos",
        { p_email: email }
      );

      if (errorLimpiar) {
        console.error("Error limpiando intentos de login:", errorLimpiar.message);

        return NextResponse.json(
          { error: "No se pudo desbloquear el usuario." },
          { status: 500 }
        );
      }
    }

    const { error: errorBan } = await admin.auth.admin.updateUserById(id, {
      ban_duration: "none",
    });

    if (errorBan) {
      console.error("Error quitando el bloqueo en Auth:", errorBan.message);

      return NextResponse.json(
        { error: "No se pudo desbloquear el usuario." },
        { status: 500 }
      );
    }

    return NextResponse.json({ message: "Usuario desbloqueado correctamente." });
  } catch (error) {
    console.error("Error inesperado al desbloquear usuario:", error);

    return NextResponse.json(
      { error: "Ocurrió un error al desbloquear el usuario." },
      { status: 500 }
    );
  }
}

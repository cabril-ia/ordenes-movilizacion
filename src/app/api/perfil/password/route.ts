import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { TODOS_LOS_ROLES, verificarPermiso } from "@/lib/permisos";
import {
  registrarFallo,
  respuestaBloqueado,
  textoRestantes,
} from "@/lib/intentos-login";
import { mensajeErrorAuth } from "@/lib/mensajes-password";

// =====================================================
// CAMBIAR MI PROPIA CONTRASEÑA (pantalla "Mi perfil")
// =====================================================
// Pide la contraseña actual: si alguien encuentra la sesión abierta, no
// puede quedarse con la cuenta. Los fallos cuentan igual que en el login.

const datosSchema = z.object({
  actual: z.string().min(1, "Escribe tu contraseña actual.").max(72),
  nueva: z
    .string()
    .min(8, "La nueva contraseña debe tener al menos 8 caracteres.")
    .max(72, "La nueva contraseña no puede superar los 72 caracteres."),
});

// Cliente aparte, sin cookies: comprobar la contraseña no toca la sesión.
function clienteDeComprobacion() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    }
  );
}

function responderError(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: Request) {
  try {
    const validacion = datosSchema.safeParse(
      await request.json().catch(() => null)
    );

    if (!validacion.success) {
      return responderError(
        validacion.error.issues[0]?.message ?? "Datos no válidos.",
        400
      );
    }

    const { actual, nueva } = validacion.data;

    const supabase = await createClient();
    const permiso = await verificarPermiso(supabase, TODOS_LOS_ROLES);

    if (!permiso.autorizado) {
      return permiso.respuesta;
    }

    const email = permiso.user.email?.toLowerCase();

    if (!email) {
      return responderError("Tu cuenta no tiene un correo asociado.", 400);
    }

    const admin = createAdminClient();

    // Al bloquearse se cierra la sesión: puede que no sea el dueño.
    const bloquear = async (hasta: string | null) => {
      await supabase.auth.signOut({ scope: "local" });
      return respuestaBloqueado(hasta);
    };

    // 1. ¿Está bloqueado por intentos fallidos?
    const { data: bloqueadoHasta, error: errorBloqueo } = await admin.rpc(
      "login_bloqueado_hasta",
      { p_email: email }
    );

    if (errorBloqueo) {
      console.error("Error al consultar bloqueo:", errorBloqueo.message);
      return responderError("No se pudo cambiar la contraseña.", 500);
    }

    if (bloqueadoHasta) {
      return await bloquear(bloqueadoHasta as string);
    }

    // 2. Comprobar la contraseña actual.
    const comprobacion = clienteDeComprobacion();
    const { error: errorActual } = await comprobacion.auth.signInWithPassword({
      email,
      password: actual,
    });

    if (errorActual) {
      if (errorActual.code === "user_banned") {
        return await bloquear(null);
      }

      if (errorActual.code !== "invalid_credentials") {
        console.error("Error comprobando la contraseña:", errorActual.message);
        return responderError(
          mensajeErrorAuth(errorActual, "No se pudo cambiar la contraseña."),
          errorActual.status ?? 500
        );
      }

      const fallo = await registrarFallo(admin, email);

      if (fallo?.bloqueado_hasta) {
        return await bloquear(fallo.bloqueado_hasta);
      }

      return responderError(
        `La contraseña actual no es correcta.${textoRestantes(fallo?.restantes)}`,
        400
      );
    }

    await comprobacion.auth.signOut({ scope: "local" });
    await admin.rpc("login_limpiar_intentos", { p_email: email });

    // 3. Guardar la nueva.
    if (nueva === actual) {
      return responderError(
        "La nueva contraseña debe ser distinta de la actual.",
        400
      );
    }

    const { error: errorCambio } = await supabase.auth.updateUser({
      password: nueva,
    });

    if (errorCambio) {
      console.error("Error cambiando la contraseña:", errorCambio.message);
      return responderError(
        mensajeErrorAuth(errorCambio, "No se pudo cambiar la contraseña."),
        400
      );
    }

    return NextResponse.json({
      mensaje: "Contraseña actualizada correctamente.",
    });
  } catch (error) {
    console.error("Error inesperado al cambiar la contraseña:", error);
    return responderError("Ocurrió un error al cambiar la contraseña.", 500);
  }
}

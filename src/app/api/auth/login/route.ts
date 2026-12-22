import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  registrarFallo,
  respuestaBloqueado,
  textoRestantes,
} from "@/lib/intentos-login";
import { estaCaducada, MENSAJE_CADUCADA } from "@/lib/password-temporal";

// =====================================================
// INICIO DE SESIÓN CON LÍMITE DE INTENTOS
// =====================================================
// 3 intentos fallidos con el mismo correo bloquean ese correo durante
// 15 minutos (ver lib/intentos-login.ts).

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(72),
});

export async function POST(request: Request) {
  try {
    const validacion = loginSchema.safeParse(
      await request.json().catch(() => null)
    );

    if (!validacion.success) {
      return NextResponse.json(
        { error: "Ingresa un correo electrónico y una contraseña válidos." },
        { status: 400 }
      );
    }

    const { email, password } = validacion.data;
    const admin = createAdminClient();

    // 1. ¿El correo está bloqueado?
    const { data: bloqueadoHasta, error: errorBloqueo } = await admin.rpc(
      "login_bloqueado_hasta",
      { p_email: email }
    );

    if (errorBloqueo) {
      console.error("Error al consultar bloqueo de login:", errorBloqueo.message);

      return NextResponse.json(
        { error: "No se pudo iniciar sesión. Inténtalo nuevamente." },
        { status: 500 }
      );
    }

    if (bloqueadoHasta) {
      return respuestaBloqueado(bloqueadoHasta as string);
    }

    // 2. Intentar iniciar sesión (deja la sesión en las cookies).
    const supabase = await createClient();
    const { data: sesion, error: errorLogin } =
      await supabase.auth.signInWithPassword({ email, password });

    if (!errorLogin) {
      await admin.rpc("login_limpiar_intentos", { p_email: email });

      // Contraseña temporal vencida y sin cambiar: no se le deja entrar.
      if (estaCaducada(sesion.user.app_metadata)) {
        const { data: perfil, error: errorPerfil } = await admin
          .from("profiles")
          .select("debe_cambiar_password")
          .eq("id", sesion.user.id)
          .maybeSingle();

        if (errorPerfil || perfil?.debe_cambiar_password) {
          await supabase.auth.signOut({ scope: "local" });

          return errorPerfil
            ? NextResponse.json(
                { error: "No se pudo iniciar sesión. Inténtalo nuevamente." },
                { status: 500 }
              )
            : NextResponse.json({ error: MENSAJE_CADUCADA }, { status: 403 });
        }
      }

      return NextResponse.json({ ok: true });
    }

    // Bloqueado en Supabase Auth (por ejemplo, por esta misma regla).
    if (errorLogin.code === "user_banned") {
      return respuestaBloqueado(null);
    }

    // Otros errores (sin conexión, límite de Supabase...) no cuentan como
    // contraseña incorrecta.
    if (errorLogin.code !== "invalid_credentials") {
      console.error("Error de inicio de sesión:", errorLogin.code, errorLogin.message);

      return NextResponse.json(
        {
          error:
            errorLogin.code === "over_request_rate_limit"
              ? "Demasiadas solicitudes. Espera unos minutos e inténtalo nuevamente."
              : "No se pudo iniciar sesión. Inténtalo nuevamente.",
        },
        { status: errorLogin.status ?? 500 }
      );
    }

    // 3. Contraseña o correo incorrectos: registrar el fallo.
    const fallo = await registrarFallo(admin, email);

    if (fallo?.bloqueado_hasta) {
      return respuestaBloqueado(fallo.bloqueado_hasta);
    }

    const restantes = fallo?.restantes;

    return NextResponse.json(
      {
        error: `Correo electrónico o contraseña incorrectos.${textoRestantes(restantes)}`,
        restantes,
      },
      { status: 401 }
    );
  } catch (error) {
    console.error("Error inesperado al iniciar sesión:", error);

    return NextResponse.json(
      { error: "Ocurrió un error al iniciar sesión. Inténtalo nuevamente." },
      { status: 500 }
    );
  }
}

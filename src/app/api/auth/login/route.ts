import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// =====================================================
// INICIO DE SESIÓN CON LÍMITE DE INTENTOS
// =====================================================
// 3 intentos fallidos con el mismo correo dentro de 15 minutos bloquean
// ese correo durante 15 minutos (supabase/limite-intentos-login.sql).
//
// Además del bloqueo en la app, al tercer fallo el usuario se bloquea en
// Supabase Auth por el mismo tiempo ("ban"). Así tampoco puede entrar
// llamando a Supabase directamente sin pasar por esta ruta.

const MAXIMO_INTENTOS = 3;
const MINUTOS_BLOQUEO = 15;

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(72),
});

type FalloRegistrado = {
  intentos: number;
  restantes: number;
  bloqueado_hasta: string | null;
  usuario_id: string | null;
};

function minutosRestantes(hasta: string) {
  return Math.max(1, Math.ceil((new Date(hasta).getTime() - Date.now()) / 60000));
}

function respuestaBloqueado(hasta: string | null) {
  const minutos = hasta ? minutosRestantes(hasta) : MINUTOS_BLOQUEO;

  return NextResponse.json(
    {
      error: `Cuenta bloqueada por demasiados intentos fallidos. Intenta de nuevo en ${minutos} ${minutos === 1 ? "minuto" : "minutos"}.`,
      bloqueado: true,
      minutos,
    },
    { status: 429 }
  );
}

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
    const { error: errorLogin } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (!errorLogin) {
      await admin.rpc("login_limpiar_intentos", { p_email: email });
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
    const { data: filas, error: errorFallo } = await admin.rpc(
      "login_registrar_fallo",
      {
        p_email: email,
        p_maximo: MAXIMO_INTENTOS,
        p_minutos: MINUTOS_BLOQUEO,
      }
    );

    if (errorFallo) {
      console.error("Error al registrar intento fallido:", errorFallo.message);
    }

    const fallo = ((filas ?? []) as FalloRegistrado[])[0];

    if (fallo?.bloqueado_hasta) {
      // Bloquear también en Supabase Auth, si el usuario existe.
      if (fallo.usuario_id) {
        const { error: errorBan } = await admin.auth.admin.updateUserById(
          fallo.usuario_id,
          { ban_duration: `${MINUTOS_BLOQUEO}m` }
        );

        if (errorBan) {
          console.error("No se pudo bloquear al usuario en Auth:", errorBan.message);
        }
      }

      return respuestaBloqueado(fallo.bloqueado_hasta);
    }

    const restantes = fallo?.restantes;

    return NextResponse.json(
      {
        error:
          typeof restantes === "number"
            ? `Correo electrónico o contraseña incorrectos. Te ${restantes === 1 ? "queda 1 intento" : `quedan ${restantes} intentos`}.`
            : "Correo electrónico o contraseña incorrectos.",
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

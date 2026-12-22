import "server-only";

import { NextResponse } from "next/server";
import type { createAdminClient } from "@/lib/supabase/admin";

// =====================================================
// LÍMITE DE INTENTOS DE CONTRASEÑA
// =====================================================
// 3 fallos con el mismo correo dentro de 15 minutos bloquean ese correo
// durante 15 minutos (supabase/limite-intentos-login.sql). Lo comparten el
// inicio de sesión y "Mi perfil", donde se pide la contraseña actual.

const MAXIMO_INTENTOS = 3;
const MINUTOS_BLOQUEO = 15;

type ClienteAdmin = ReturnType<typeof createAdminClient>;

type FalloRegistrado = {
  intentos: number;
  restantes: number;
  bloqueado_hasta: string | null;
  usuario_id: string | null;
};

function minutosRestantes(hasta: string) {
  return Math.max(1, Math.ceil((new Date(hasta).getTime() - Date.now()) / 60000));
}

export function respuestaBloqueado(hasta: string | null) {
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

/** "Te queda 1 intento." / "Te quedan 2 intentos." (o nada si no se sabe). */
export function textoRestantes(restantes: number | undefined) {
  if (typeof restantes !== "number") return "";
  return ` Te ${restantes === 1 ? "queda 1 intento" : `quedan ${restantes} intentos`}.`;
}

/**
 * Suma un fallo. Al tercero, además de bloquear en la app, bloquea al
 * usuario en Supabase Auth por el mismo tiempo ("ban"): así tampoco puede
 * entrar llamando a Supabase directamente.
 */
export async function registrarFallo(admin: ClienteAdmin, email: string) {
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

  if (fallo?.bloqueado_hasta && fallo.usuario_id) {
    const { error: errorBan } = await admin.auth.admin.updateUserById(
      fallo.usuario_id,
      { ban_duration: `${MINUTOS_BLOQUEO}m` }
    );

    if (errorBan) {
      console.error("No se pudo bloquear al usuario en Auth:", errorBan.message);
    }
  }

  return fallo as FalloRegistrado | undefined;
}

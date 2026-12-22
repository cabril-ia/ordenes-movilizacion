import "server-only";

import { randomInt } from "node:crypto";

// =====================================================
// CONTRASEÑAS TEMPORALES
// =====================================================
// La pone el administrador al crear un usuario o la genera la app al
// restablecerla. Vence a los 7 días si el usuario no la cambia.
//
// La fecha se guarda en "app_metadata" de Supabase Auth: el usuario no
// puede modificarla, solo el servidor con la clave secreta.

export const DIAS_VIGENCIA = 7;

export const MENSAJE_CADUCADA =
  "Tu contraseña temporal caducó. Pide una nueva al administrador.";

const CAMPO = "password_temporal_vence";

/** Para guardar en app_metadata al asignar una contraseña temporal. */
export function nuevaVigencia() {
  const vence = new Date(Date.now() + DIAS_VIGENCIA * 24 * 60 * 60 * 1000);
  return { [CAMPO]: vence.toISOString() };
}

/** Para guardar en app_metadata cuando el usuario ya puso la suya. */
export const SIN_VIGENCIA = { [CAMPO]: null };

/** Fecha en que vence la contraseña temporal, si tiene. */
export function fechaVencimiento(
  appMetadata: Record<string, unknown> | undefined
) {
  const vence = appMetadata?.[CAMPO];
  return typeof vence === "string" ? vence : null;
}

/**
 * Las cuentas sin fecha (creadas antes de esta función) no caducan.
 * Solo vale mientras el perfil tenga pendiente el cambio de contraseña.
 */
export function estaCaducada(appMetadata: Record<string, unknown> | undefined) {
  const vence = fechaVencimiento(appMetadata);
  return vence !== null && new Date(vence).getTime() <= Date.now();
}

// Sin letras ni números que se confunden al dictarlos (0/O, 1/l/I...).
const MAYUSCULAS = "ABCDEFGHJKMNPQRSTUVWXYZ";
const MINUSCULAS = "abcdefghjkmnpqrstuvwxyz";
const NUMEROS = "23456789";

/** Contraseña al azar con la forma Kp7m-Rt4x-9Wq2. */
export function generarPasswordTemporal() {
  const grupos = [MAYUSCULAS, MINUSCULAS, NUMEROS];
  const todos = grupos.join("");

  while (true) {
    const letras = Array.from(
      { length: 12 },
      () => todos[randomInt(todos.length)]
    );

    // Que tenga al menos una mayúscula, una minúscula y un número.
    if (grupos.every((grupo) => letras.some((l) => grupo.includes(l)))) {
      return letras.join("").replace(/(.{4})(?=.)/g, "$1-");
    }
  }
}

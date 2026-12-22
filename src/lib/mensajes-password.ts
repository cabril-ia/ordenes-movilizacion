import type { AuthError } from "@supabase/supabase-js";

// Supabase responde en inglés: aquí se traduce lo que puede ver el usuario.
const MENSAJES: Record<string, string> = {
  same_password: "La nueva contraseña debe ser distinta de la actual.",
  weak_password:
    "La contraseña es muy débil. Usa una más larga, con mayúsculas, minúsculas, números y símbolos.",
  reauthentication_needed:
    "Por seguridad, cierra sesión, vuelve a entrar e inténtalo de nuevo.",
  over_request_rate_limit:
    "Demasiadas solicitudes. Espera unos minutos e inténtalo nuevamente.",
  email_exists: "Ya existe un usuario con ese correo electrónico.",
  user_already_exists: "Ya existe un usuario con ese correo electrónico.",
  email_address_invalid: "El correo electrónico no es válido.",
};

/** Mensaje en español según el código del error de Supabase Auth. */
export function mensajeErrorAuth(error: AuthError | null, general: string) {
  return MENSAJES[error?.code ?? ""] ?? general;
}

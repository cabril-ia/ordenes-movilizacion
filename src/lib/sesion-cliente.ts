import { createClient } from "@/lib/supabase/client";

// =====================================================
// SESIÓN COMPARTIDA EN EL NAVEGADOR
// =====================================================
// Antes cada pantalla consultaba el usuario (auth.getUser) y su perfil
// antes de cargar sus datos: dos viajes a Supabase en cada navegación.
// Ahora se consultan una vez y se reutilizan entre pantallas.
//
// Seguridad: esto solo decide qué mostrar. El proxy sigue verificando
// la sesión y que el usuario esté activo en cada navegación, y las rutas
// de la API verifican el rol en cada petición.
//
// La sesión guardada se descarta:
//   * al iniciar o cerrar sesión, o al cambiar el usuario (eventos de Supabase);
//   * a los 5 minutos, para tomar cambios de rol o de nombre;
//   * si la consulta falla, para reintentar en la siguiente pantalla.

export type RolUsuario = "administrador" | "operador";

export type SesionCliente = {
  usuarioId: string;
  nombre: string;
  email: string;
  rol: RolUsuario;
};

const DURACION_MS = 5 * 60 * 1000;

let pendiente: Promise<SesionCliente | null> | null = null;
let obtenidaEn = 0;
let escuchandoCambios = false;

export function olvidarSesion() {
  pendiente = null;
  obtenidaEn = 0;
}

function escucharCambiosDeSesion() {
  if (escuchandoCambios) return;
  escuchandoCambios = true;

  createClient().auth.onAuthStateChange((evento) => {
    // TOKEN_REFRESHED e INITIAL_SESSION no cambian quién es el usuario.
    if (
      evento === "SIGNED_IN" ||
      evento === "SIGNED_OUT" ||
      evento === "USER_UPDATED"
    ) {
      olvidarSesion();
    }
  });
}

async function consultarSesion(): Promise<SesionCliente | null> {
  const supabase = createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) return null;

  const { data: perfil, error: perfilError } = await supabase
    .from("profiles")
    .select("nombre, rol, activo")
    .eq("id", user.id)
    .maybeSingle();

  if (perfilError) {
    // Error de red o de la base: no es que el usuario no exista.
    throw new Error("No se pudo verificar la sesión.");
  }

  if (
    !perfil ||
    !perfil.activo ||
    (perfil.rol !== "administrador" && perfil.rol !== "operador")
  ) {
    await supabase.auth.signOut();
    return null;
  }

  return {
    usuarioId: user.id,
    nombre: perfil.nombre || "Usuario",
    email: user.email ?? "",
    rol: perfil.rol,
  };
}

// Devuelve la sesión actual, o null si no hay sesión válida
// (en ese caso la pantalla debe ir a /login).
export function obtenerSesion(): Promise<SesionCliente | null> {
  escucharCambiosDeSesion();

  const vencida = Date.now() - obtenidaEn > DURACION_MS;

  if (!pendiente || vencida) {
    obtenidaEn = Date.now();

    const consulta = consultarSesion().then(
      (sesion) => {
        // Sin sesión no se guarda: tras iniciar sesión se vuelve a consultar.
        if (!sesion && pendiente === consulta) olvidarSesion();
        return sesion;
      },
      () => {
        if (pendiente === consulta) olvidarSesion();
        return null;
      }
    );

    pendiente = consulta;
  }

  return pendiente;
}

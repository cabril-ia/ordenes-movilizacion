
import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { SOLO_ADMIN, verificarPermiso } from "@/lib/permisos";
import {
  estaCaducada,
  fechaVencimiento,
  nuevaVigencia,
} from "@/lib/password-temporal";
import { mensajeErrorAuth } from "@/lib/mensajes-password";


const usuarioSchema = z.object({
  email: z.string().trim().email("Correo electrónico no válido").max(254),
  nombre: z.string().trim().min(2, "El nombre es obligatorio").max(100),
  rol: z.enum(["administrador", "operador"]),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres").max(72),
});



export async function POST(request: Request) {
  try {
    // 1. Validar los datos recibidos.
    const body = await request.json();
    const validacion = usuarioSchema.safeParse(body);

    if (!validacion.success) {
      return NextResponse.json(
        {
          error: validacion.error.issues[0]?.message ?? "Datos no válidos.",
        },
        { status: 400 }
      );
    }

    const { email, nombre, rol, password } = validacion.data;
    const correoNormalizado = email.toLowerCase();

    // 2. Verificar la sesión del administrador.
    const supabase = await createClient();

    const permiso = await verificarPermiso(
      supabase,
      SOLO_ADMIN,
      "No tienes permisos para crear usuarios."
    );

    if (!permiso.autorizado) {
      return permiso.respuesta;
    }

    // 4. Crear la cuenta directamente en Supabase Auth.
    const admin = createAdminClient();

    const { data: nuevoUsuario, error: creacionError } =
      await admin.auth.admin.createUser({
        email: correoNormalizado,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: nombre,
        },
        // La contraseña temporal caduca si no la cambia a tiempo.
        app_metadata: nuevaVigencia(),
      });

    if (creacionError || !nuevoUsuario.user) {
      console.error("Error creando la cuenta:", creacionError?.message);

      return NextResponse.json(
        {
          error: mensajeErrorAuth(
            creacionError,
            "No se pudo crear la cuenta."
          ),
        },
        { status: 400 }
      );
    }

    // 5. Configurar el perfil y asignar el rol.
    const { data: perfilActualizado, error: actualizacionError } =
      await admin
        .from("profiles")
        .update({
          nombre,
          rol,
          activo: true,
          debe_cambiar_password: true,
        })
        .eq("id", nuevoUsuario.user.id)
        .select("id, nombre, rol, activo, debe_cambiar_password")
        .maybeSingle();

    // 6. Si falla el perfil, eliminar la cuenta creada.
    if (actualizacionError || !perfilActualizado) {
      await admin.auth.admin.deleteUser(nuevoUsuario.user.id);

      console.error(
        "Error al configurar el perfil:",
        actualizacionError?.message
      );

      return NextResponse.json(
        {
          error: "No se pudo configurar el perfil. La cuenta creada fue cancelada.",
        },
        { status: 500 }
      );
    }

    // 7. Responder sin devolver nunca la contraseña.
    return NextResponse.json(
      {
        mensaje: "Usuario creado correctamente.",
        usuario: perfilActualizado,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error en creación de usuario:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al crear el usuario." },
      { status: 500 }
    );
  }
}



export async function GET() {
  try {
    // 1. Verificar la sesión del usuario.
    const supabase = await createClient();

    const permiso = await verificarPermiso(
      supabase,
      SOLO_ADMIN,
      "No tienes permisos para consultar los usuarios."
    );

    if (!permiso.autorizado) {
      return permiso.respuesta;
    }

    // 3. Consultar los perfiles.
    const admin = createAdminClient();

    const { data: perfiles, error: perfilesError } = await admin
      .from("profiles")
      .select(
        "id, nombre, rol, activo, debe_cambiar_password, created_at, updated_at"
      )
      .order("created_at", { ascending: false });

    if (perfilesError) {
      console.error("Error consultando perfiles:", perfilesError.message);

      return NextResponse.json(
        { error: "No se pudieron consultar los usuarios." },
        { status: 500 }
      );
    }

    // 4. Consultar los correos de las cuentas de Auth.
    const { data: usuariosAuth, error: usuariosAuthError } =
      await admin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });

    if (usuariosAuthError) {
      console.error("Error consultando Auth:", usuariosAuthError.message);

      return NextResponse.json(
        { error: "No se pudieron consultar los correos electrónicos." },
        { status: 500 }
      );
    }

    // 5. Correos bloqueados por intentos fallidos de inicio de sesión
    //    (supabase/limite-intentos-login.sql).
    const { data: bloqueos, error: bloqueosError } = await admin
      .from("intentos_login")
      .select("email, bloqueado_hasta")
      .gt("bloqueado_hasta", new Date().toISOString());

    if (bloqueosError) {
      console.error("Error consultando bloqueos de login:", bloqueosError.message);
    }

    const bloqueoPorCorreo = new Map(
      (bloqueos ?? []).map((fila) => [
        String(fila.email).toLowerCase(),
        String(fila.bloqueado_hasta),
      ])
    );

    const ahora = Date.now();

    // 6. Relacionar cada perfil con su correo y su bloqueo.
    const usuarios = (perfiles ?? []).map((perfil) => {
      const usuarioAuth = usuariosAuth.users.find(
        (usuario) => usuario.id === perfil.id
      );

      const email = usuarioAuth?.email ?? "";

      // El bloqueo puede estar en la tabla de intentos o en Supabase Auth.
      const fechas = [
        bloqueoPorCorreo.get(email.toLowerCase()),
        usuarioAuth?.banned_until,
      ].filter(
        (fecha): fecha is string =>
          Boolean(fecha) && new Date(fecha as string).getTime() > ahora
      );

      const bloqueadoHasta =
        fechas.sort(
          (a, b) => new Date(b).getTime() - new Date(a).getTime()
        )[0] ?? null;

      // Contraseña temporal sin cambiar: ¿ya venció?, ¿ha entrado alguna vez?
      const acceso = !perfil.debe_cambiar_password
        ? null
        : estaCaducada(usuarioAuth?.app_metadata)
          ? "caducada"
          : usuarioAuth?.last_sign_in_at
            ? "temporal"
            : "pendiente";

      return {
        ...perfil,
        email,
        bloqueado_hasta: bloqueadoHasta,
        acceso,
        temporal_vence: acceso
          ? fechaVencimiento(usuarioAuth?.app_metadata)
          : null,
      };
    });

    return NextResponse.json(
      { usuarios },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Error en consulta de usuarios:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al consultar los usuarios." },
      { status: 500 }
    );
  }
}

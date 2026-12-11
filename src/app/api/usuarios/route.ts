
import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";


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

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Debes iniciar sesión para realizar esta operación." },
        { status: 401 }
      );
    }

    // 3. Verificar que sea administrador activo.
    const { data: perfil, error: perfilError } = await supabase
      .from("profiles")
      .select("rol, activo")
      .eq("id", user.id)
      .maybeSingle();

    if (
      perfilError ||
      !perfil ||
      !perfil.activo ||
      perfil.rol !== "administrador"
    ) {
      return NextResponse.json(
        { error: "No tienes permisos para crear usuarios." },
        { status: 403 }
      );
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
      });

    if (creacionError || !nuevoUsuario.user) {
      return NextResponse.json(
        {
          error: creacionError?.message ?? "No se pudo crear la cuenta.",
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

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Debes iniciar sesión." },
        { status: 401 }
      );
    }

    // 2. Comprobar que sea administrador activo.
    const { data: perfil, error: perfilError } = await supabase
      .from("profiles")
      .select("rol, activo")
      .eq("id", user.id)
      .maybeSingle();

    if (
      perfilError ||
      !perfil ||
      !perfil.activo ||
      perfil.rol !== "administrador"
    ) {
      return NextResponse.json(
        { error: "No tienes permisos para consultar los usuarios." },
        { status: 403 }
      );
    }

    // 3. Consultar los perfiles.
    const admin = createAdminClient();

    const { data: perfiles, error: perfilesError } = await admin
      .from("profiles")
      .select("id, nombre, rol, activo, created_at, updated_at")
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

    // 5. Relacionar cada perfil con su correo.
    const usuarios = (perfiles ?? []).map((perfil) => {
      const usuarioAuth = usuariosAuth.users.find(
        (usuario) => usuario.id === perfil.id
      );

      return {
        ...perfil,
        email: usuarioAuth?.email ?? "",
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

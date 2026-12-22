
import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { mensajeErrorAuth } from "@/lib/mensajes-password";
import {
  estaCaducada,
  MENSAJE_CADUCADA,
  SIN_VIGENCIA,
} from "@/lib/password-temporal";

const passwordSchema = z.object({
  password: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres.")
    .max(72, "La contraseña no puede superar los 72 caracteres."),
});

export async function POST(request: Request) {
  try {
    // 1. Validar la contraseña recibida.
    const body = await request.json();
    const validacion = passwordSchema.safeParse(body);

    if (!validacion.success) {
      return NextResponse.json(
        {
          error:
            validacion.error.issues[0]?.message ??
            "La contraseña no es válida.",
        },
        { status: 400 }
      );
    }

    const { password } = validacion.data;

    // 2. Verificar la sesión.
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Tu sesión no es válida. Inicia sesión nuevamente." },
        { status: 401 }
      );
    }

    // 3. Comprobar que el usuario esté activo
    // y tenga pendiente el cambio de contraseña.
    const { data: perfil, error: perfilError } = await supabase
      .from("profiles")
      .select("activo, debe_cambiar_password")
      .eq("id", user.id)
      .maybeSingle();

    if (perfilError || !perfil || !perfil.activo) {
      return NextResponse.json(
        { error: "No se pudo verificar tu perfil." },
        { status: 403 }
      );
    }

    if (!perfil.debe_cambiar_password) {
      return NextResponse.json(
        { error: "No tienes pendiente un cambio de contraseña." },
        { status: 400 }
      );
    }

    // Entró a tiempo pero dejó la pantalla abierta hasta que caducó.
    if (estaCaducada(user.app_metadata)) {
      await supabase.auth.signOut({ scope: "local" });

      return NextResponse.json({ error: MENSAJE_CADUCADA }, { status: 403 });
    }

    // 4. Cambiar la contraseña en Supabase Auth.
    const { error: cambioError } = await supabase.auth.updateUser({
      password,
    });

    if (cambioError) {
      console.error("Error cambiando la contraseña:", cambioError.message);

      return NextResponse.json(
        {
          error: mensajeErrorAuth(
            cambioError,
            "No se pudo actualizar la contraseña. Inténtalo nuevamente."
          ),
        },
        { status: 400 }
      );
    }

    // 5. Marcar el cambio como completado.
    const { error: confirmacionError } = await supabase.rpc(
      "confirmar_cambio_password"
    );

    if (confirmacionError) {
      console.error(
        "Error confirmando cambio de contraseña:",
        confirmacionError.message
      );

      return NextResponse.json(
        {
          error:
            "La contraseña se actualizó, pero no se pudo completar la confirmación. Intenta nuevamente.",
        },
        { status: 500 }
      );
    }

    // 6. Quitar la caducidad. Si falla no importa: solo se revisa mientras
    //    el cambio esté pendiente, y ya no lo está.
    const { error: vigenciaError } =
      await createAdminClient().auth.admin.updateUserById(user.id, {
        app_metadata: SIN_VIGENCIA,
      });

    if (vigenciaError) {
      console.error("Error quitando la caducidad:", vigenciaError.message);
    }

    return NextResponse.json({
      mensaje: "Contraseña actualizada correctamente.",
    });
  } catch (error) {
    console.error("Error al cambiar contraseña:", error);

    return NextResponse.json(
      { error: "Ocurrió un error interno al cambiar la contraseña." },
      { status: 500 }
    );
  }
}

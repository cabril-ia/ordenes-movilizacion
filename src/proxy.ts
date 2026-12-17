
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error("Faltan las variables de entorno de Supabase.");
  }

  const supabase = createServerClient(
    supabaseUrl,
    supabaseKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });

          supabaseResponse = NextResponse.next({
            request,
          });

          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  // 1. Verificar la sesión.
  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims();

  const userClaims = claimsData?.claims;
  const pathname = request.nextUrl.pathname;

  if (claimsError || !userClaims?.sub) {
    // La ruta de inicio de sesión se usa justamente sin sesión.
    if (pathname === "/api/auth/login") {
      return supabaseResponse;
    }

    if (pathname !== "/login") {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    return supabaseResponse;
  }

  // 2. Consultar el estado del perfil.
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("activo, debe_cambiar_password")
    .eq("id", userClaims.sub)
    .maybeSingle();

  if (profileError || !profile || !profile.activo) {
    if (pathname !== "/login") {
      return NextResponse.redirect(
        new URL("/login?error=inactive", request.url)
      );
    }

    return supabaseResponse;
  }

  // 3. Obligar al cambio de contraseña.
  if (profile.debe_cambiar_password) {
    const rutasPermitidas = [
      "/cambiar-password",
      "/api/auth/cambiar-password",
    ];

    if (rutasPermitidas.includes(pathname)) {
      return supabaseResponse;
    }

    return NextResponse.redirect(
      new URL("/cambiar-password", request.url)
    );
  }

  // 4. Evitar que un usuario que ya cambió su contraseña
  // vuelva a la pantalla de cambio.
  if (pathname === "/cambiar-password") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // 5. Si ya inició sesión, no necesita volver al login.
  if (pathname === "/login") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

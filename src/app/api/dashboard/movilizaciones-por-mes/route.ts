
import { NextResponse, connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  await connection();

  try {
    const { searchParams } = new URL(request.url);

    const desde = searchParams.get("desde");
    const hasta = searchParams.get("hasta");

    const fechaValida = (fecha: string | null) => {
      if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
        return false;
      }

      const date = new Date(`${fecha}T00:00:00.000Z`);

      return !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === fecha;
    };

    if (
      !fechaValida(desde) ||
      !fechaValida(hasta) ||
      desde! > hasta!
    ) {
      return NextResponse.json(
        { error: "El período seleccionado no es válido." },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "No has iniciado sesión." },
        { status: 401 }
      );
    }

    const { data: perfil, error: perfilError } = await supabase
      .from("profiles")
      .select("id, rol, activo")
      .eq("id", user.id)
      .maybeSingle();

    if (
      perfilError ||
      !perfil ||
      !perfil.activo ||
      !["administrador", "operador"].includes(perfil.rol)
    ) {
      return NextResponse.json(
        { error: "No tienes permisos para consultar estas estadísticas." },
        { status: 403 }
      );
    }

    const { data, error } = await supabase.rpc(
      "obtener_movilizaciones_por_mes",
      {
        p_fecha_inicio: desde,
        p_fecha_fin: hasta,
      }
    );

    if (error) {
      console.error("Error al consultar movilizaciones por mes:", error);

      return NextResponse.json(
        { error: "No se pudieron consultar las estadísticas." },
        { status: 500 }
      );
    }

    const meses = Array.from({ length: 12 }, (_, indice) => {
      const mes = indice + 1;

      const registro = data?.find(
        (item: { mes: number; cantidad: number }) =>
          Number(item.mes) === mes
      );

      return {
        mes,
        cantidad: Number(registro?.cantidad ?? 0),
      };
    });

    return NextResponse.json(
      {
        desde,
        hasta,
        data: meses,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Error inesperado en estadísticas:", error);

    return NextResponse.json(
      { error: "Ocurrió un error inesperado." },
      { status: 500 }
    );
  }
}

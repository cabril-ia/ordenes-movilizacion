
import { NextResponse, connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

type VehiculoMasUtilizado = {
  vehiculo_id: string | null;
  placa: string;
  registro: string;
  marca: string | null;
  modelo: string | null;
  movilizaciones: number;
  kilometros: number | string;
};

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

      return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === fecha
      );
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

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("rol, activo")
      .eq("id", user.id)
      .maybeSingle();

    if (
      profileError ||
      !profile ||
      !profile.activo ||
      !["administrador", "operador"].includes(profile.rol)
    ) {
      return NextResponse.json(
        { error: "No tienes permisos para consultar el dashboard." },
        { status: 403 }
      );
    }

    const { data, error } = await supabase.rpc(
      "obtener_vehiculos_mas_utilizados",
      {
        p_fecha_inicio: desde,
        p_fecha_fin: hasta,
      }
    );

    if (error) {
      console.error("Error obteniendo vehículos más utilizados:", error);

      return NextResponse.json(
        { error: "No se pudo obtener el ranking de vehículos." },
        { status: 500 }
      );
    }

    const vehiculos = (data ?? []) as VehiculoMasUtilizado[];

    return NextResponse.json(
      {
        desde,
        hasta,
        data: vehiculos.map((vehiculo) => ({
          ...vehiculo,
          kilometros: Number(vehiculo.kilometros ?? 0),
        })),
      },
      {
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("Error en API de vehículos más utilizados:", error);

    return NextResponse.json(
      { error: "Ocurrió un error al consultar el ranking de vehículos." },
      { status: 500 }
    );
  }
}

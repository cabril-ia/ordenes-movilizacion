
import { NextResponse, connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { TODOS_LOS_ROLES, verificarPermiso } from "@/lib/permisos";

type FuncionarioMasSolicitudes = {
  funcionario_id: string | null;
  nombre: string;
  cargo: string | null;
  solicitudes: number | string;
  kilometros: number | string;
};

export async function GET(request: Request) {
  await connection();

  try {
    const supabase = await createClient();

    const permiso = await verificarPermiso(
      supabase,
      TODOS_LOS_ROLES,
      "No tienes permisos para consultar estas estadísticas."
    );

    if (!permiso.autorizado) {
      return permiso.respuesta;
    }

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

    const { data, error } = await supabase.rpc(
      "obtener_funcionarios_mas_solicitudes",
      {
        p_fecha_inicio: desde,
        p_fecha_fin: hasta,
      }
    );

    if (error) {
      console.error(
        "Error al obtener funcionarios más solicitantes:",
        error
      );

      return NextResponse.json(
        { error: "No se pudo obtener el ranking de funcionarios." },
        { status: 500 }
      );
    }

    const resultado = ((data ?? []) as FuncionarioMasSolicitudes[]).map(
      (item) => ({
        funcionario_id: item.funcionario_id,
        nombre: item.nombre,
        cargo: item.cargo,
        solicitudes: Number(item.solicitudes),
        kilometros: Number(item.kilometros),
      })
    );

    return NextResponse.json(
      {
        desde,
        hasta,
        data: resultado,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error(
      "Error inesperado en funcionarios más solicitantes:",
      error
    );

    return NextResponse.json(
      { error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}

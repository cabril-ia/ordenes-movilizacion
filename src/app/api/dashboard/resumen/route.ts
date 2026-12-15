
import { NextResponse, connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { TODOS_LOS_ROLES, verificarPermiso } from "@/lib/permisos";

export async function GET(request: Request) {
  await connection();

  try {
    const { searchParams } = new URL(request.url);

    const desde = searchParams.get("desde");
    const hasta = searchParams.get("hasta");

    const fechaValida = (fecha: string | null) =>
      !!fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha);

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

    const permiso = await verificarPermiso(
      supabase,
      TODOS_LOS_ROLES,
      "No tienes permisos para consultar el dashboard."
    );

    if (!permiso.autorizado) {
      return permiso.respuesta;
    }

    const { data, error } = await supabase.rpc(
      "obtener_resumen_dashboard",
      {
        p_fecha_inicio: desde,
        p_fecha_fin: hasta,
      }
    );

    if (error) {
      console.error("Error obteniendo resumen:", error);

      return NextResponse.json(
        { error: "No se pudo obtener el resumen del dashboard." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        data: data?.[0] ?? {
          ordenes_periodo: 0,
          kilometros_periodo: 0,
          ordenes_aprobadas: 0,
          ordenes_pendientes: 0,
        },
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Error en API dashboard:", error);

    return NextResponse.json(
      { error: "Ocurrió un error al consultar las estadísticas." },
      { status: 500 }
    );
  }
}

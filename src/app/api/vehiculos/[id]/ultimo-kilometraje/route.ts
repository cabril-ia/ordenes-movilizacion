import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { TODOS_LOS_ROLES, verificarPermiso } from "@/lib/permisos";

type Params = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, { params }: Params) {
  try {
    const { id } = await params;

    const supabase = await createClient();

    const permiso = await verificarPermiso(
      supabase,
      TODOS_LOS_ROLES,
      "No tienes permisos para consultar este kilometraje."
    );

    if (!permiso.autorizado) {
      return permiso.respuesta;
    }

    const url = new URL(request.url);
    const ordenId = url.searchParams.get("orden_id");

    const { data, error } = await supabase.rpc(
      "obtener_ultimo_kilometraje_vehiculo",
      {
        p_vehiculo_id: id,
        p_orden_id: ordenId || null,
      }
    );

    if (error) {
      console.error("Error al consultar último kilometraje:", error);

      return NextResponse.json(
        { error: "No se pudo consultar el último kilometraje." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        kilometraje: data !== null ? Number(data) : null,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Error inesperado al consultar kilometraje:", error);

    return NextResponse.json(
      { error: "Ocurrió un error inesperado." },
      { status: 500 }
    );
  }
}
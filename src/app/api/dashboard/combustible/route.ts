import { NextResponse, connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { traerTodo, traerTodoPorLotes } from "@/lib/supabase/traer-todo";
import { TODOS_LOS_ROLES, verificarPermiso } from "@/lib/permisos";
import { calcularCombustibleDisponible } from "@/lib/combustible-disponible";

// =====================================================
// DASHBOARD DE ÓRDENES DE COMBUSTIBLE
// =====================================================
// GET /api/dashboard/combustible?desde=AAAA-MM-DD&hasta=AAAA-MM-DD
//
// Criterios:
//   * Galones despachados = galones del ticket de las órdenes APROBADAS.
//   * Galones disponibles = tickets activos sin orden pendiente ni aprobada
//     (no depende del período, igual que el semáforo).

type OrdenFila = {
  id: string;
  fecha: string;
  estado: string;
  placa: string | null;
  marca: string | null;
  nombre_tipo_vehiculo: string | null;
  vehiculo_id: string | null;
  conductor_responsable_id: string | null;
  nombre_conductor_responsable: string | null;
  compra_combustible_id: string | null;
  compra: { numero_compra: string } | { numero_compra: string }[] | null;
  ticket: { cantidad_galones: number } | { cantidad_galones: number }[] | null;
};

function fechaValida(valor: string | null) {
  return !!valor && /^\d{4}-\d{2}-\d{2}$/.test(valor) && !Number.isNaN(Date.parse(valor));
}

function uno<T>(valor: T | T[] | null): T | null {
  return Array.isArray(valor) ? (valor[0] ?? null) : valor;
}

function redondear(valor: number) {
  return Math.round(valor * 100) / 100;
}

// Pide todas las filas por páginas (sin el límite de 1000) y lanza error si falla.
async function traerTodoOFallar<T>(
  consulta: Parameters<typeof traerTodo<T>>[0]
): Promise<T[]> {
  const { data, error } = await traerTodo<T>(consulta);
  if (error) throw new Error(error.message);
  return data;
}

export async function GET(request: Request) {
  await connection();

  try {
    const { searchParams } = new URL(request.url);
    const desde = searchParams.get("desde");
    const hasta = searchParams.get("hasta");
    // Para la comparación con el período anterior solo se necesita el resumen.
    const soloResumen = searchParams.get("solo") === "resumen";

    if (!fechaValida(desde) || !fechaValida(hasta) || desde! > hasta!) {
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

    const ordenes = await traerTodoOFallar<OrdenFila>((inicio, fin) =>
      supabase
        .from("ordenes_combustible")
        .select(`
          id,
          fecha,
          estado,
          placa,
          marca,
          nombre_tipo_vehiculo,
          vehiculo_id,
          conductor_responsable_id,
          nombre_conductor_responsable,
          compra_combustible_id,
          compra:compras_combustible ( numero_compra ),
          ticket:tickets_combustible ( cantidad_galones )
        `)
        .gte("fecha", desde!)
        .lte("fecha", hasta!)
        .order("id")
        .range(inicio, fin)
    );

    const galonesDe = (orden: OrdenFila) =>
      Number(uno(orden.ticket)?.cantidad_galones ?? 0);

    const aprobadas = ordenes.filter((o) => o.estado === "aprobada");

    const resumen = {
      ordenes_periodo: ordenes.length,
      ordenes_aprobadas: aprobadas.length,
      ordenes_pendientes: ordenes.filter((o) => o.estado === "pendiente").length,
      galones_despachados: redondear(
        aprobadas.reduce((total, o) => total + galonesDe(o), 0)
      ),
    };

    if (soloResumen) {
      return NextResponse.json(
        { data: { resumen } },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    // Por mes (año + mes, para rangos que cruzan de año)
    const porMes = new Map<string, { anio: number; mes: number; ordenes: number; galones: number }>();
    for (const orden of ordenes) {
      const [anio, mes] = orden.fecha.slice(0, 7).split("-").map(Number);
      const clave = `${anio}-${mes}`;
      const item = porMes.get(clave) ?? { anio, mes, ordenes: 0, galones: 0 };
      item.ordenes += 1;
      if (orden.estado === "aprobada") item.galones += galonesDe(orden);
      porMes.set(clave, item);
    }

    // Por estado
    const porEstado = new Map<string, number>();
    for (const orden of ordenes) {
      porEstado.set(orden.estado, (porEstado.get(orden.estado) ?? 0) + 1);
    }

    // Rankings (solo órdenes aprobadas = combustible realmente entregado)
    type Acumulado = { clave: string; titulo: string; detalle: string; ordenes: number; galones: number };

    function acumular(clave: (o: OrdenFila) => string, titulo: (o: OrdenFila) => string, detalle: (o: OrdenFila) => string) {
      const mapa = new Map<string, Acumulado>();
      for (const orden of aprobadas) {
        const k = clave(orden);
        const item = mapa.get(k) ?? { clave: k, titulo: titulo(orden), detalle: detalle(orden), ordenes: 0, galones: 0 };
        item.ordenes += 1;
        item.galones += galonesDe(orden);
        mapa.set(k, item);
      }
      return Array.from(mapa.values())
        .map((item) => ({ ...item, galones: redondear(item.galones) }))
        .sort((a, b) => b.galones - a.galones || b.ordenes - a.ordenes);
    }

    const vehiculos = acumular(
      (o) => o.vehiculo_id ?? `placa-${o.placa ?? ""}`,
      (o) => o.placa || "Sin placa",
      (o) => [o.nombre_tipo_vehiculo, o.marca].filter(Boolean).join(" · ") || "Sin tipo ni marca"
    );

    const conductores = acumular(
      (o) => o.conductor_responsable_id ?? `nombre-${o.nombre_conductor_responsable ?? ""}`,
      (o) => o.nombre_conductor_responsable || "Sin nombre",
      () => "Conductor responsable"
    );

    const comprasPeriodo = acumular(
      (o) => o.compra_combustible_id ?? "sin-compra",
      (o) => uno(o.compra)?.numero_compra || "Sin compra",
      () => ""
    );

    // Total de galones de cada compra (tickets activos), para mostrar "X de Y gal".
    const idsCompras = comprasPeriodo
      .map((c) => c.clave)
      .filter((id) => id !== "sin-compra");

    const totalesCompra = new Map<string, number>();
    if (idsCompras.length > 0) {
      const { data: ticketsCompras, error: errorTickets } = await traerTodoPorLotes<{
        compra_combustible_id: string;
        cantidad_galones: number;
      }>(idsCompras, (lote, inicio, fin) =>
        supabase
          .from("tickets_combustible")
          .select("compra_combustible_id, cantidad_galones")
          .in("compra_combustible_id", lote)
          .eq("activo", true)
          .order("id")
          .range(inicio, fin)
      );
      if (errorTickets) throw new Error(errorTickets.message);

      for (const t of ticketsCompras) {
        totalesCompra.set(
          t.compra_combustible_id,
          (totalesCompra.get(t.compra_combustible_id) ?? 0) + Number(t.cantidad_galones || 0)
        );
      }
    }

    const compras = comprasPeriodo.map((c) => ({
      ...c,
      detalle: totalesCompra.has(c.clave)
        ? `Total de la compra: ${redondear(totalesCompra.get(c.clave)!)} gal`
        : "",
    }));

    const disponibles = await calcularCombustibleDisponible(supabase);

    return NextResponse.json(
      {
        data: {
          resumen,
          disponibles,
          por_mes: Array.from(porMes.values())
            .map((m) => ({ ...m, galones: redondear(m.galones) }))
            .sort((a, b) => a.anio - b.anio || a.mes - b.mes),
          por_estado: Array.from(porEstado, ([estado, cantidad]) => ({ estado, cantidad })),
          vehiculos,
          conductores,
          compras,
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Error en dashboard de combustible:", error);

    return NextResponse.json(
      { error: "No se pudo obtener el dashboard de combustible." },
      { status: 500 }
    );
  }
}

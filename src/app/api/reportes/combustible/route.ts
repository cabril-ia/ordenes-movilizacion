import { NextResponse, connection } from "next/server";
import { z } from "zod";
import ExcelJS from "exceljs";
import { createClient } from "@/lib/supabase/server";

// =====================================================
// VALIDACIÓN DE FECHAS
// =====================================================

const reporteSchema = z
  .object({
    fechaDesde: z.string().date("La fecha inicial no es válida."),
    fechaHasta: z.string().date("La fecha final no es válida."),
  })
  .refine(
    (datos) => datos.fechaDesde <= datos.fechaHasta,
    {
      message: "La fecha inicial no puede ser posterior a la fecha final.",
      path: ["fechaDesde"],
    }
  );

// =====================================================
// GET: CONSULTAR ÓRDENES DE COMBUSTIBLE PARA REPORTES
// EXCLUSIVO ADMINISTRADOR
// =====================================================

export async function GET(request: Request) {
  await connection();

  try {
    const supabase = await createClient();

    // Verificar sesión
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

    // Verificar perfil y rol
    const { data: perfil, error: perfilError } = await supabase
      .from("profiles")
      .select("id, nombre, rol, activo")
      .eq("id", user.id)
      .maybeSingle();

    if (perfilError || !perfil || !perfil.activo) {
      return NextResponse.json(
        { error: "Usuario inactivo o perfil no disponible." },
        { status: 403 }
      );
    }

    if (perfil.rol !== "administrador") {
      return NextResponse.json(
        { error: "Solo el administrador puede consultar reportes." },
        { status: 403 }
      );
    }

    // Obtener fechas
    const { searchParams } = new URL(request.url);

    const validacion = reporteSchema.safeParse({
      fechaDesde: searchParams.get("fechaDesde"),
      fechaHasta: searchParams.get("fechaHasta"),
    });

    if (!validacion.success) {
      return NextResponse.json(
        {
          error: "Las fechas proporcionadas no son válidas.",
          detalles: validacion.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { fechaDesde, fechaHasta } = validacion.data;

    // Consultar todas las órdenes de combustible del período.
    // No se aplica ningún filtro por estado.
    const { data, error: consultaError } = await supabase
      .from("ordenes_combustible")
      .select(`
        id,
        numero_solicitud,
        fecha,
        tarjeta,
        nombre_conductor_responsable,
        nombre_conductor_tanqueo,
        placa,
        codigo_vehiculo_mtop,
        nombre_tipo_vehiculo,
        marca,
        kilometraje,
        galones_tanque,
        estado,
        motivo_rechazo,
        motivo_anulacion,
        aprobado_at,
        created_at,
        compra:compras_combustible (
          numero_compra
        ),
        ticket:tickets_combustible (
          numero_ticket,
          cantidad_galones
        )
      `)
      .gte("fecha", fechaDesde)
      .lte("fecha", fechaHasta)
      .order("fecha", { ascending: true })
      .order("numero_solicitud", { ascending: true });

    if (consultaError) {
      console.error("Error al consultar reporte de combustible:", consultaError);

      return NextResponse.json(
        { error: "No se pudieron consultar las órdenes de combustible del período." },
        { status: 500 }
      );
    }

    const ordenes = (data ?? []).map((orden) => {
      const compra = Array.isArray(orden.compra)
        ? orden.compra[0]
        : orden.compra;

      const ticket = Array.isArray(orden.ticket)
        ? orden.ticket[0]
        : orden.ticket;

      return {
        ...orden,
        numero_compra: compra?.numero_compra ?? "",
        numero_ticket: ticket?.numero_ticket ?? null,
        cantidad_galones: ticket?.cantidad_galones ?? 0,
      };
    });

    // Los galones de órdenes anuladas o rechazadas no se suman
    // como consumo; sí se listan en el detalle.
    const galonesConsumidos = ordenes
      .filter(
        (orden) => orden.estado !== "anulada" && orden.estado !== "rechazada"
      )
      .reduce((total, orden) => total + Number(orden.cantidad_galones || 0), 0);

    // =====================================================
    // EXPORTAR REPORTE A EXCEL
    // =====================================================

    if (searchParams.get("formato") === "excel") {
      const workbook = new ExcelJS.Workbook();

      workbook.creator = "Sistema de Órdenes de Movilización";
      workbook.created = new Date();
      workbook.subject = "Reporte de órdenes de combustible";
      workbook.title = "Reporte de combustible";

      // ---------------------------------------------------
      // HOJA 1: DETALLE DE ÓRDENES DE COMBUSTIBLE
      // ---------------------------------------------------

      const detalle = workbook.addWorksheet("Detalle de órdenes");

      detalle.mergeCells("A1:S1");
      detalle.getCell("A1").value = "MINISTERIO DE TRANSPORTE Y OBRAS PÚBLICAS";
      detalle.getCell("A1").font = {
        bold: true,
        size: 14,
        color: { argb: "FFFFFFFF" },
      };
      detalle.getCell("A1").alignment = { horizontal: "center" };
      detalle.getCell("A1").fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF0F766E" },
      };

      detalle.mergeCells("A2:S2");
      detalle.getCell("A2").value = "REPORTE DE ÓRDENES DE COMBUSTIBLE";
      detalle.getCell("A2").font = {
        bold: true,
        size: 12,
      };
      detalle.getCell("A2").alignment = { horizontal: "center" };

      detalle.mergeCells("A3:S3");
      detalle.getCell("A3").value =
        `Período: ${fechaDesde} al ${fechaHasta}`;
      detalle.getCell("A3").alignment = { horizontal: "center" };

      detalle.mergeCells("A4:S4");
      detalle.getCell("A4").value =
        `Generado por: ${perfil.nombre} | Total de órdenes: ${ordenes.length} | Galones consumidos: ${galonesConsumidos.toFixed(2)}`;
      detalle.getCell("A4").alignment = { horizontal: "center" };

      const columnas = [
        { header: "N.º solicitud", key: "numero_solicitud", width: 14 },
        { header: "N.º compra combustible", key: "numero_compra", width: 20 },
        { header: "N.º ticket", key: "numero_ticket", width: 14 },
        { header: "Fecha", key: "fecha", width: 14 },
        { header: "Tarjeta", key: "tarjeta", width: 14 },
        { header: "Conductor responsable", key: "nombre_conductor_responsable", width: 30 },
        { header: "Conductor tanqueo", key: "nombre_conductor_tanqueo", width: 30 },
        { header: "Placa", key: "placa", width: 14 },
        { header: "Código MTOP", key: "codigo_vehiculo_mtop", width: 16 },
        { header: "Tipo vehículo", key: "nombre_tipo_vehiculo", width: 18 },
        { header: "Marca", key: "marca", width: 16 },
        { header: "Kilometraje", key: "kilometraje", width: 14 },
        { header: "Galones", key: "cantidad_galones", width: 12 },
        { header: "Galones en tanque", key: "galones_tanque", width: 16 },
        { header: "Estado", key: "estado", width: 14 },
        { header: "Motivo rechazo", key: "motivo_rechazo", width: 30 },
        { header: "Motivo anulación", key: "motivo_anulacion", width: 30 },
        { header: "Fecha aprobación", key: "aprobado_at", width: 22 },
        { header: "Fecha creación", key: "created_at", width: 22 },
      ];

      detalle.columns = columnas;

      const filaEncabezados = detalle.getRow(5);

      filaEncabezados.values = columnas.map((columna) => columna.header);
      filaEncabezados.height = 30;

      filaEncabezados.eachCell((celda) => {
        celda.font = {
          bold: true,
          color: { argb: "FFFFFFFF" },
        };
        celda.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF115E59" },
        };
        celda.alignment = {
          horizontal: "center",
          vertical: "middle",
          wrapText: true,
        };
        celda.border = {
          bottom: { style: "thin", color: { argb: "FF0F766E" } },
        };
      });

      const coloresEstado: Record<string, string> = {
        aprobada: "FFD1FAE5",
        pendiente: "FFFEF3C7",
        rechazada: "FFFEE2E2",
        anulada: "FFE2E8F0",
      };

      for (const orden of ordenes) {
        const fila = detalle.addRow([
          orden.numero_solicitud,
          orden.numero_compra,
          orden.numero_ticket,
          orden.fecha,
          orden.tarjeta,
          orden.nombre_conductor_responsable,
          orden.nombre_conductor_tanqueo,
          orden.placa,
          orden.codigo_vehiculo_mtop,
          orden.nombre_tipo_vehiculo,
          orden.marca,
          Number(orden.kilometraje ?? 0),
          Number(orden.cantidad_galones ?? 0),
          Number(orden.galones_tanque ?? 0),
          orden.estado,
          orden.motivo_rechazo,
          orden.motivo_anulacion,
          orden.aprobado_at,
          orden.created_at,
        ]);

        fila.eachCell((celda) => {
          celda.alignment = {
            vertical: "middle",
            wrapText: true,
          };
          celda.border = {
            bottom: { style: "hair", color: { argb: "FFD1D5DB" } },
          };
        });

        fila.getCell(13).numFmt = "0.00";
        fila.getCell(14).numFmt = "0.00";

        const celdaEstado = fila.getCell(15);

        celdaEstado.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: {
            argb: coloresEstado[orden.estado] || "FFFFFFFF",
          },
        };
        celdaEstado.font = { bold: true };
      }

      detalle.autoFilter = {
        from: "A5",
        to: "S5",
      };

      detalle.views = [{ state: "frozen", ySplit: 5 }];

      // ---------------------------------------------------
      // HOJA 2: RESUMEN
      // ---------------------------------------------------

      const resumen = workbook.addWorksheet("Resumen");

      resumen.mergeCells("A1:C1");
      resumen.getCell("A1").value = "RESUMEN DEL REPORTE";
      resumen.getCell("A1").font = {
        bold: true,
        size: 14,
        color: { argb: "FFFFFFFF" },
      };
      resumen.getCell("A1").alignment = { horizontal: "center" };
      resumen.getCell("A1").fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF0F766E" },
      };

      resumen.addRow([]);
      resumen.addRow(["Período", `${fechaDesde} al ${fechaHasta}`]);
      resumen.addRow(["Total de órdenes", ordenes.length]);
      resumen.addRow([
        "Galones consumidos (sin rechazadas ni anuladas)",
        Number(galonesConsumidos.toFixed(2)),
      ]);
      resumen.addRow([]);

      // Conteo por estado
      const filaEstados = resumen.addRow(["Estado", "Cantidad", "Galones"]);

      for (const estado of ["pendiente", "aprobada", "rechazada", "anulada"]) {
        const delEstado = ordenes.filter((orden) => orden.estado === estado);

        resumen.addRow([
          estado.charAt(0).toUpperCase() + estado.slice(1),
          delEstado.length,
          Number(
            delEstado
              .reduce((total, orden) => total + Number(orden.cantidad_galones || 0), 0)
              .toFixed(2)
          ),
        ]);
      }

      resumen.addRow([]);

      // Consumo por vehículo (sin rechazadas ni anuladas)
      const filaVehiculos = resumen.addRow(["Vehículo (placa)", "Órdenes", "Galones"]);

      const porVehiculo = new Map<string, { ordenes: number; galones: number }>();

      for (const orden of ordenes) {
        if (orden.estado === "anulada" || orden.estado === "rechazada") continue;

        const placa = orden.placa || "Sin placa";
        const actual = porVehiculo.get(placa) ?? { ordenes: 0, galones: 0 };

        actual.ordenes += 1;
        actual.galones += Number(orden.cantidad_galones || 0);
        porVehiculo.set(placa, actual);
      }

      [...porVehiculo.entries()]
        .sort((a, b) => b[1].galones - a[1].galones)
        .forEach(([placa, valores]) => {
          resumen.addRow([
            placa,
            valores.ordenes,
            Number(valores.galones.toFixed(2)),
          ]);
        });

      for (const fila of [filaEstados, filaVehiculos]) {
        fila.font = { bold: true, color: { argb: "FFFFFFFF" } };
        fila.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF115E59" },
        };
      }

      resumen.getColumn(1).width = 45;
      resumen.getColumn(2).width = 25;
      resumen.getColumn(3).width = 15;

      // ---------------------------------------------------
      // HOJA 3: INFORMACIÓN DEL REPORTE
      // ---------------------------------------------------

      const informacion = workbook.addWorksheet("Información");

      informacion.addRows([
        ["INFORMACIÓN DEL REPORTE"],
        ["Institución", "Ministerio de Transporte y Obras Públicas"],
        ["Reporte", "Órdenes de combustible"],
        ["Fecha desde", fechaDesde],
        ["Fecha hasta", fechaHasta],
        ["Total de órdenes", ordenes.length],
        ["Galones consumidos", Number(galonesConsumidos.toFixed(2))],
        ["Generado por", perfil.nombre],
        ["Fecha de generación", new Date().toLocaleString("es-EC")],
        ["Criterio de inclusión", "Todas las órdenes, sin filtro de estado"],
      ]);

      informacion.getColumn(1).width = 28;
      informacion.getColumn(2).width = 55;
      informacion.getRow(1).font = { bold: true, size: 14 };

      // ---------------------------------------------------
      // GENERAR ARCHIVO
      // ---------------------------------------------------

      const archivo = await workbook.xlsx.writeBuffer();

      const nombreArchivo =
        `reporte_combustible_${fechaDesde}_${fechaHasta}.xlsx`;

      return new NextResponse(new Uint8Array(archivo), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${nombreArchivo}"`,
          "Cache-Control": "no-store",
        },
      });
    }

    // =====================================================
    // RESPUESTA JSON NORMAL
    // =====================================================

    return NextResponse.json(
      {
        data: ordenes,
        total: ordenes.length,
        galonesConsumidos: Number(galonesConsumidos.toFixed(2)),
        fechaDesde,
        fechaHasta,
        generadoPor: perfil.nombre,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Error inesperado en reporte de combustible:", error);

    return NextResponse.json(
      { error: "Ocurrió un error inesperado al generar el reporte." },
      { status: 500 }
    );
  }
}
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
// GET: CONSULTAR ÓRDENES PARA REPORTES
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

    // Consultar todas las órdenes del período.
    // No se aplica ningún filtro por estado.
    const { data, error: consultaError } = await supabase
      .from("ordenes_movilizacion")
      .select(`
        id,
        numero_orden,
        fecha,
        tarjeta,
        unidad_administrativa,
        funcionario_id,
        nombre_funcionario,
        cargo_funcionario,
        cedula_conductor,
        nombre_conductor,
        puesto_conductor,
        placa_vehiculo,
        registro_vehiculo,
        hora_salida,
        hora_llegada,
        kilometraje_salida,
        kilometraje_llegada,
        destino,
        nombre_ruta,
        kilometros_ruta,
        observaciones,
        estado,
        creado_por,
        aprobado_por,
        aprobado_at,
        motivo_rechazo,
        motivo_anulacion,
        created_at,
        updated_at
      `)
      .gte("fecha", fechaDesde)
      .lte("fecha", fechaHasta)
      .order("fecha", { ascending: true })
      .order("numero_orden", { ascending: true });

    if (consultaError) {
      console.error("Error al consultar reporte:", consultaError);

      return NextResponse.json(
        { error: "No se pudieron consultar las órdenes del período." },
        { status: 500 }
      );
    }

    // =====================================================
    // EXPORTAR REPORTE A EXCEL
    // =====================================================

    if (searchParams.get("formato") === "excel") {
      const ordenes = data ?? [];

      const workbook = new ExcelJS.Workbook();

      workbook.creator = "Sistema de Órdenes de Movilización";
      workbook.created = new Date();
      workbook.subject = "Reporte de órdenes de movilización";
      workbook.title = "Reporte de movilización";

      // ---------------------------------------------------
      // HOJA 1: DETALLE DE ÓRDENES
      // ---------------------------------------------------

      const detalle = workbook.addWorksheet("Detalle de órdenes");

      detalle.mergeCells("A1:X1");
      detalle.getCell("A1").value = "MINISTERIO DE INFRAESTRUCTURA Y TECNOLOGÍA";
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

      detalle.mergeCells("A2:X2");
      detalle.getCell("A2").value = "REPORTE DE ÓRDENES DE MOVILIZACIÓN";
      detalle.getCell("A2").font = {
        bold: true,
        size: 12,
      };
      detalle.getCell("A2").alignment = { horizontal: "center" };

      detalle.mergeCells("A3:X3");
      detalle.getCell("A3").value =
        `Período: ${fechaDesde} al ${fechaHasta}`;
      detalle.getCell("A3").alignment = { horizontal: "center" };

      detalle.mergeCells("A4:X4");
      detalle.getCell("A4").value =
        `Generado por: ${perfil.nombre} | Total de órdenes: ${ordenes.length}`;
      detalle.getCell("A4").alignment = { horizontal: "center" };

      const columnas = [
        { header: "N.º orden", key: "numero_orden", width: 18 },
        { header: "Fecha", key: "fecha", width: 14 },
        { header: "Tarjeta", key: "tarjeta", width: 16 },
        { header: "Unidad administrativa", key: "unidad_administrativa", width: 35 },
        { header: "Nombre del solicitante", key: "nombre_funcionario", width: 30 },
        { header: "Cargo del solicitante", key: "cargo_funcionario", width: 25 },
        { header: "Cédula conductor", key: "cedula_conductor", width: 18 },
        { header: "Conductor", key: "nombre_conductor", width: 30 },
        { header: "Puesto", key: "puesto_conductor", width: 22 },
        { header: "Placa", key: "placa_vehiculo", width: 15 },
        { header: "Registro vehículo", key: "registro_vehiculo", width: 20 },
        { header: "Hora salida", key: "hora_salida", width: 15 },
        { header: "Hora llegada", key: "hora_llegada", width: 15 },
        { header: "KM salida", key: "kilometraje_salida", width: 14 },
        { header: "KM llegada", key: "kilometraje_llegada", width: 14 },
        { header: "Destino", key: "destino", width: 30 },
        { header: "Ruta", key: "nombre_ruta", width: 25 },
        { header: "KM ruta", key: "kilometros_ruta", width: 14 },
        { header: "Observaciones", key: "observaciones", width: 35 },
        { header: "Estado", key: "estado", width: 16 },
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

      for (const orden of ordenes) {
        const fila = detalle.addRow([
          orden.numero_orden,
          orden.fecha,
          orden.tarjeta,
          orden.unidad_administrativa,
          orden.nombre_funcionario,
          orden.cargo_funcionario,
          orden.cedula_conductor,
          orden.nombre_conductor,
          orden.puesto_conductor,
          orden.placa_vehiculo,
          orden.registro_vehiculo,
          orden.hora_salida,
          orden.hora_llegada,
          orden.kilometraje_salida,
          orden.kilometraje_llegada,
          orden.destino,
          orden.nombre_ruta,
          orden.kilometros_ruta,
          orden.observaciones,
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

        const celdaEstado = fila.getCell(20);

        const coloresEstado: Record<string, string> = {
          aprobada: "FFD1FAE5",
          pendiente: "FFFEF3C7",
          rechazada: "FFFEE2E2",
          anulada: "FFE2E8F0",
          borrador: "FFF3F4F6",
        };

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
        to: "X5",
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
      resumen.addRow([]);

      resumen.addRow(["Estado", "Cantidad"]);

      const conteoEstados = [
        "borrador",
        "pendiente",
        "aprobada",
        "rechazada",
        "anulada",
      ];

      for (const estado of conteoEstados) {
        resumen.addRow([
          estado.charAt(0).toUpperCase() + estado.slice(1),
          ordenes.filter((orden) => orden.estado === estado).length,
        ]);
      }

      resumen.getRow(6).font = { bold: true, color: { argb: "FFFFFFFF" } };
      resumen.getRow(6).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF115E59" },
      };

      resumen.getColumn(1).width = 25;
      resumen.getColumn(2).width = 35;

      // ---------------------------------------------------
      // HOJA 3: INFORMACIÓN DEL REPORTE
      // ---------------------------------------------------

      const informacion = workbook.addWorksheet("Información");

      informacion.addRows([
        ["INFORMACIÓN DEL REPORTE"],
        ["Institución", "Ministerio de Infraestructura y Tecnología"],
        ["Reporte", "Órdenes de movilización"],
        ["Fecha desde", fechaDesde],
        ["Fecha hasta", fechaHasta],
        ["Total de órdenes", ordenes.length],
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
        `reporte_ordenes_${fechaDesde}_${fechaHasta}.xlsx`;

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
        data: data ?? [],
        total: data?.length ?? 0,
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
    console.error("Error inesperado en reportes:", error);

    return NextResponse.json(
      { error: "Ocurrió un error inesperado al generar el reporte." },
      { status: 500 }
    );
  }
}
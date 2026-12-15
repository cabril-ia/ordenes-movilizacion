"use client";

import React, { useRef, useState } from "react";
import {
  sincronizarExcelTickets,
  type RespuestaSincronizacionExcel,
  type EstadoFilaSincronizacion,
} from "@/lib/sincronizar-excel-tickets";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  FileSpreadsheet,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Download,
} from "lucide-react";
import {
  descargarPlantillaSincronizacion,
  type TicketPlantilla,
} from "@/lib/plantillas-excel-tickets";

interface SincronizarTicketsExcelProps {
  compraId: string;
  numeroCompra: string;
  // Tickets activos actuales: se usan para la plantilla descargable.
  tickets: TicketPlantilla[];
  onSyncSuccess?: () => void;
}

const COLOR_ESTADO: Record<EstadoFilaSincronizacion, string> = {
  CREADO: "border-emerald-200 bg-emerald-50 text-emerald-700",
  ACTUALIZADO: "border-sky-200 bg-sky-50 text-sky-700",
  "SIN CAMBIOS": "border-slate-200 bg-slate-50 text-slate-600",
  PENDIENTE: "border-amber-200 bg-amber-50 text-amber-700",
  ERROR: "border-red-200 bg-red-50 text-red-700",
};

export function SincronizarTicketsExcel({
  compraId,
  numeroCompra,
  tickets,
  onSyncSuccess,
}: SincronizarTicketsExcelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [cargando, setCargando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [reporte, setReporte] = useState<RespuestaSincronizacionExcel | null>(
    null
  );
  const [nombreArchivo, setNombreArchivo] = useState<string | null>(null);

  const handleSeleccionArchivo = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;

    setCargando(true);
    setErrorGeneral(null);
    setReporte(null);
    setNombreArchivo(archivo.name);

    try {
      const resultado = await sincronizarExcelTickets(
        archivo,
        compraId,
        numeroCompra
      );
      setReporte(resultado);

      if (resultado.ok && onSyncSuccess) {
        onSyncSuccess();
      }
    } catch (err) {
      setErrorGeneral(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al procesar el archivo Excel."
      );
    } finally {
      setCargando(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  };

  return (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-teal-600" />
            <CardTitle className="text-base font-semibold">
              Agregar / actualizar tickets desde Excel
            </CardTitle>
          </div>
          <Badge variant="outline" className="text-xs font-normal">
            Columnas: Número ticket · Galones (Número compra opcional)
          </Badge>
        </div>
        <CardDescription>
          Crea los tickets nuevos de la compra {numeroCompra} y actualiza los
          galones de los que ya existen. Los tickets reservados o utilizados no
          se pueden cambiar, y los que no estén en el archivo no se tocan. Si
          una fila tiene error, no se guarda ningún cambio.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleSeleccionArchivo}
            disabled={cargando}
            className="hidden"
          />

          <Button
            type="button"
            variant="outline"
            disabled={cargando}
            onClick={() => inputRef.current?.click()}
            className="gap-2"
          >
            {cargando ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Procesando Excel...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                Seleccionar Excel
              </>
            )}
          </Button>

          <Button
            type="button"
            variant="ghost"
            disabled={cargando}
            onClick={() => descargarPlantillaSincronizacion(numeroCompra, tickets)}
            className="gap-2 text-slate-600"
          >
            <Download className="h-4 w-4" />
            Descargar tickets actuales
          </Button>

          {nombreArchivo && (
            <span className="max-w-xs truncate text-sm text-slate-600">
              Archivo: <strong>{nombreArchivo}</strong>
            </span>
          )}
        </div>

        {errorGeneral && (
          <div className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <div>
              <p className="font-medium">No se pudo procesar el archivo</p>
              <p className="mt-0.5">{errorGeneral}</p>
            </div>
          </div>
        )}

        {reporte && (
          <div className="space-y-3">
            {reporte.ok ? (
              <div className="flex items-start gap-2.5 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <div>
                  <p className="font-medium">Archivo procesado correctamente</p>
                  <p className="mt-0.5">
                    {reporte.creados} creado(s) · {reporte.actualizados}{" "}
                    actualizado(s) · {reporte.sinCambios} sin cambios.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div>
                  <p className="font-medium">
                    Se encontraron {reporte.errores.length} problema(s): no se
                    aplicaron cambios
                  </p>
                  <p className="mt-0.5 text-xs text-amber-800">
                    Corrige las filas marcadas como ERROR y vuelve a subir el
                    archivo.
                  </p>
                </div>
              </div>
            )}

            <div className="max-h-72 overflow-y-auto rounded border border-slate-200 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 border-b bg-slate-50 text-slate-700">
                  <tr>
                    <th className="px-2.5 py-1.5 font-semibold">Fila</th>
                    <th className="px-2.5 py-1.5 font-semibold">Ticket</th>
                    <th className="px-2.5 py-1.5 font-semibold">Estado</th>
                    <th className="px-2.5 py-1.5 font-semibold">Detalle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reporte.resultados.map((item) => (
                    <tr
                      key={`${item.fila_numero}-${item.numero_ticket}`}
                      className={item.estado === "ERROR" ? "bg-red-50/50" : ""}
                    >
                      <td className="px-2.5 py-1.5 font-mono">
                        {item.fila_numero}
                      </td>
                      <td className="px-2.5 py-1.5 font-mono">
                        {item.numero_ticket || "—"}
                      </td>
                      <td className="px-2.5 py-1.5">
                        <span
                          className={`inline-block whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                            COLOR_ESTADO[item.estado] ?? COLOR_ESTADO.PENDIENTE
                          }`}
                        >
                          {item.estado}
                        </span>
                      </td>
                      <td className="px-2.5 py-1.5 text-slate-700">
                        {item.mensaje}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

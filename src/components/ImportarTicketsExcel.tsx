'use client';

import React, { useRef, useState } from 'react';
import {
  importarExcelTickets,
  type RespuestaImportacionExcel,
} from '@/lib/importar-excel-tickets';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { FileSpreadsheet, Upload, CheckCircle2, AlertCircle, Loader2, Download } from 'lucide-react';
import { descargarPlantillaImportacion } from '@/lib/plantillas-excel-tickets';

interface ImportarTicketsExcelProps {
  onImportSuccess?: () => void;
}

export function ImportarTicketsExcel({ onImportSuccess }: ImportarTicketsExcelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [cargando, setCargando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [reporte, setReporte] = useState<RespuestaImportacionExcel | null>(null);
  const [nombreArchivo, setNombreArchivo] = useState<string | null>(null);

  const handleSeleccionArchivo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;

    setCargando(true);
    setErrorGeneral(null);
    setReporte(null);
    setNombreArchivo(archivo.name);

    try {
      const resultado = await importarExcelTickets(archivo);
      setReporte(resultado);

      if (resultado.ok && onImportSuccess) {
        onImportSuccess();
      }
    } catch (err) {
      const mensaje =
        err instanceof Error ? err.message : 'Ocurrió un error al procesar el archivo Excel.';
      setErrorGeneral(mensaje);
    } finally {
      setCargando(false);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  return (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
            <CardTitle className="text-base font-semibold">
              Importar tickets de combustible desde Excel
            </CardTitle>
          </div>
          <Badge variant="outline" className="text-xs font-normal">
            Columnas: Número compra · Número ticket · Galones (opcional)
          </Badge>
        </div>
        <CardDescription>
          Valida las columnas obligatorias, rechaza tickets repetidos en el archivo o ya registrados y
          guarda el lote completo.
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
                Seleccionar archivo Excel
              </>
            )}
          </Button>

          <Button
            type="button"
            variant="ghost"
            disabled={cargando}
            onClick={descargarPlantillaImportacion}
            className="gap-2 text-slate-600"
          >
            <Download className="h-4 w-4" />
            Descargar plantilla
          </Button>

          {nombreArchivo && (
            <span className="text-sm text-slate-600 truncate max-w-xs">
              Archivo: <strong>{nombreArchivo}</strong>
            </span>
          )}
        </div>

        {errorGeneral && (
          <div className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-red-600" />
            <div>
              <p className="font-medium">No se pudo importar el archivo</p>
              <p className="mt-0.5">{errorGeneral}</p>
            </div>
          </div>
        )}

        {reporte && (
          <div className="space-y-3">
            {reporte.ok ? (
              <div className="flex items-start gap-2.5 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-emerald-600" />
                <div>
                  <p className="font-medium">Importación completada con éxito</p>
                  <p className="mt-0.5">
                    Se importaron {reporte.resultados.length} ticket(s) correctamente.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-amber-600" />
                  <div>
                    <p className="font-medium">
                      Se encontraron {reporte.errores.length} problema(s) — no se importó el lote
                    </p>
                    <p className="text-xs text-amber-800 mt-0.5">
                      Corrige las filas marcadas como ERROR y vuelve a subir el archivo.
                    </p>
                  </div>
                </div>

                <div className="max-h-60 overflow-y-auto rounded border border-amber-200 bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b bg-slate-50 text-slate-700">
                      <tr>
                        <th className="px-2.5 py-1.5 font-semibold">Fila</th>
                        <th className="px-2.5 py-1.5 font-semibold">Compra</th>
                        <th className="px-2.5 py-1.5 font-semibold">Ticket</th>
                        <th className="px-2.5 py-1.5 font-semibold">Estado</th>
                        <th className="px-2.5 py-1.5 font-semibold">Detalle</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {reporte.resultados.map((item) => (
                        <tr
                          key={`${item.fila_numero}-${item.numero_ticket}-${item.estado}`}
                          className={item.estado === 'ERROR' ? 'bg-red-50/50' : ''}
                        >
                          <td className="px-2.5 py-1.5 font-mono">{item.fila_numero}</td>
                          <td className="px-2.5 py-1.5 font-mono">{item.numero_compra || '—'}</td>
                          <td className="px-2.5 py-1.5 font-mono">{item.numero_ticket || '—'}</td>
                          <td className="px-2.5 py-1.5">
                            <Badge
                              variant={item.estado === 'ERROR' ? 'destructive' : 'secondary'}
                              className="text-[10px]"
                            >
                              {item.estado}
                            </Badge>
                          </td>
                          <td className="px-2.5 py-1.5 text-slate-700">{item.mensaje}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
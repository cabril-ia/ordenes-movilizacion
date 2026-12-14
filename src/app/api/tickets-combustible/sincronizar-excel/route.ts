import { procesarSincronizacionExcel } from "@/lib/tickets-excel-servidor";

// Agrega tickets nuevos y actualiza los existentes de una compra desde Excel.
// Solo administradores.
export async function POST(request: Request) {
  return procesarSincronizacionExcel(request);
}

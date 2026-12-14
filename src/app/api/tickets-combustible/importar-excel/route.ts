import { procesarSolicitudExcel } from "@/lib/tickets-excel-servidor";

// Importa tickets desde Excel. Solo administradores.
export async function POST(request: Request) {
  return procesarSolicitudExcel(request, "importar_tickets_combustible");
}

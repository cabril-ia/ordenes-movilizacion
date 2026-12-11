// =====================================================
// AVISOS DE VENCIMIENTO (licencias y matrículas)
// =====================================================
// Cambia aquí cuántos días antes se avisa que algo está "por vencer".

export const DIAS_AVISO_VENCIMIENTO = 30;

export type EstadoVigencia = "vencida" | "por_vencer" | "vigente" | "sin_fecha";

// Recibe una fecha "AAAA-MM-DD" y devuelve su estado y los días restantes.
export function obtenerEstadoVigencia(fecha: string | null | undefined): {
  estado: EstadoVigencia;
  dias: number | null;
} {
  if (!fecha) return { estado: "sin_fecha", dias: null };

  const [anio, mes, dia] = fecha.slice(0, 10).split("-").map(Number);
  if (!anio || !mes || !dia) return { estado: "sin_fecha", dias: null };

  const vence = new Date(anio, mes - 1, dia);
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  const dias = Math.round((vence.getTime() - hoy.getTime()) / 86_400_000);

  if (dias < 0) return { estado: "vencida", dias };
  if (dias <= DIAS_AVISO_VENCIMIENTO) return { estado: "por_vencer", dias };
  return { estado: "vigente", dias };
}

// =====================================================
// AVISOS DENTRO DE LA APP (campana de la barra superior)
// =====================================================

export type NivelAviso = "alerta" | "advertencia" | "info";

export type Aviso = {
  id: string;
  nivel: NivelAviso;
  titulo: string;
  detalle: string;
  href: string;
};

export const ORDEN_NIVEL: Record<NivelAviso, number> = {
  alerta: 0,
  advertencia: 1,
  info: 2,
};

export function plural(cantidad: number, singular: string, pluralTexto: string) {
  return `${cantidad} ${cantidad === 1 ? singular : pluralTexto}`;
}

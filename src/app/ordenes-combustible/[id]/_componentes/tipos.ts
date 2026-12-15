

// =====================================================
// TIPOS
// =====================================================

export type EstadoOrden =
  | "pendiente"
  | "aprobada"
  | "rechazada"
  | "anulada";

export type OrdenCombustible = {
  id: string;
  numero_solicitud: number | string;
  numero_compra: string;
  numero_ticket: string;

  conductor_responsable_id: string;
  nombre_conductor_responsable: string;

  conductor_tanqueo_id: string;
  nombre_conductor_tanqueo: string;

  vehiculo_id: string;
  codigo_vehiculo_mtop: string;
  tipo_vehiculo_id: string | null;
  nombre_tipo_vehiculo: string | null;
  marca: string | null;
  placa: string;

  kilometraje: number | string;
  cantidad_galones: number | string;
  tarjeta: string;
  galones_tanque: number | string;

  fecha: string;
  created_by: string;
  created_at: string;
  updated_at: string;

  estado: EstadoOrden;
  aprobado_por: string | null;
  aprobado_at: string | null;
  motivo_rechazo: string | null;
  motivo_anulacion: string | null;
};

export type MovimientoHistorial = {
  id: string;
  orden_combustible_id: string;
  usuario_id: string;
  decision: string;
  comentario: string | null;
  created_at: string;
  profiles?: {
    nombre: string | null;
  } | null;
};

export type Accion = "aprobar" | "rechazar" | "anular" | "reenviar";

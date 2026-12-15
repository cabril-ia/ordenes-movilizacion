

// =====================================================
// TIPOS
// =====================================================

export type EstadoOrden =
  | "pendiente"
  | "aprobada"
  | "rechazada"
  | "anulada";

export type Orden = {
  id: string;
  numero_orden: number;
  tarjeta: string | null;
  fecha: string;
  unidad_administrativa: string;
  cedula_conductor: string;
  nombre_conductor: string;
  puesto_conductor: string;
  placa_vehiculo: string;
  registro_vehiculo: string;
  funcionario_id: string | null;
  nombre_funcionario: string | null;
  cargo_funcionario: string | null;
  hora_salida: string;
  hora_llegada: string | null;
  kilometraje_salida: number;
  kilometraje_llegada: number | null;
  destino: string;
  observaciones: string | null;
  estado: EstadoOrden;
  creado_por: string;
  aprobado_por: string | null;
  aprobado_at: string | null;
  motivo_rechazo: string | null;
  motivo_anulacion: string | null;
  created_at: string;
  updated_at: string;
};

export type RegistroHistorial = {
  id: string;
  usuario_id: string;
  decision: string;
  comentario: string | null;
  created_at: string;
  nombre_usuario: string;
};

export type RespuestaDetalle = {
  data: {
    orden: Orden;
    historial: RegistroHistorial[];
  };
};

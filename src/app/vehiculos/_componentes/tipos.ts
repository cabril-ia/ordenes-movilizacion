

export type TipoVehiculo = {
  id: string;
  nombre: string;
};

export type Conductor = {
  id: string;
  cedula: string;
  nombre: string;
  activo: boolean;
};

export type Vehiculo = {
  id: string;
  placa: string;
  registro: string;
  anio_fabricacion: number | null;
  modelo: string | null;
  marca: string | null;
  color: string | null;
  vigencia_matricula: string | null;
  tipo_vehiculo_id: string | null;
  conductor_responsable_id: string | null;
  tipos_vehiculo: {
    id: string;
    nombre: string;
  } | null;
  conductor_responsable: {
    id: string;
    cedula: string;
    nombre: string;
    activo: boolean;
  } | null;
  activo: boolean;
  created_at: string;
  updated_at: string;
};

export type FormularioVehiculo = {
  placa: string;
  registro: string;
  anio_fabricacion: string;
  modelo: string;
  marca: string;
  color: string;
  vigencia_matricula: string;
  tipo_vehiculo_id: string;
  conductor_responsable_id: string;
};

export const formularioInicial: FormularioVehiculo = {
  placa: "",
  registro: "",
  anio_fabricacion: "",
  modelo: "",
  marca: "",
  color: "",
  vigencia_matricula: "",
  tipo_vehiculo_id: "",
  conductor_responsable_id: "",
};



/* ------------------------------------------------------------------ */
/* Tipos                                                              */
/* ------------------------------------------------------------------ */

export type ResumenDashboard = {
  ordenes_periodo: number;
  kilometros_periodo: number;
  ordenes_aprobadas: number;
  ordenes_pendientes: number;
};

export type MovilizacionMes = { mes: number; cantidad: number };
export type KilometrosMes = { mes: number; kilometros: number };

export type VehiculoMasUtilizado = {
  vehiculo_id: string | null;
  placa: string;
  registro: string;
  marca: string | null;
  modelo: string | null;
  movilizaciones: number;
  kilometros: number;
};

export type ConductorMasUtilizado = {
  identificador: string;
  cedula: string | null;
  nombre: string | null;
  puesto: string | null;
  movilizaciones: number;
  kilometros: number;
};

export type RutaMasUtilizada = {
  ruta_id: string | null;
  nombre_ruta: string;
  movilizaciones: number;
  kilometros: number;
};

export type OrdenPorEstado = { estado: string; cantidad: number };

export type FuncionarioMasSolicitudes = {
  funcionario_id: string | null;
  nombre: string;
  cargo: string | null;
  solicitudes: number;
  kilometros: number;
};

export type ResumenCombustible = {
  ordenes_periodo: number;
  ordenes_aprobadas: number;
  ordenes_pendientes: number;
  galones_despachados: number;
};

export type RankingCombustible = {
  clave: string;
  titulo: string;
  detalle: string;
  ordenes: number;
  galones: number;
};

export type DashboardCombustible = {
  resumen: ResumenCombustible;
  disponibles?: { galones_disponibles: number; tickets_disponibles: number };
  por_mes?: { anio: number; mes: number; ordenes: number; galones: number }[];
  por_estado?: OrdenPorEstado[];
  vehiculos?: RankingCombustible[];
  conductores?: RankingCombustible[];
  compras?: RankingCombustible[];
};

export type TipoDashboard = "movilizacion" | "combustible";

export type Filtro = { desde: string; hasta: string };

export type Periodo = {
  tipo: "anual" | "mensual" | "fechas";
  anio: number;
  mes: number;
  desde: string;
  hasta: string;
};

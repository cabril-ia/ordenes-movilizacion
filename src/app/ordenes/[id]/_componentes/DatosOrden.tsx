import {
  CalendarDays,
  UserRound,
  CarFront,
  Clock3,
  MapPin,
  Building2,
  Gauge,
  Truck,
} from "lucide-react";
import { type Orden } from "./tipos";
import { formatoFecha, formatoHora, formatoKilometraje } from "./utilidades";

// Columna izquierda del detalle: datos generales, solicitante, conductor, vehículo y movilización.

type Props = {
  orden: Orden;
};

export default function DatosOrden({ orden }: Props) {
  return (
    <>
      {/* INFORMACIÓN GENERAL */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
          <CalendarDays size={17} className="text-teal-700" />
          <h2 className="text-sm font-semibold text-slate-900">
            Información general
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <p className="text-[11px] font-medium uppercase text-slate-400">
              Número de orden
            </p>
            <p className="text-sm font-bold text-slate-900">
              N.º {orden.numero_orden}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium uppercase text-slate-400">
              Tarjeta
            </p>
            <p className="text-sm font-bold text-slate-900">
              {orden.tarjeta || "—"}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium uppercase text-slate-400">
              Fecha
            </p>
            <p className="text-sm font-semibold text-slate-800">
              {formatoFecha(orden.fecha)}
            </p>
          </div>

          <div className="sm:col-span-3">
            <p className="text-[11px] font-medium uppercase text-slate-400">
              Unidad administrativa
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-slate-800">
              <Building2 size={15} className="shrink-0 text-slate-400" />
              {orden.unidad_administrativa}
            </p>
          </div>
        </div>
      </section>

      {/* SOLICITANTE, CONDUCTOR Y VEHÍCULO EN GRILLA COMPACTA */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* FUNCIONARIO SOLICITANTE */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
            <UserRound size={17} className="text-teal-700" />
            <h2 className="text-sm font-semibold text-slate-900">
              Funcionario solicitante
            </h2>
          </div>

          <div className="space-y-2.5 text-sm">
            <div>
              <p className="text-[11px] font-medium uppercase text-slate-400">
                Nombre del solicitante
              </p>
              <p className="font-semibold text-slate-800">
                {orden.nombre_funcionario || "No registrado"}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium uppercase text-slate-400">
                Cargo del solicitante
              </p>
              <p className="text-slate-700">
                {orden.cargo_funcionario || "No registrado"}
              </p>
            </div>
          </div>
        </section>

        {/* VEHÍCULO */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
            <CarFront size={17} className="text-teal-700" />
            <h2 className="text-sm font-semibold text-slate-900">
              Información del vehículo
            </h2>
          </div>

          <div className="space-y-2.5 text-sm">
            <div>
              <p className="text-[11px] font-medium uppercase text-slate-400">
                Placa
              </p>
              <p className="font-bold text-slate-900">
                {orden.placa_vehiculo}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium uppercase text-slate-400">
                Registro
              </p>
              <p className="text-slate-700">
                {orden.registro_vehiculo}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* CONDUCTOR */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
          <UserRound size={17} className="text-teal-700" />
          <h2 className="text-sm font-semibold text-slate-900">
            Información del conductor
          </h2>
        </div>

        <div className="grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <p className="text-[11px] font-medium uppercase text-slate-400">
              Nombre completo
            </p>
            <p className="font-semibold text-slate-800">
              {orden.nombre_conductor}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium uppercase text-slate-400">
              Cédula
            </p>
            <p className="text-slate-700">{orden.cedula_conductor}</p>
          </div>

          <div>
            <p className="text-[11px] font-medium uppercase text-slate-400">
              Cargo
            </p>
            <p className="text-slate-700">{orden.puesto_conductor}</p>
          </div>
        </div>
      </section>

      {/* DATOS DE MOVILIZACIÓN */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
          <Truck size={17} className="text-teal-700" />
          <h2 className="text-sm font-semibold text-slate-900">
            Datos de movilización
          </h2>
        </div>

        <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-[11px] font-medium uppercase text-slate-400">
              Hora de salida
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-slate-800">
              <Clock3 size={14} className="text-slate-400" />
              {formatoHora(orden.hora_salida)}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium uppercase text-slate-400">
              Hora de llegada
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-slate-800">
              <Clock3 size={14} className="text-slate-400" />
              {formatoHora(orden.hora_llegada)}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium uppercase text-slate-400">
              Kilometraje salida
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-slate-800">
              <Gauge size={14} className="text-slate-400" />
              {formatoKilometraje(orden.kilometraje_salida)}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium uppercase text-slate-400">
              Kilometraje llegada
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-slate-800">
              <Gauge size={14} className="text-slate-400" />
              {formatoKilometraje(orden.kilometraje_llegada)}
            </p>
          </div>

          <div className="sm:col-span-2 lg:col-span-4">
            <p className="text-[11px] font-medium uppercase text-slate-400">
              Destino
            </p>
            <p className="mt-0.5 flex items-start gap-1.5 font-semibold text-slate-800">
              <MapPin
                size={15}
                className="mt-0.5 shrink-0 text-teal-700"
              />
              {orden.destino}
            </p>
          </div>

          {orden.observaciones && (
            <div className="sm:col-span-2 lg:col-span-4">
              <p className="text-[11px] font-medium uppercase text-slate-400">
                Observaciones
              </p>
              <p className="mt-0.5 whitespace-pre-wrap text-xs text-slate-700">
                {orden.observaciones}
              </p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

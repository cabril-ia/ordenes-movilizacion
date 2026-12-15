import { Fuel, CalendarDays, CarFront, UserRound, Gauge } from "lucide-react";
import { type OrdenCombustible } from "./tipos";
import { formatoFecha, formatoNumero } from "./utilidades";

// Columna izquierda del detalle: datos de la orden de combustible.

type Props = {
  orden: OrdenCombustible;
};

export default function DatosOrdenCombustible({ orden }: Props) {
  return (
    <>
      <div className="space-y-4 lg:col-span-8">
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
                N.º de solicitud
              </p>
              <p className="text-sm font-bold text-slate-900">
                {orden.numero_solicitud}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium uppercase text-slate-400">
                N.º de compra de combustible
              </p>
              <p className="text-sm font-bold text-slate-900">
                {orden.numero_compra || "—"}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium uppercase text-slate-400">
                N.º de ticket
              </p>
              <p className="text-sm font-bold text-slate-900">
                {orden.numero_ticket || "—"}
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

            <div>
              <p className="text-[11px] font-medium uppercase text-slate-400">
                Tarjeta
              </p>
              <p className="text-sm font-bold text-slate-900">
                {orden.tarjeta || "—"}
              </p>
            </div>
          </div>
        </section>

        {/* CONDUCTORES Y VEHÍCULO EN GRILLA COMPACTA */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* CONDUCTORES */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
              <UserRound size={17} className="text-teal-700" />
              <h2 className="text-sm font-semibold text-slate-900">
                Información de conductores
              </h2>
            </div>

            <div className="space-y-2.5 text-sm">
              <div>
                <p className="text-[11px] font-medium uppercase text-slate-400">
                  Conductor responsable del vehículo
                </p>
                <p className="font-semibold text-slate-800">
                  {orden.nombre_conductor_responsable}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-medium uppercase text-slate-400">
                  Conductor de tanqueo del vehículo
                </p>
                <p className="font-semibold text-slate-800">
                  {orden.nombre_conductor_tanqueo}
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

            <div className="grid grid-cols-2 gap-2.5 text-sm">
              <div>
                <p className="text-[11px] font-medium uppercase text-slate-400">
                  Placa
                </p>
                <p className="font-bold text-slate-900">{orden.placa}</p>
              </div>

              <div>
                <p className="text-[11px] font-medium uppercase text-slate-400">
                  Código MTOP
                </p>
                <p className="text-slate-700">
                  {orden.codigo_vehiculo_mtop}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-medium uppercase text-slate-400">
                  Tipo de vehículo
                </p>
                <p className="text-slate-700">
                  {orden.nombre_tipo_vehiculo || "—"}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-medium uppercase text-slate-400">
                  Marca
                </p>
                <p className="text-slate-700">{orden.marca || "—"}</p>
              </div>
            </div>
          </section>
        </div>

        {/* COMBUSTIBLE */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
            <Fuel size={17} className="text-teal-700" />
            <h2 className="text-sm font-semibold text-slate-900">
              Información del combustible
            </h2>
          </div>

          <div className="grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <p className="text-[11px] font-medium uppercase text-slate-400">
                Kilometraje
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-slate-800">
                <Gauge size={14} className="text-slate-400" />
                {formatoNumero(orden.kilometraje)} km
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium uppercase text-slate-400">
                Cantidad suministrada
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-slate-800">
                <Fuel size={14} className="text-slate-400" />
                {formatoNumero(orden.cantidad_galones)} gal
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium uppercase text-slate-400">
                Galones en el tanque
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 font-semibold text-slate-800">
                <Fuel size={14} className="text-slate-400" />
                {formatoNumero(orden.galones_tanque)} gal
              </p>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

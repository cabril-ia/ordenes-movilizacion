import { EtiquetaVigencia } from "@/components/AvisoVigencia";
import {
  Search,
  RefreshCw,
  Pencil,
  Power,
  CarFront,
  Loader2,
} from "lucide-react";
import { type Vehiculo } from "./tipos";
import type { Dispatch, SetStateAction } from "react";

// Listado de vehículos con búsqueda, filtro por estado y acciones.

type Props = {
  vehiculosFiltrados: Vehiculo[];
  totalVehiculos: number;
  vehiculosActivos: number;
  vehiculosInactivos: number;
  busqueda: string;
  setBusqueda: Dispatch<SetStateAction<string>>;
  filtroEstado: "activos" | "inactivos" | "todos";
  setFiltroEstado: Dispatch<SetStateAction<"activos" | "inactivos" | "todos">>;
  cargando: boolean;
  cargandoConductores: boolean;
  cargarVehiculos: () => Promise<void>;
  cargarTiposVehiculo: () => Promise<void>;
  cargarConductores: () => Promise<void>;
  abrirEdicion: (vehiculo: Vehiculo) => void;
  cambiarEstado: (vehiculo: Vehiculo) => Promise<void>;
  cambiandoEstado: string | null;
  claseAccion: string;
  formatoFecha: (fecha: string) => string;
};

export default function TablaVehiculos({
  vehiculosFiltrados,
  totalVehiculos,
  vehiculosActivos,
  vehiculosInactivos,
  busqueda,
  setBusqueda,
  filtroEstado,
  setFiltroEstado,
  cargando,
  cargandoConductores,
  cargarVehiculos,
  cargarTiposVehiculo,
  cargarConductores,
  abrirEdicion,
  cambiarEstado,
  cambiandoEstado,
  claseAccion,
  formatoFecha,
}: Props) {
  return (
    <>
      {/* LISTADO */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-slate-900">
                Vehículos registrados
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Consulta y administra los vehículos registrados.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                void cargarVehiculos();
                void cargarTiposVehiculo();
                void cargarConductores();
              }}
              disabled={cargando || cargandoConductores}
              className="btn btn-secundario"
            >
              <RefreshCw
                size={16}
                className={cargando || cargandoConductores ? "animate-spin" : ""}
              />
              Actualizar
            </button>
          </div>

          <div className="relative mt-5">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por placa, registro, tipo, marca, modelo, color, conductor o cédula..."
              className="campo w-full pl-10 pr-4"
            />
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {[
              { valor: "activos", etiqueta: "Activos", total: vehiculosActivos },
              { valor: "inactivos", etiqueta: "Inactivos", total: vehiculosInactivos },
              { valor: "todos", etiqueta: "Todos", total: totalVehiculos },
            ].map((opcion) => {
              const activo = filtroEstado === opcion.valor;

              return (
                <button
                  key={opcion.valor}
                  type="button"
                  onClick={() => setFiltroEstado(opcion.valor as "activos" | "inactivos" | "todos")}
                  aria-pressed={activo}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
                    activo
                      ? "bg-teal-700 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {opcion.etiqueta}
                  <span
                    className={`rounded-full px-1.5 text-xs ${
                      activo
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {opcion.total}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {cargando ? (
          <div className="flex flex-col items-center justify-center py-16 text-slate-500">
            <Loader2 size={30} className="animate-spin text-teal-600" />
            <p className="mt-3 text-sm">Cargando vehículos...</p>
          </div>
        ) : vehiculosFiltrados.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <CarFront size={25} />
            </div>
            <h3 className="mt-4 font-semibold text-slate-800">
              No se encontraron vehículos
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {busqueda || filtroEstado !== "todos"
                ? "Prueba con otra búsqueda o cambia el filtro."
                : "Todavía no hay vehículos registrados."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="tabla min-w-200">
                <thead>
                  <tr>
                    <th>Vehículo</th>
                    <th>Conductor responsable</th>
                    <th>Registro</th>
                    <th>Vigencia matrícula</th>
                    <th>Fecha de registro</th>
                    <th className="text-right">Acciones</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {vehiculosFiltrados.map((vehiculo) => (
                    <tr
                      key={vehiculo.id}
                      className="transition hover:bg-slate-50/70"
                    >
                      {/* VEHÍCULO */}
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                            <CarFront size={19} />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800">
                              {vehiculo.placa}
                            </p>
                            <p className="text-xs text-slate-400">
                              {[
                                vehiculo.tipos_vehiculo?.nombre,
                                [vehiculo.marca, vehiculo.modelo]
                                  .filter(Boolean)
                                  .join(" "),
                              ]
                                .filter(Boolean)
                                .join(" · ") || "Sin marca ni modelo"}
                            </p>
                            <p className="text-xs text-slate-400">
                              {[vehiculo.anio_fabricacion, vehiculo.color]
                                .filter(Boolean)
                                .join(" · ") || "Sin detalles adicionales"}
                            </p>
                            <span
                              className={`badge mt-1 px-2 py-0.5 font-medium ${
                                vehiculo.activo
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {vehiculo.activo ? "Activo" : "Inactivo"}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* CONDUCTOR RESPONSABLE */}
                      <td className="px-4 py-3">
                        {vehiculo.conductor_responsable ? (
                          <div>
                            <p className="font-medium text-slate-800">
                              {vehiculo.conductor_responsable.nombre}
                            </p>
                            <p className="text-xs text-slate-500">
                              {vehiculo.conductor_responsable.cedula}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-amber-600">
                            Sin asignar
                          </span>
                        )}
                      </td>

                      {/* REGISTRO */}
                      <td className="font-medium text-slate-700">
                        {vehiculo.registro}
                      </td>

                      {/* MATRÍCULA */}
                      <td className="text-slate-600">
                        {vehiculo.vigencia_matricula ? (
                          formatoFecha(vehiculo.vigencia_matricula)
                        ) : (
                          <span className="text-slate-400">No registrada</span>
                        )}
                        {vehiculo.activo && (
                          <div>
                            <EtiquetaVigencia fecha={vehiculo.vigencia_matricula} />
                          </div>
                        )}
                      </td>

                      {/* FECHA DE REGISTRO */}
                      <td className="text-slate-600">
                        {formatoFecha(vehiculo.created_at)}
                      </td>

                      {/* ACCIONES */}
                      <td>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => abrirEdicion(vehiculo)}
                            title="Editar vehículo"
                            className={claseAccion}
                          >
                            <Pencil size={16} />
                          </button>

                          <button
                            type="button"
                            onClick={() => void cambiarEstado(vehiculo)}
                            disabled={cambiandoEstado === vehiculo.id}
                            title={vehiculo.activo ? "Desactivar vehículo" : "Activar vehículo"}
                            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-50 ${
                              vehiculo.activo
                                ? "border-slate-200 text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                            }`}
                          >
                            {cambiandoEstado === vehiculo.id ? (
                              <Loader2 size={16} className="animate-spin" />
                            ) : (
                              <Power size={16} />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col gap-1 border-t border-slate-100 px-6 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
              <span>
                Mostrando {vehiculosFiltrados.length} de {totalVehiculos} vehículos
              </span>
              <span>Los vehículos inactivos se conservan en el sistema.</span>
            </div>
          </>
        )}
      </section>
    </>
  );
}

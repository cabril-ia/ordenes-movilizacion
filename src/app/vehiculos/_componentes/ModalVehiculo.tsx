import { CarFront, XCircle, X, Loader2, Hash, FileText } from "lucide-react";
import {
  type TipoVehiculo,
  type Conductor,
  type Vehiculo,
  type FormularioVehiculo,
} from "./tipos";
import type { Dispatch, FormEvent, SetStateAction } from "react";

// Formulario para registrar o editar un vehículo.

type Props = {
  modalAbierto: boolean;
  vehiculoSeleccionado: Vehiculo | null;
  formulario: FormularioVehiculo;
  setFormulario: Dispatch<SetStateAction<FormularioVehiculo>>;
  tiposVehiculo: TipoVehiculo[];
  conductoresDisponibles: Conductor[];
  cargandoConductores: boolean;
  guardando: boolean;
  error: string;
  cerrarModal: () => void;
  guardarVehiculo: (e: FormEvent<HTMLFormElement>) => Promise<void>;
};

export default function ModalVehiculo({
  modalAbierto,
  vehiculoSeleccionado,
  formulario,
  setFormulario,
  tiposVehiculo,
  conductoresDisponibles,
  cargandoConductores,
  guardando,
  error,
  cerrarModal,
  guardarVehiculo,
}: Props) {
  return (
    <>
      {/* Modal de registro y edición */}
      {modalAbierto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) cerrarModal();
          }}
        >
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex shrink-0 items-start justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <CarFront size={20} />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {vehiculoSeleccionado
                      ? "Editar vehículo"
                      : "Registrar vehículo"}
                  </h2>
                  <p className="text-sm text-slate-500">
                    Completa la información del vehículo institucional.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={cerrarModal}
                disabled={guardando}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={guardarVehiculo}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
                {error && (
                  <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <XCircle size={18} className="shrink-0" />
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Placa del vehículo
                    </label>
                    <div className="relative">
                      <Hash
                        size={17}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                      />
                      <input
                        type="text"
                        required
                        maxLength={15}
                        value={formulario.placa}
                        onChange={(e) =>
                          setFormulario((prev) => ({
                            ...prev,
                            placa: e.target.value.toUpperCase(),
                          }))
                        }
                        placeholder="Ej. ABC-1234"
                        className="campo w-full pl-10 pr-3 uppercase placeholder:normal-case"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Número de registro
                    </label>
                    <div className="relative">
                      <FileText
                        size={17}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                      />
                      <input
                        type="text"
                        required
                        maxLength={20}
                        value={formulario.registro}
                        onChange={(e) =>
                          setFormulario((prev) => ({
                            ...prev,
                            registro: e.target.value,
                          }))
                        }
                        placeholder="Ej. 001-2026"
                        className="campo w-full pl-10 pr-3"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Tipo de vehículo
                    </label>

                    <select
                      value={formulario.tipo_vehiculo_id}
                      onChange={(e) =>
                        setFormulario({
                          ...formulario,
                          tipo_vehiculo_id: e.target.value,
                        })
                      }
                      className="campo w-full"
                    >
                      <option value="">Sin especificar</option>

                      {tiposVehiculo.map((tipo) => (
                        <option key={tipo.id} value={tipo.id}>
                          {tipo.nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Conductor responsable
                    </label>

                    <select
                      required
                      value={formulario.conductor_responsable_id}
                      onChange={(e) =>
                        setFormulario((prev) => ({
                          ...prev,
                          conductor_responsable_id: e.target.value,
                        }))
                      }
                      disabled={cargandoConductores}
                      className="campo w-full"
                    >
                      <option value="">
                        {cargandoConductores
                          ? "Cargando conductores..."
                          : "Selecciona un conductor"}
                      </option>

                      {conductoresDisponibles.map((conductor) => (
                        <option key={conductor.id} value={conductor.id}>
                          {conductor.nombre} ({conductor.cedula})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Año de fabricación
                    </label>
                    <input
                      type="number"
                      min="1900"
                      max={new Date().getFullYear() + 1}
                      value={formulario.anio_fabricacion}
                      onChange={(e) =>
                        setFormulario((prev) => ({
                          ...prev,
                          anio_fabricacion: e.target.value,
                        }))
                      }
                      placeholder="Ej. 2022"
                      className="campo w-full"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Marca
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={formulario.marca}
                      onChange={(e) =>
                        setFormulario((prev) => ({
                          ...prev,
                          marca: e.target.value,
                        }))
                      }
                      placeholder="Ej. Toyota"
                      className="campo w-full"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Modelo
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={formulario.modelo}
                      onChange={(e) =>
                        setFormulario((prev) => ({
                          ...prev,
                          modelo: e.target.value,
                        }))
                      }
                      placeholder="Ej. Hilux"
                      className="campo w-full"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Color
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      value={formulario.color}
                      onChange={(e) =>
                        setFormulario((prev) => ({
                          ...prev,
                          color: e.target.value,
                        }))
                      }
                      placeholder="Ej. Blanco"
                      className="campo w-full"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Vigencia de matrícula
                    </label>
                    <input
                      type="date"
                      value={formulario.vigencia_matricula}
                      onChange={(e) =>
                        setFormulario((prev) => ({
                          ...prev,
                          vigencia_matricula: e.target.value,
                        }))
                      }
                      className="campo w-full"
                    />
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={cerrarModal}
                  disabled={guardando}
                  className="btn btn-secundario"
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={guardando}
                  className="btn btn-primario"
                >
                  {guardando && (
                    <Loader2 size={17} className="animate-spin" />
                  )}
                  {guardando
                    ? "Guardando..."
                    : vehiculoSeleccionado
                      ? "Guardar cambios"
                      : "Registrar vehículo"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

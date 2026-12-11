"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import { EtiquetaVigencia, ResumenVencimientos } from "@/components/AvisoVigencia";
import { useConfirmar } from "@/components/ConfirmDialog";
import { createClient } from "@/lib/supabase/client";
import {
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Power,
  CarFront,
  CheckCircle2,
  XCircle,
  X,
  Loader2,
  Hash,
  FileText,
} from "lucide-react";

type TipoVehiculo = {
  id: string;
  nombre: string;
};

type Conductor = {
  id: string;
  cedula: string;
  nombre: string;
  activo: boolean;
};

type Vehiculo = {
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

type FormularioVehiculo = {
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

const formularioInicial: FormularioVehiculo = {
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

export default function VehiculosPage() {
  const router = useRouter();
  const [verificandoAcceso, setVerificandoAcceso] = useState(true);

  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [tiposVehiculo, setTiposVehiculo] = useState<TipoVehiculo[]>([]);
  const [conductores, setConductores] = useState<Conductor[]>([]);
  const [cargandoConductores, setCargandoConductores] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<
    "activos" | "inactivos" | "todos"
  >("activos");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [cambiandoEstado, setCambiandoEstado] = useState<string | null>(null);

  const [modalAbierto, setModalAbierto] = useState(false);
  const [vehiculoSeleccionado, setVehiculoSeleccionado] =
    useState<Vehiculo | null>(null);

  const [formulario, setFormulario] =
    useState<FormularioVehiculo>(formularioInicial);

  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  const cargarVehiculos = useCallback(async () => {
    setCargando(true);
    setError("");

    try {
      const respuesta = await fetch("/api/vehiculos", {
        cache: "no-store",
      });

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudieron cargar los vehículos.");
      }

      setVehiculos(datos);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al cargar los vehículos."
      );
    } finally {
      setCargando(false);
    }
  }, []);

  const cargarTiposVehiculo = useCallback(async () => {
    const supabase = createClient();

    const { data, error } = await supabase
      .from("tipos_vehiculo")
      .select("id, nombre")
      .eq("activo", true)
      .order("nombre", { ascending: true });

    if (error) {
      console.error("Error al cargar tipos de vehículo:", error);
      return;
    }

    setTiposVehiculo(data ?? []);
  }, []);

  const cargarConductores = useCallback(async () => {
    setCargandoConductores(true);

    const supabase = createClient();

    const { data, error } = await supabase
      .from("conductores")
      .select("id, cedula, nombre, activo")
      .eq("activo", true)
      .order("nombre", { ascending: true });

    if (error) {
      console.error("Error al cargar conductores:", error);
      setConductores([]);
    } else {
      setConductores(data ?? []);
    }

    setCargandoConductores(false);
  }, []);

  useEffect(() => {
    async function verificarAcceso() {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("rol, activo")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError || !profile || !profile.activo) {
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      if (profile.rol !== "administrador") {
        router.replace("/");
        return;
      }

      setVerificandoAcceso(false);
      await cargarVehiculos();
      await cargarTiposVehiculo();
      await cargarConductores();
    }

    void verificarAcceso();
  }, [router, cargarVehiculos, cargarTiposVehiculo, cargarConductores]);

  const conductoresDisponibles = useMemo(() => {
    return conductores.filter((conductor) => {
      const vehiculoAsignado = vehiculos.find(
        (vehiculo) =>
          vehiculo.conductor_responsable_id === conductor.id
      );

      return (
        !vehiculoAsignado ||
        vehiculoAsignado.id === vehiculoSeleccionado?.id
      );
    });
  }, [conductores, vehiculos, vehiculoSeleccionado]);

  const vehiculosFiltrados = useMemo(() => {
    const termino = busqueda.toLowerCase().trim();

    return vehiculos.filter((vehiculo) => {
      const coincideEstado =
        filtroEstado === "todos" ||
        (filtroEstado === "activos" ? vehiculo.activo : !vehiculo.activo);

      if (!coincideEstado) return false;
      if (!termino) return true;

      return (
        [
          vehiculo.placa,
          vehiculo.registro,
          vehiculo.marca || "",
          vehiculo.modelo || "",
          vehiculo.color || "",
          vehiculo.tipos_vehiculo?.nombre || "",
          vehiculo.anio_fabricacion?.toString() || "",
        ].some((valor) => valor.toLowerCase().includes(termino)) ||
        (vehiculo.conductor_responsable?.nombre ?? "")
          .toLowerCase()
          .includes(termino) ||
        (vehiculo.conductor_responsable?.cedula ?? "")
          .toLowerCase()
          .includes(termino)
      );
    });
  }, [vehiculos, busqueda, filtroEstado]);

  const totalVehiculos = vehiculos.length;
  const vehiculosActivos = vehiculos.filter((v) => v.activo).length;
  const vehiculosInactivos = totalVehiculos - vehiculosActivos;

  function abrirNuevo() {
    setVehiculoSeleccionado(null);
    setFormulario(formularioInicial);
    setError("");
    setMensaje("");
    setModalAbierto(true);
  }

  function abrirEdicion(vehiculo: Vehiculo) {
    setVehiculoSeleccionado(vehiculo);
    setFormulario({
      placa: vehiculo.placa,
      registro: vehiculo.registro,
      anio_fabricacion: vehiculo.anio_fabricacion?.toString() || "",
      modelo: vehiculo.modelo || "",
      marca: vehiculo.marca || "",
      color: vehiculo.color || "",
      vigencia_matricula: vehiculo.vigencia_matricula || "",
      tipo_vehiculo_id: vehiculo.tipo_vehiculo_id || "",
      conductor_responsable_id: vehiculo.conductor_responsable_id ?? "",
    });
    setError("");
    setMensaje("");
    setModalAbierto(true);
  }

  function cerrarModal() {
    if (guardando) return;

    setModalAbierto(false);
    setVehiculoSeleccionado(null);
    setFormulario(formularioInicial);
    setError("");
  }

  async function guardarVehiculo(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setMensaje("");

    const placa = formulario.placa.trim().toUpperCase();
    const registro = formulario.registro.trim();
    const anioFabricacion = formulario.anio_fabricacion.trim();
    const modelo = formulario.modelo.trim();
    const marca = formulario.marca.trim();
    const color = formulario.color.trim();
    const vigenciaMatricula = formulario.vigencia_matricula;
    const tipoVehiculoId = formulario.tipo_vehiculo_id || null;

    if (placa.length < 3 || placa.length > 15) {
      setError("La placa debe tener entre 3 y 15 caracteres.");
      return;
    }

    if (registro.length < 1 || registro.length > 20) {
      setError("El registro debe tener entre 1 y 20 caracteres.");
      return;
    }

    if (!formulario.conductor_responsable_id) {
      setError("Debes seleccionar un conductor responsable.");
      return;
    }

    if (anioFabricacion) {
      const anio = Number(anioFabricacion);

      if (
        !Number.isInteger(anio) ||
        anio < 1900 ||
        anio > new Date().getFullYear() + 1
      ) {
        setError("El año de fabricación no es válido.");
        return;
      }
    }

    setGuardando(true);

    try {
      const esEdicion = Boolean(vehiculoSeleccionado);

      const respuesta = await fetch(
        esEdicion
          ? `/api/vehiculos/${vehiculoSeleccionado!.id}`
          : "/api/vehiculos",
        {
          method: esEdicion ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            placa,
            registro,
            anio_fabricacion: anioFabricacion ? Number(anioFabricacion) : null,
            modelo: modelo || null,
            marca: marca || null,
            color: color || null,
            vigencia_matricula: vigenciaMatricula || null,
            tipo_vehiculo_id: tipoVehiculoId,
            conductor_responsable_id: formulario.conductor_responsable_id,
          }),
        }
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo guardar el vehículo.");
      }

      setModalAbierto(false);
      setVehiculoSeleccionado(null);
      setFormulario(formularioInicial);
      setMensaje(
        esEdicion
          ? "Vehículo actualizado correctamente."
          : "Vehículo registrado correctamente."
      );

      await cargarVehiculos();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al guardar el vehículo."
      );
    } finally {
      setGuardando(false);
    }
  }

  const pedirConfirmacion = useConfirmar();

  async function cambiarEstado(vehiculo: Vehiculo) {
    const accion = vehiculo.activo ? "desactivar" : "activar";

    const confirmado = await pedirConfirmacion(
      `¿Estás seguro de ${accion} el vehículo ${vehiculo.placa}?`
    );

    if (!confirmado) return;

    setCambiandoEstado(vehiculo.id);
    setError("");
    setMensaje("");

    try {
      const respuesta = await fetch(`/api/vehiculos/${vehiculo.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ activo: !vehiculo.activo }),
      });

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo cambiar el estado.");
      }

      setMensaje(
        vehiculo.activo
          ? "Vehículo desactivado correctamente."
          : "Vehículo activado correctamente."
      );

      await cargarVehiculos();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al cambiar el estado."
      );
    } finally {
      setCambiandoEstado(null);
    }
  }

  const formatoFecha = (fecha: string) =>
    new Intl.DateTimeFormat("es-EC", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(new Date(fecha));

  if (verificandoAcceso) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-teal-600 border-t-transparent" />
          <p className="text-sm font-medium text-slate-500">
            Verificando permisos...
          </p>
        </div>
      </div>
    );
  }

  const resumen = [
    {
      titulo: "Total de vehículos",
      valor: totalVehiculos,
      icono: CarFront,
      color: "text-teal-600",
    },
    {
      titulo: "Vehículos activos",
      valor: vehiculosActivos,
      icono: CheckCircle2,
      color: "text-emerald-600",
    },
    {
      titulo: "Vehículos inactivos",
      valor: vehiculosInactivos,
      icono: XCircle,
      color: "text-slate-400",
    },
  ];

  const claseAccion =
    "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700";

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <Breadcrumbs />

        {/* ENCABEZADO */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
              <CarFront size={25} />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Vehículos
              </h1>
              <p className="text-sm text-slate-500">
                Administra el registro de vehículos institucionales.
              </p>
            </div>
          </div>

          <button onClick={abrirNuevo} className="btn btn-primario">
            <Plus size={18} />
            Nuevo vehículo
          </button>
        </div>

        {/* MENSAJES */}
        {error && !modalAbierto && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <div className="flex items-start gap-3">
              <XCircle size={19} className="mt-0.5 shrink-0" />
              <p>{error}</p>
            </div>
          </div>
        )}

        {mensaje && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            <div className="flex items-start gap-3">
              <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
              <p>{mensaje}</p>
            </div>
          </div>
        )}

        {/* RESUMEN */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {resumen.map((tarjeta) => {
            const Icono = tarjeta.icono;

            return (
              <div
                key={tarjeta.titulo}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-slate-500">
                    {tarjeta.titulo}
                  </p>
                  <Icono className={`shrink-0 ${tarjeta.color}`} size={21} />
                </div>
                <p className="mt-3 text-3xl font-bold text-slate-900">
                  {cargando ? "—" : tarjeta.valor}
                </p>
              </div>
            );
          })}
        </div>

        {/* AVISO DE VENCIMIENTOS */}
        {!cargando && (
          <ResumenVencimientos
            fechas={vehiculos
              .filter((item) => item.activo)
              .map((item) => item.vigencia_matricula)}
            queVence="matrícula"
            sujeto={["vehículo activo", "vehículos activos"]}
          />
        )}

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
      </div>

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
    </main>
  );
}
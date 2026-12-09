"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft,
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
  tipos_vehiculo: {
    id: string;
    nombre: string;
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
};

export default function VehiculosPage() {
  const router = useRouter();
  const [verificandoAcceso, setVerificandoAcceso] = useState(true);

  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [tiposVehiculo, setTiposVehiculo] = useState<TipoVehiculo[]>([]);
  const [busqueda, setBusqueda] = useState("");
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
    }

    void verificarAcceso();
  }, [router, cargarVehiculos, cargarTiposVehiculo]);

  const vehiculosFiltrados = useMemo(() => {
    const termino = busqueda.toLowerCase().trim();

    if (!termino) return vehiculos;

    return vehiculos.filter((vehiculo) =>
      [
        vehiculo.placa,
        vehiculo.registro,
        vehiculo.marca || "",
        vehiculo.modelo || "",
        vehiculo.color || "",
        vehiculo.tipos_vehiculo?.nombre || "",
        vehiculo.anio_fabricacion?.toString() || "",
      ].some((valor) => valor.toLowerCase().includes(termino))
    );
  }, [vehiculos, busqueda]);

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

  async function cambiarEstado(vehiculo: Vehiculo) {
    const accion = vehiculo.activo ? "desactivar" : "activar";

    const confirmado = window.confirm(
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

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <Breadcrumbs />
        {/* Encabezado */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-teal-700">
              <CarFront size={17} />
              Administración
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Vehículos
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Administra el registro de vehículos institucionales.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => {
                void cargarVehiculos();
                void cargarTiposVehiculo();
              }}
              disabled={cargando}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={cargando ? "animate-spin" : ""}
              />
              Actualizar
            </button>

            <button
              onClick={abrirNuevo}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800"
            >
              <Plus size={18} />
              Nuevo vehículo
            </button>
          </div>
        </div>

        {/* Mensajes */}
        {error && !modalAbierto && (
          <div className="flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <XCircle size={19} className="shrink-0" />
            {error}
          </div>
        )}

        {mensaje && (
          <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            <CheckCircle2 size={19} className="shrink-0" />
            {mensaje}
          </div>
        )}

        {/* Estadísticas */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Total de vehículos
              </p>
              <div className="rounded-lg bg-blue-50 p-2 text-blue-700">
                <CarFront size={20} />
              </div>
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900">
              {totalVehiculos}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Vehículos activos
              </p>
              <div className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
                <CheckCircle2 size={20} />
              </div>
            </div>
            <p className="mt-3 text-3xl font-bold text-emerald-700">
              {vehiculosActivos}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Vehículos inactivos
              </p>
              <div className="rounded-lg bg-red-50 p-2 text-red-700">
                <XCircle size={20} />
              </div>
            </div>
            <p className="mt-3 text-3xl font-bold text-red-700">
              {vehiculosInactivos}
            </p>
          </div>
        </div>

        {/* Tabla */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-slate-900">
                Listado de vehículos
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Consulta y administra los vehículos registrados.
              </p>
            </div>

            <div className="relative w-full sm:max-w-xs">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por placa, marca, modelo..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-212.5 text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-4 font-semibold">Vehículo</th>
                  <th className="px-5 py-4 font-semibold">Registro</th>
                  <th className="px-5 py-4 font-semibold">Vigencia matrícula</th>
                  <th className="px-5 py-4 font-semibold">Fecha de registro</th>
                  <th className="px-5 py-4 font-semibold">Estado</th>
                  <th className="px-5 py-4 text-right font-semibold">
                    Acciones
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {cargando ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center">
                      <Loader2
                        size={24}
                        className="mx-auto animate-spin text-teal-700"
                      />
                      <p className="mt-2 text-sm text-slate-500">
                        Cargando vehículos...
                      </p>
                    </td>
                  </tr>
                ) : vehiculosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center">
                      <CarFront
                        size={30}
                        className="mx-auto text-slate-300"
                      />
                      <p className="mt-2 font-medium text-slate-700">
                        No se encontraron vehículos
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {busqueda
                          ? "Intenta con otra búsqueda."
                          : "Registra el primer vehículo institucional."}
                      </p>
                    </td>
                  </tr>
                ) : (
                  vehiculosFiltrados.map((vehiculo) => (
                    <tr
                      key={vehiculo.id}
                      className="transition hover:bg-slate-50"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                            <CarFront size={20} />
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">
                              {vehiculo.placa}
                            </p>
                            <p className="text-xs text-slate-500">
                              {[vehiculo.marca, vehiculo.modelo]
                                .filter(Boolean)
                                .join(" ") || "Sin marca ni modelo"}
                            </p>
                            {vehiculo.tipos_vehiculo?.nombre && (
                              <p className="mt-1 text-xs font-medium text-teal-700">
                                Tipo: {vehiculo.tipos_vehiculo.nombre}
                              </p>
                            )}
                            <p className="text-xs text-slate-400">
                              {[vehiculo.anio_fabricacion, vehiculo.color]
                                .filter(Boolean)
                                .join(" · ") || "Sin detalles adicionales"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 font-medium text-slate-700">
                        {vehiculo.registro}
                      </td>

                      <td className="px-5 py-4">
                        {vehiculo.vigencia_matricula ? (
                          <span className="font-medium text-slate-700">
                            {formatoFecha(vehiculo.vigencia_matricula)}
                          </span>
                        ) : (
                          <span className="text-slate-400">No registrada</span>
                        )}
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {formatoFecha(vehiculo.created_at)}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                            vehiculo.activo
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-red-50 text-red-700"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              vehiculo.activo
                                ? "bg-emerald-500"
                                : "bg-red-500"
                            }`}
                          />
                          {vehiculo.activo ? "Activo" : "Inactivo"}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => abrirEdicion(vehiculo)}
                            title="Editar vehículo"
                            className="rounded-lg p-2 text-slate-500 transition hover:bg-blue-50 hover:text-blue-700"
                          >
                            <Pencil size={17} />
                          </button>

                          <button
                            onClick={() => void cambiarEstado(vehiculo)}
                            disabled={cambiandoEstado === vehiculo.id}
                            title={
                              vehiculo.activo
                                ? "Desactivar vehículo"
                                : "Activar vehículo"
                            }
                            className={`rounded-lg p-2 transition disabled:opacity-50 ${
                              vehiculo.activo
                                ? "text-slate-500 hover:bg-red-50 hover:text-red-700"
                                : "text-emerald-600 hover:bg-emerald-50"
                            }`}
                          >
                            {cambiandoEstado === vehiculo.id ? (
                              <Loader2 size={17} className="animate-spin" />
                            ) : (
                              <Power size={17} />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Mostrando {vehiculosFiltrados.length} de {totalVehiculos} vehículos
            </span>
            <span>Los vehículos inactivos se conservan en el sistema.</span>
          </div>
        </div>
      </div>

      {/* Modal de registro y edición */}
      {modalAbierto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) cerrarModal();
          }}
        >
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 p-5">
              <div>
                <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <CarFront size={21} />
                </div>
                <h2 className="text-lg font-bold text-slate-900">
                  {vehiculoSeleccionado
                    ? "Editar vehículo"
                    : "Registrar vehículo"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Completa la información del vehículo institucional.
                </p>
              </div>

              <button
                onClick={cerrarModal}
                disabled={guardando}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={guardarVehiculo}>
              <div className="space-y-5 p-5">
                {error && (
                  <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <XCircle size={18} className="shrink-0" />
                    {error}
                  </div>
                )}

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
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
                      className="w-full rounded-lg border border-slate-300 py-3 pl-10 pr-3 text-sm uppercase outline-none transition placeholder:normal-case placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-slate-400">
                    Ingresa la placa del vehículo.
                  </p>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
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
                      className="w-full rounded-lg border border-slate-300 py-3 pl-10 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    />
                  </div>
                </div>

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
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                  >
                    <option value="">Sin especificar</option>

                    {tiposVehiculo.map((tipo) => (
                      <option key={tipo.id} value={tipo.id}>
                        {tipo.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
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
                      className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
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
                      className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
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
                      className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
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
                      className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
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
                    className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 p-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={cerrarModal}
                  disabled={guardando}
                  className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={guardando}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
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
    </div>
  );
}
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import { EtiquetaVigencia, ResumenVencimientos } from "@/components/AvisoVigencia";
import { useConfirmar } from "@/components/ConfirmDialog";
import { createClient } from "@/lib/supabase/client";
import {
  Users,
  UserPlus,
  Search,
  RefreshCw,
  ShieldCheck,
  UserRound,
  Pencil,
  Power,
  X,
  Save,
  Loader2,
  IdCard,
  BriefcaseBusiness,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

type Conductor = {
  id: string;
  cedula: string;
  nombre: string;
  puesto: string;
  tipo_licencia: string | null;
  vigencia_licencia: string | null;
  activo: boolean;
  created_at: string;
  updated_at: string;
};

type DatosFormulario = {
  cedula: string;
  nombre: string;
  puesto: string;
  tipo_licencia: string;
  vigencia_licencia: string;
};

export default function ConductoresPage() {
  const router = useRouter();
  const [verificandoAcceso, setVerificandoAcceso] = useState(true);

  const [conductores, setConductores] = useState<Conductor[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<
    "activos" | "inactivos" | "todos"
  >("activos");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  const [conductorEditando, setConductorEditando] =
    useState<Conductor | null>(null);

  const [modalAbierto, setModalAbierto] = useState(false);

  const [formulario, setFormulario] = useState<DatosFormulario>({
    cedula: "",
    nombre: "",
    puesto: "",
    tipo_licencia: "",
    vigencia_licencia: "",
  });

  const [guardando, setGuardando] = useState(false);
  const [cambiandoEstado, setCambiandoEstado] = useState<string | null>(
    null
  );

  const cargarConductores = async () => {
    setCargando(true);
    setError("");

    try {
      const response = await fetch("/api/conductores", {
        method: "GET",
        cache: "no-store",
      });

      const resultado = await response.json();

      if (!response.ok) {
        throw new Error(
          resultado.error || "No se pudieron cargar los conductores."
        );
      }

      setConductores(resultado.conductores ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al cargar los conductores."
      );
    } finally {
      setCargando(false);
    }
  };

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
      await cargarConductores();
    }

    void verificarAcceso();
  }, [router]);

  const conductoresFiltrados = conductores.filter((conductor) => {
    const termino = busqueda.toLowerCase();

    const coincideBusqueda =
      conductor.nombre.toLowerCase().includes(termino) ||
      conductor.cedula.includes(termino) ||
      conductor.puesto.toLowerCase().includes(termino);

    const coincideEstado =
      filtroEstado === "todos" ||
      (filtroEstado === "activos" ? conductor.activo : !conductor.activo);

    return coincideBusqueda && coincideEstado;
  });

  const totalActivos = conductores.filter(
    (conductor) => conductor.activo
  ).length;

  const totalInactivos = conductores.length - totalActivos;

  const formatoFecha = (fecha: string) => {
    return new Intl.DateTimeFormat("es-EC", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(fecha));
  };

  const limpiarFormulario = () => {
    setFormulario({
      cedula: "",
      nombre: "",
      puesto: "",
      tipo_licencia: "",
      vigencia_licencia: "",
    });
  };

  const abrirNuevo = () => {
    setError("");
    setMensaje("");
    setConductorEditando(null);
    limpiarFormulario();
    setModalAbierto(true);
  };

  const abrirEdicion = (conductor: Conductor) => {
    setError("");
    setMensaje("");
    setConductorEditando(conductor);

    setFormulario({
      cedula: conductor.cedula,
      nombre: conductor.nombre,
      puesto: conductor.puesto,
      tipo_licencia: conductor.tipo_licencia ?? "",
      vigencia_licencia: conductor.vigencia_licencia ?? "",
    });

    setModalAbierto(true);
  };

  const cerrarModal = () => {
    if (guardando) return;

    setModalAbierto(false);
    setConductorEditando(null);
    limpiarFormulario();
  };

  const guardarCambios = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const cedula = formulario.cedula.trim();
    const nombre = formulario.nombre.trim();
    const puesto = formulario.puesto.trim();

    if (!/^\d{10}$/.test(cedula)) {
      setError("La cédula debe contener exactamente 10 dígitos.");
      return;
    }

    if (nombre.length < 2 || nombre.length > 150) {
      setError("El nombre debe tener entre 2 y 150 caracteres.");
      return;
    }

    if (puesto.length < 2 || puesto.length > 150) {
      setError("El puesto debe tener entre 2 y 150 caracteres.");
      return;
    }

    const tipo_licencia = formulario.tipo_licencia;
    const vigencia_licencia = formulario.vigencia_licencia;

    if (!tipo_licencia) {
      setError("Debes seleccionar el tipo de licencia.");
      return;
    }

    if (!vigencia_licencia || !/^\d{4}-\d{2}-\d{2}$/.test(vigencia_licencia)) {
      setError("Debes ingresar una fecha de vigencia válida.");
      return;
    }

    setGuardando(true);
    setError("");
    setMensaje("");

    try {
      const esEdicion = conductorEditando !== null;

      const url = esEdicion
        ? `/api/conductores/${conductorEditando.id}`
        : "/api/conductores";

      const response = await fetch(url, {
        method: esEdicion ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          cedula,
          nombre,
          puesto,
          tipo_licencia,
          vigencia_licencia,
        }),
      });

      const resultado = await response.json();

      if (!response.ok) {
        throw new Error(
          resultado.error || "No se pudo guardar el conductor."
        );
      }

      setMensaje(
        esEdicion
          ? "Conductor actualizado correctamente."
          : "Conductor registrado correctamente."
      );

      setModalAbierto(false);
      setConductorEditando(null);
      limpiarFormulario();

      await cargarConductores();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al guardar el conductor."
      );
    } finally {
      setGuardando(false);
    }
  };

  const pedirConfirmacion = useConfirmar();

  const cambiarEstado = async (conductor: Conductor) => {
    const accion = conductor.activo ? "desactivar" : "activar";

    const confirmado = await pedirConfirmacion(
      `¿Estás seguro de que deseas ${accion} a ${conductor.nombre}?`
    );

    if (!confirmado) return;

    setCambiandoEstado(conductor.id);
    setError("");
    setMensaje("");

    try {
      const response = await fetch(
        `/api/conductores/${conductor.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            activo: !conductor.activo,
          }),
        }
      );

      const resultado = await response.json();

      if (!response.ok) {
        throw new Error(
          resultado.error || "No se pudo cambiar el estado del conductor."
        );
      }

      setMensaje(
        conductor.activo
          ? "Conductor desactivado correctamente."
          : "Conductor activado correctamente."
      );

      await cargarConductores();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al cambiar el estado."
      );
    } finally {
      setCambiandoEstado(null);
    }
  };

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
      titulo: "Total de conductores",
      valor: conductores.length,
      icono: Users,
      color: "text-teal-600",
    },
    {
      titulo: "Conductores activos",
      valor: totalActivos,
      icono: ShieldCheck,
      color: "text-emerald-600",
    },
    {
      titulo: "Conductores inactivos",
      valor: totalInactivos,
      icono: UserRound,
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
              <Users size={25} />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Conductores
              </h1>
              <p className="text-sm text-slate-500">
                Administra los conductores registrados en el sistema.
              </p>
            </div>
          </div>

          <button onClick={abrirNuevo} className="btn btn-primario">
            <UserPlus size={18} />
            Nuevo conductor
          </button>
        </div>

        {/* MENSAJES */}
        {mensaje && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            <div className="flex items-start gap-3">
              <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
              <p>{mensaje}</p>
            </div>
            <button
              onClick={() => setMensaje("")}
              aria-label="Cerrar mensaje"
              className="shrink-0 rounded p-0.5 transition hover:bg-emerald-100"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {error && !modalAbierto && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <div className="flex items-start gap-3">
              <AlertCircle size={19} className="mt-0.5 shrink-0" />
              <p>{error}</p>
            </div>
            <button
              onClick={() => setError("")}
              aria-label="Cerrar error"
              className="shrink-0 rounded p-0.5 transition hover:bg-red-100"
            >
              <X size={17} />
            </button>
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
            fechas={conductores
              .filter((item) => item.activo)
              .map((item) => item.vigencia_licencia)}
            queVence="licencia"
            sujeto={["conductor activo", "conductores activos"]}
          />
        )}

        {/* LISTADO */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold text-slate-900">
                  Conductores registrados
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Consulta los conductores y su información de licencia.
                </p>
              </div>

              <button
                type="button"
                onClick={() => void cargarConductores()}
                disabled={cargando}
                className="btn btn-secundario"
              >
                <RefreshCw
                  size={16}
                  className={cargando ? "animate-spin" : ""}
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
                placeholder="Buscar por cédula, nombre o puesto..."
                className="campo w-full pl-10 pr-4"
              />
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {[
                { valor: "activos", etiqueta: "Activos", total: totalActivos },
                { valor: "inactivos", etiqueta: "Inactivos", total: totalInactivos },
                { valor: "todos", etiqueta: "Todos", total: conductores.length },
              ].map((opcion) => {
                const activo = filtroEstado === opcion.valor;

                return (
                  <button
                    key={opcion.valor}
                    type="button"
                    onClick={() =>
                      setFiltroEstado(
                        opcion.valor as "activos" | "inactivos" | "todos"
                      )
                    }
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
              <p className="mt-3 text-sm">Cargando conductores...</p>
            </div>
          ) : conductoresFiltrados.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <Users size={25} />
              </div>
              <h3 className="mt-4 font-semibold text-slate-800">
                No se encontraron conductores
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {busqueda || filtroEstado !== "todos"
                  ? "Prueba con otra búsqueda o cambia el filtro."
                  : "Todavía no hay conductores registrados."}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="tabla min-w-200">
                  <thead>
                    <tr>
                      <th>Conductor</th>
                      <th>Puesto</th>
                      <th>Licencia</th>
                      <th>Fecha de registro</th>
                      <th className="text-right">Acciones</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {conductoresFiltrados.map((conductor) => (
                      <tr
                        key={conductor.id}
                        className="transition hover:bg-slate-50/70"
                      >
                        {/* CONDUCTOR */}
                        <td>
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-sm font-semibold text-teal-700">
                              {conductor.nombre.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-800">
                                {conductor.nombre}
                              </p>
                              <p className="text-xs text-slate-400">
                                C.I. {conductor.cedula}
                              </p>
                              <span
                                className={`badge mt-1 px-2 py-0.5 font-medium ${
                                  conductor.activo
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {conductor.activo ? "Activo" : "Inactivo"}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* PUESTO */}
                        <td className="text-slate-600">{conductor.puesto}</td>

                        {/* LICENCIA */}
                        <td>
                          <p className="font-medium text-slate-800">
                            {conductor.tipo_licencia
                              ? `Tipo ${conductor.tipo_licencia}`
                              : "No registrada"}
                          </p>
                          <p className="text-xs text-slate-400">
                            Vigencia:{" "}
                            {conductor.vigencia_licencia
                              ? formatoFecha(conductor.vigencia_licencia)
                              : "No registrada"}
                          </p>
                          {conductor.activo && (
                            <EtiquetaVigencia fecha={conductor.vigencia_licencia} />
                          )}
                        </td>

                        {/* REGISTRO */}
                        <td className="text-sm text-slate-600">
                          {formatoFecha(conductor.created_at)}
                        </td>

                        {/* ACCIONES */}
                        <td>
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => abrirEdicion(conductor)}
                              title="Editar conductor"
                              className={claseAccion}
                            >
                              <Pencil size={16} />
                            </button>

                            <button
                              type="button"
                              onClick={() => void cambiarEstado(conductor)}
                              disabled={cambiandoEstado === conductor.id}
                              title={
                                conductor.activo
                                  ? "Desactivar conductor"
                                  : "Activar conductor"
                              }
                              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                conductor.activo
                                  ? "border-slate-200 text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                  : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                              }`}
                            >
                              {cambiandoEstado === conductor.id ? (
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

              <div className="border-t border-slate-100 px-6 py-4 text-xs text-slate-500">
                Mostrando {conductoresFiltrados.length} de {conductores.length} conductores
              </div>
            </>
          )}
        </section>
      </div>

      {/* Modal de registro y edición */}
      {modalAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-xl">

            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  {conductorEditando
                    ? "Editar conductor"
                    : "Registrar conductor"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {conductorEditando
                    ? "Modifica la información del conductor."
                    : "Completa los datos del nuevo conductor."}
                </p>
              </div>

              <button
                onClick={cerrarModal}
                disabled={guardando}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="Cerrar ventana"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={guardarCambios} className="space-y-5 p-6">

              {/* Cédula */}
              <div>
                <label className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
                  <IdCard size={16} className="text-slate-400" />
                  Número de cédula
                </label>

                <input
                  type="text"
                  required
                  inputMode="numeric"
                  pattern="[0-9]{10}"
                  minLength={10}
                  maxLength={10}
                  value={formulario.cedula}
                  onChange={(e) =>
                    setFormulario({
                      ...formulario,
                      cedula: e.target.value.replace(/\D/g, "").slice(0, 10),
                    })
                  }
                  className="campo w-full"
                  placeholder="Ej. 0701234567"
                />
                <p className="mt-1 text-xs text-slate-400">
                  Ingresa exactamente 10 dígitos.
                </p>
              </div>

              {/* Nombre */}
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Nombre completo
                </label>

                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={150}
                  value={formulario.nombre}
                  onChange={(e) =>
                    setFormulario({
                      ...formulario,
                      nombre: e.target.value,
                    })
                  }
                  className="campo w-full"
                  placeholder="Nombre y apellidos del conductor"
                />
              </div>

              {/* Puesto */}
              <div>
                <label className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
                  <BriefcaseBusiness size={16} className="text-slate-400" />
                  Puesto
                </label>

                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={150}
                  value={formulario.puesto}
                  onChange={(e) =>
                    setFormulario({
                      ...formulario,
                      puesto: e.target.value,
                    })
                  }
                  className="campo w-full"
                  placeholder="Ej. Conductor institucional"
                />
              </div>

              {/* Tipo de licencia */}
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Tipo de licencia
                </label>

                <select
                  required
                  value={formulario.tipo_licencia}
                  onChange={(e) =>
                    setFormulario({
                      ...formulario,
                      tipo_licencia: e.target.value,
                    })
                  }
                  className="campo w-full"
                >
                  <option value="">Selecciona una categoría</option>
                  {["A", "A1", "B", "C", "C1", "D", "D1", "E", "E1", "F", "G"].map(
                    (tipo) => (
                      <option key={tipo} value={tipo}>
                        Licencia tipo {tipo}
                      </option>
                    )
                  )}
                </select>
              </div>

              {/* Vigencia de licencia */}
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Vigencia de la licencia
                </label>

                <input
                  type="date"
                  required
                  value={formulario.vigencia_licencia}
                  onChange={(e) =>
                    setFormulario({
                      ...formulario,
                      vigencia_licencia: e.target.value,
                    })
                  }
                  className="campo w-full"
                />

                <p className="mt-1 text-xs text-slate-400">
                  Selecciona la fecha hasta la que es válida la licencia.
                </p>
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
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
                  {guardando ? (
                    <>
                      <Loader2 size={17} className="animate-spin" />
                      Guardando...
                    </>
                  ) : (
                    <>
                      <Save size={17} />
                      {conductorEditando
                        ? "Guardar cambios"
                        : "Registrar conductor"}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
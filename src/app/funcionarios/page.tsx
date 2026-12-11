
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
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
  Building2,
  Phone,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

type Funcionario = {
  id: string;
  cedula: string;
  nombre: string;
  cargo: string;
  unidad_administrativa: string | null;
  telefono: string | null;
  activo: boolean;
  created_at: string;
  updated_at: string;
};

type DatosFormulario = {
  cedula: string;
  nombre: string;
  cargo: string;
  unidad_administrativa: string;
  telefono: string;
};

export default function FuncionariosPage() {
  const router = useRouter();
  const [verificandoAcceso, setVerificandoAcceso] = useState(true);

  const [funcionarios, setFuncionarios] = useState<Funcionario[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<
    "activos" | "inactivos" | "todos"
  >("activos");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  const [funcionarioEditando, setFuncionarioEditando] =
    useState<Funcionario | null>(null);

  const [modalAbierto, setModalAbierto] = useState(false);

  const [formulario, setFormulario] = useState<DatosFormulario>({
    cedula: "",
    nombre: "",
    cargo: "",
    unidad_administrativa: "",
    telefono: "",
  });

  const [guardando, setGuardando] = useState(false);
  const [cambiandoEstado, setCambiandoEstado] = useState<string | null>(
    null
  );

  const cargarFuncionarios = async () => {
    setCargando(true);
    setError("");

    try {
      const response = await fetch("/api/funcionarios", {
        method: "GET",
        cache: "no-store",
      });

      const resultado = await response.json();

      if (!response.ok) {
        throw new Error(
          resultado.error || "No se pudieron cargar los funcionarios."
        );
      }

      setFuncionarios(resultado.funcionarios ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al cargar los funcionarios."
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
      await cargarFuncionarios();
    }

    void verificarAcceso();
  }, [router]);

  const funcionariosFiltrados = funcionarios.filter((funcionario) => {
    const termino = busqueda.toLowerCase();

    const coincideBusqueda =
      funcionario.nombre.toLowerCase().includes(termino) ||
      funcionario.cedula.includes(termino) ||
      funcionario.cargo.toLowerCase().includes(termino) ||
      (funcionario.unidad_administrativa ?? "")
        .toLowerCase()
        .includes(termino);

    const coincideEstado =
      filtroEstado === "todos" ||
      (filtroEstado === "activos" ? funcionario.activo : !funcionario.activo);

    return coincideBusqueda && coincideEstado;
  });

  const totalActivos = funcionarios.filter(
    (funcionario) => funcionario.activo
  ).length;

  const totalInactivos = funcionarios.length - totalActivos;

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
      cargo: "",
      unidad_administrativa: "",
      telefono: "",
    });
  };

  const abrirNuevo = () => {
    setError("");
    setMensaje("");
    setFuncionarioEditando(null);
    limpiarFormulario();
    setModalAbierto(true);
  };

  const abrirEdicion = (funcionario: Funcionario) => {
    setError("");
    setMensaje("");
    setFuncionarioEditando(funcionario);

    setFormulario({
      cedula: funcionario.cedula,
      nombre: funcionario.nombre,
      cargo: funcionario.cargo,
      unidad_administrativa: funcionario.unidad_administrativa ?? "",
      telefono: funcionario.telefono ?? "",
    });

    setModalAbierto(true);
  };

  const cerrarModal = () => {
    if (guardando) return;

    setModalAbierto(false);
    setFuncionarioEditando(null);
    limpiarFormulario();
  };

  const guardarCambios = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const cedula = formulario.cedula.trim();
    const nombre = formulario.nombre.trim();
    const cargo = formulario.cargo.trim();
    const unidad_administrativa = formulario.unidad_administrativa.trim();
    const telefono = formulario.telefono.trim();

    if (!/^\d{10}$/.test(cedula)) {
      setError("La cédula debe contener exactamente 10 dígitos.");
      return;
    }

    if (nombre.length < 2 || nombre.length > 150) {
      setError("El nombre debe tener entre 2 y 150 caracteres.");
      return;
    }

    if (cargo.length < 2 || cargo.length > 150) {
      setError("El cargo debe tener entre 2 y 150 caracteres.");
      return;
    }

    if (unidad_administrativa.length > 200) {
      setError("La unidad administrativa no puede superar 200 caracteres.");
      return;
    }

    if (telefono.length > 20) {
      setError("El teléfono no puede superar 20 caracteres.");
      return;
    }

    setGuardando(true);
    setError("");
    setMensaje("");

    try {
      const esEdicion = funcionarioEditando !== null;

      const url = esEdicion
        ? `/api/funcionarios/${funcionarioEditando.id}`
        : "/api/funcionarios";

      const response = await fetch(url, {
        method: esEdicion ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          cedula,
          nombre,
          cargo,
          unidad_administrativa,
          telefono,
        }),
      });

      const resultado = await response.json();

      if (!response.ok) {
        throw new Error(
          resultado.error || "No se pudo guardar el funcionario."
        );
      }

      setMensaje(
        esEdicion
          ? "Funcionario actualizado correctamente."
          : "Funcionario registrado correctamente."
      );

      setModalAbierto(false);
      setFuncionarioEditando(null);
      limpiarFormulario();

      await cargarFuncionarios();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al guardar el funcionario."
      );
    } finally {
      setGuardando(false);
    }
  };

  const pedirConfirmacion = useConfirmar();

  const cambiarEstado = async (funcionario: Funcionario) => {
    const accion = funcionario.activo ? "desactivar" : "activar";

    const confirmado = await pedirConfirmacion(
      `¿Estás seguro de que deseas ${accion} a ${funcionario.nombre}?`
    );

    if (!confirmado) return;

    setCambiandoEstado(funcionario.id);
    setError("");
    setMensaje("");

    try {
      const response = await fetch(
        `/api/funcionarios/${funcionario.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            activo: !funcionario.activo,
          }),
        }
      );

      const resultado = await response.json();

      if (!response.ok) {
        throw new Error(
          resultado.error ||
            "No se pudo cambiar el estado del funcionario."
        );
      }

      setMensaje(
        funcionario.activo
          ? "Funcionario desactivado correctamente."
          : "Funcionario activado correctamente."
      );

      await cargarFuncionarios();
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
      titulo: "Total de funcionarios",
      valor: funcionarios.length,
      icono: UserRound,
      color: "text-teal-600",
    },
    {
      titulo: "Funcionarios activos",
      valor: totalActivos,
      icono: ShieldCheck,
      color: "text-emerald-600",
    },
    {
      titulo: "Funcionarios inactivos",
      valor: totalInactivos,
      icono: Users,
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
              <UserRound size={25} />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Funcionarios
              </h1>
              <p className="text-sm text-slate-500">
                Administra los funcionarios solicitantes registrados en el sistema.
              </p>
            </div>
          </div>

          <button onClick={abrirNuevo} className="btn btn-primario">
            <UserPlus size={18} />
            Nuevo funcionario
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

        {/* LISTADO */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold text-slate-900">
                  Funcionarios registrados
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Consulta los funcionarios, su cargo y unidad administrativa.
                </p>
              </div>

              <button
                type="button"
                onClick={() => void cargarFuncionarios()}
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
                placeholder="Buscar por cédula, nombre, cargo o unidad..."
                className="campo w-full pl-10 pr-4"
              />
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {[
                { valor: "activos", etiqueta: "Activos", total: totalActivos },
                { valor: "inactivos", etiqueta: "Inactivos", total: totalInactivos },
                { valor: "todos", etiqueta: "Todos", total: funcionarios.length },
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
              <p className="mt-3 text-sm">Cargando funcionarios...</p>
            </div>
          ) : funcionariosFiltrados.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <UserRound size={25} />
              </div>
              <h3 className="mt-4 font-semibold text-slate-800">
                No se encontraron funcionarios
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {busqueda || filtroEstado !== "todos"
                  ? "Prueba con otra búsqueda o cambia el filtro."
                  : "Todavía no hay funcionarios registrados."}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="tabla min-w-225">
                  <thead>
                    <tr>
                      <th>Funcionario</th>
                      <th>Cargo</th>
                      <th>Unidad administrativa</th>
                      <th>Fecha de registro</th>
                      <th className="text-right">Acciones</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {funcionariosFiltrados.map((funcionario) => (
                      <tr
                        key={funcionario.id}
                        className="transition hover:bg-slate-50/70"
                      >
                        {/* FUNCIONARIO */}
                        <td>
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-sm font-semibold text-teal-700">
                              {funcionario.nombre.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-800">
                                {funcionario.nombre}
                              </p>
                              <p className="text-xs text-slate-400">
                                C.I. {funcionario.cedula}
                              </p>
                              <span
                                className={`badge mt-1 px-2 py-0.5 font-medium ${
                                  funcionario.activo
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {funcionario.activo ? "Activo" : "Inactivo"}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* CARGO */}
                        <td className="text-slate-600">{funcionario.cargo}</td>

                        {/* UNIDAD */}
                        <td className="text-slate-600">
                          {funcionario.unidad_administrativa || (
                            <span className="text-slate-400">No registrada</span>
                          )}
                        </td>

                        {/* REGISTRO */}
                        <td className="text-sm text-slate-600">
                          {formatoFecha(funcionario.created_at)}
                        </td>

                        {/* ACCIONES */}
                        <td>
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => abrirEdicion(funcionario)}
                              title="Editar funcionario"
                              className={claseAccion}
                            >
                              <Pencil size={16} />
                            </button>

                            <button
                              type="button"
                              onClick={() => void cambiarEstado(funcionario)}
                              disabled={cambiandoEstado === funcionario.id}
                              title={
                                funcionario.activo
                                  ? "Desactivar funcionario"
                                  : "Activar funcionario"
                              }
                              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                funcionario.activo
                                  ? "border-slate-200 text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                  : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                              }`}
                            >
                              {cambiandoEstado === funcionario.id ? (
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
                Mostrando {funcionariosFiltrados.length} de {funcionarios.length} funcionarios
              </div>
            </>
          )}
        </section>
      </div>

      {/* Modal de registro y edición */}
      {modalAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/40 p-4">
          <div className="my-auto w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  {funcionarioEditando
                    ? "Editar funcionario"
                    : "Registrar funcionario"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {funcionarioEditando
                    ? "Modifica la información del funcionario."
                    : "Completa los datos del nuevo funcionario."}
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
                  placeholder="Nombre y apellidos del funcionario"
                />
              </div>

              {/* Cargo */}
              <div>
                <label className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
                  <BriefcaseBusiness size={16} className="text-slate-400" />
                  Cargo
                </label>

                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={150}
                  value={formulario.cargo}
                  onChange={(e) =>
                    setFormulario({
                      ...formulario,
                      cargo: e.target.value,
                    })
                  }
                  className="campo w-full"
                  placeholder="Ej. Director de área"
                />
              </div>

              {/* Unidad administrativa */}
              <div>
                <label className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
                  <Building2 size={16} className="text-slate-400" />
                  Unidad administrativa (opcional)
                </label>

                <input
                  type="text"
                  maxLength={200}
                  value={formulario.unidad_administrativa}
                  onChange={(e) =>
                    setFormulario({
                      ...formulario,
                      unidad_administrativa: e.target.value,
                    })
                  }
                  className="campo w-full"
                  placeholder="Ej. Dirección Administrativa"
                />
              </div>

              {/* Teléfono */}
              <div>
                <label className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
                  <Phone size={16} className="text-slate-400" />
                  Teléfono (opcional)
                </label>

                <input
                  type="tel"
                  maxLength={20}
                  value={formulario.telefono}
                  onChange={(e) =>
                    setFormulario({
                      ...formulario,
                      telefono: e.target.value,
                    })
                  }
                  className="campo w-full"
                  placeholder="Número de contacto"
                />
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
                      {funcionarioEditando
                        ? "Guardar cambios"
                        : "Registrar funcionario"}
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


"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft,
  Users,
  UserPlus,
  Search,
  RefreshCw,
  ShieldCheck,
  UserRound,
  Clock,
  Pencil,
  Power,
  X,
  Save,
  Loader2,
  IdCard,
  BriefcaseBusiness,
  Building2,
  Phone,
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

    return (
      funcionario.nombre.toLowerCase().includes(termino) ||
      funcionario.cedula.includes(termino) ||
      funcionario.cargo.toLowerCase().includes(termino) ||
      (funcionario.unidad_administrativa ?? "")
        .toLowerCase()
        .includes(termino)
    );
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

  const cambiarEstado = async (funcionario: Funcionario) => {
    const accion = funcionario.activo ? "desactivar" : "activar";

    const confirmado = window.confirm(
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

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-8">
      <div className="mx-auto max-w-7xl space-y-7">
        <Breadcrumbs />

        {/* Encabezado */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
        
            <h1 className="text-2xl font-bold text-slate-800 md:text-3xl">
              Gestión de funcionarios
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Administra los funcionarios que solicitan vehículos institucionales.
            </p>
          </div>

          <button
            onClick={abrirNuevo}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
          >
            <UserPlus size={18} />
            Nuevo funcionario
          </button>
        </div>

        {/* Mensajes */}
        {mensaje && (
          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            <span>{mensaje}</span>
            <button
              onClick={() => setMensaje("")}
              aria-label="Cerrar mensaje"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {error && !modalAbierto && (
          <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <span>{error}</span>
            <button
              onClick={() => setError("")}
              aria-label="Cerrar error"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {/* Estadísticas */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">
                  Total de funcionarios
                </p>
                <p className="mt-2 text-3xl font-bold text-slate-800">
                  {funcionarios.length}
                </p>
              </div>
              <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                <Users size={23} />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">
                  Funcionarios activos
                </p>
                <p className="mt-2 text-3xl font-bold text-emerald-600">
                  {totalActivos}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
                <ShieldCheck size={23} />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">
                  Funcionarios inactivos
                </p>
                <p className="mt-2 text-3xl font-bold text-slate-500">
                  {totalInactivos}
                </p>
              </div>
              <div className="rounded-xl bg-slate-100 p-3 text-slate-500">
                <UserRound size={23} />
              </div>
            </div>
          </div>
        </div>

        {/* Tabla */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-semibold text-slate-800">
                Funcionarios registrados
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Listado de funcionarios y su información.
              </p>
            </div>

            <button
              onClick={() => void cargarFuncionarios()}
              disabled={cargando}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={cargando ? "animate-spin" : ""}
              />
              Actualizar
            </button>
          </div>

          {/* Buscador */}
          <div className="border-b border-slate-100 p-5">
            <div className="relative max-w-md">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por cédula, nombre, cargo o unidad..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              />
            </div>
          </div>

          {/* Contenido de la tabla */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-4 font-semibold">Funcionario</th>
                  <th className="px-6 py-4 font-semibold">Cédula</th>
                  <th className="px-6 py-4 font-semibold">Cargo</th>
                  <th className="px-6 py-4 font-semibold">Unidad administrativa</th>
                  <th className="px-6 py-4 font-semibold">Estado</th>
                  <th className="px-6 py-4 font-semibold">Registro</th>
                  <th className="px-6 py-4 text-right font-semibold">
                    Acciones
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {cargando ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-6 py-12 text-center text-slate-500"
                    >
                      <Loader2
                        className="mx-auto mb-2 animate-spin"
                        size={22}
                      />
                      Cargando funcionarios...
                    </td>
                  </tr>
                ) : funcionariosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center">
                      <Users
                        size={30}
                        className="mx-auto mb-2 text-slate-300"
                      />
                      <p className="font-medium text-slate-600">
                        No se encontraron funcionarios
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Prueba con otro término de búsqueda.
                      </p>
                    </td>
                  </tr>
                ) : (
                  funcionariosFiltrados.map((funcionario) => (
                    <tr
                      key={funcionario.id}
                      className="transition hover:bg-slate-50"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-50 font-semibold text-teal-700">
                            {funcionario.nombre.charAt(0).toUpperCase()}
                          </div>

                          <div>
                            <p className="font-semibold text-slate-800">
                              {funcionario.nombre}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              Funcionario solicitante
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 font-medium text-slate-600">
                        {funcionario.cedula}
                      </td>

                      <td className="px-6 py-4 text-slate-600">
                        {funcionario.cargo}
                      </td>

                      <td className="px-6 py-4 text-slate-600">
                        {funcionario.unidad_administrativa || "No registrada"}
                      </td>

                      <td className="px-6 py-4">
                        {funcionario.activo ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            Activo
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                            <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                            Inactivo
                          </span>
                        )}
                      </td>

                      <td className="px-6 py-4 text-slate-500">
                        <span className="inline-flex items-center gap-2">
                          <Clock size={14} />
                          {formatoFecha(funcionario.created_at)}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => abrirEdicion(funcionario)}
                            title="Editar funcionario"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
                          >
                            <Pencil size={14} />
                            Editar
                          </button>

                          <button
                            onClick={() => void cambiarEstado(funcionario)}
                            disabled={cambiandoEstado === funcionario.id}
                            title={
                              funcionario.activo
                                ? "Desactivar funcionario"
                                : "Activar funcionario"
                            }
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                              funcionario.activo
                                ? "border-red-200 text-red-600 hover:bg-red-50"
                                : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                            }`}
                          >
                            {cambiandoEstado === funcionario.id ? (
                              <Loader2
                                size={14}
                                className="animate-spin"
                              />
                            ) : (
                              <Power size={14} />
                            )}
                            {funcionario.activo ? "Desactivar" : "Activar"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-100 px-6 py-4 text-xs text-slate-500">
            Mostrando {funcionariosFiltrados.length} de {funcionarios.length} funcionarios
          </div>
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
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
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
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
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
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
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
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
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
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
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
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={guardando}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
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

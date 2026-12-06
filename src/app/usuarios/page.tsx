"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import { useRouter } from "next/navigation";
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
} from "lucide-react";

type Usuario = {
  id: string;
  nombre: string;
  email: string;
  rol: "administrador" | "operador" | "aprobador";
  activo: boolean;
  created_at: string;
};

type DatosFormulario = {
  nombre: string;
  rol: Usuario["rol"];
  activo: boolean;
};

export default function UsuariosPage() {
  const router = useRouter();
  const [verificandoAcceso, setVerificandoAcceso] = useState(true);

  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  const [usuarioEditando, setUsuarioEditando] =
    useState<Usuario | null>(null);

  const [formulario, setFormulario] = useState<DatosFormulario>({
    nombre: "",
    rol: "operador",
    activo: true,
  });

  const [guardando, setGuardando] = useState(false);
  const [cambiandoEstado, setCambiandoEstado] = useState<string | null>(
    null
  );

  const cargarUsuarios = async () => {
    setCargando(true);
    setError("");

    try {
      const response = await fetch("/api/usuarios", {
        method: "GET",
        cache: "no-store",
      });

      const resultado = await response.json();

      if (!response.ok) {
        throw new Error(
          resultado.error || "No se pudieron cargar los usuarios."
        );
      }

      setUsuarios(resultado.usuarios ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al cargar los usuarios."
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
      await cargarUsuarios();
    }

    void verificarAcceso();
  }, [router]);

  const usuariosFiltrados = usuarios.filter((usuario) => {
    const termino = busqueda.toLowerCase();

    return (
      usuario.nombre.toLowerCase().includes(termino) ||
      usuario.email.toLowerCase().includes(termino) ||
      usuario.rol.toLowerCase().includes(termino)
    );
  });

  const totalActivos = usuarios.filter((usuario) => usuario.activo).length;
  const totalInactivos = usuarios.length - totalActivos;

  const formatoFecha = (fecha: string) => {
    return new Intl.DateTimeFormat("es-EC", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(fecha));
  };

  const nombreRol = (rol: Usuario["rol"]) => {
    const roles = {
      administrador: "Administrador",
      operador: "Operador",
      aprobador: "Aprobador",
    };

    return roles[rol];
  };

  const colorRol = (rol: Usuario["rol"]) => {
    const colores = {
      administrador: "bg-purple-50 text-purple-700",
      operador: "bg-blue-50 text-blue-700",
      aprobador: "bg-teal-50 text-teal-700",
    };

    return colores[rol];
  };

  const abrirEdicion = (usuario: Usuario) => {
    setMensaje("");
    setError("");
    setUsuarioEditando(usuario);

    setFormulario({
      nombre: usuario.nombre,
      rol: usuario.rol,
      activo: usuario.activo,
    });
  };

  const cerrarEdicion = () => {
    if (guardando) return;

    setUsuarioEditando(null);

    setFormulario({
      nombre: "",
      rol: "operador",
      activo: true,
    });
  };

  const guardarCambios = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!usuarioEditando) return;

    const nombre = formulario.nombre.trim();

    if (nombre.length < 2 || nombre.length > 100) {
      setError("El nombre debe tener entre 2 y 100 caracteres.");
      return;
    }

    setGuardando(true);
    setError("");
    setMensaje("");

    try {
      const response = await fetch(
        `/api/usuarios/${usuarioEditando.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            nombre,
            rol: formulario.rol,
            activo: formulario.activo,
          }),
        }
      );

      const resultado = await response.json();

      if (!response.ok) {
        throw new Error(
          resultado.error || "No se pudo actualizar el usuario."
        );
      }

      setMensaje("Usuario actualizado correctamente.");
      setUsuarioEditando(null);

      await cargarUsuarios();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al actualizar el usuario."
      );
    } finally {
      setGuardando(false);
    }
  };

  const cambiarEstado = async (usuario: Usuario) => {
    const accion = usuario.activo ? "desactivar" : "activar";

    const confirmado = window.confirm(
      `¿Estás seguro de que deseas ${accion} la cuenta de ${usuario.nombre}?`
    );

    if (!confirmado) return;

    setCambiandoEstado(usuario.id);
    setError("");
    setMensaje("");

    try {
      const response = await fetch(`/api/usuarios/${usuario.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          nombre: usuario.nombre,
          rol: usuario.rol,
          activo: !usuario.activo,
        }),
      });

      const resultado = await response.json();

      if (!response.ok) {
        throw new Error(
          resultado.error || "No se pudo cambiar el estado del usuario."
        );
      }

      setMensaje(
        usuario.activo
          ? "Usuario desactivado correctamente."
          : "Usuario activado correctamente."
      );

      await cargarUsuarios();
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
              Gestión de usuarios
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Administra las cuentas y los permisos del sistema.
            </p>
          </div>

          <Link
            href="/usuarios/nuevo"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
          >
            <UserPlus size={18} />
            Nuevo usuario
          </Link>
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

        {error && (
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
                <p className="text-sm text-slate-500">Total de usuarios</p>
                <p className="mt-2 text-3xl font-bold text-slate-800">
                  {usuarios.length}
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
                <p className="text-sm text-slate-500">Usuarios activos</p>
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
                <p className="text-sm text-slate-500">Usuarios inactivos</p>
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
                Usuarios registrados
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Listado de cuentas y roles asignados.
              </p>
            </div>

            <button
              onClick={cargarUsuarios}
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
                placeholder="Buscar por nombre, correo o rol..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-4 font-semibold">Usuario</th>
                  <th className="px-6 py-4 font-semibold">Rol</th>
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
                    <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-2 animate-spin" size={22} />
                      Cargando usuarios...
                    </td>
                  </tr>
                ) : usuariosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center">
                      <Users size={30} className="mx-auto mb-2 text-slate-300" />
                      <p className="font-medium text-slate-600">
                        No se encontraron usuarios
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Prueba con otro término de búsqueda.
                      </p>
                    </td>
                  </tr>
                ) : (
                  usuariosFiltrados.map((usuario) => (
                    <tr
                      key={usuario.id}
                      className="transition hover:bg-slate-50"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-50 font-semibold text-teal-700">
                            {usuario.nombre.charAt(0).toUpperCase()}
                          </div>

                          <div>
                            <p className="font-semibold text-slate-800">
                              {usuario.nombre}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {usuario.email || "Correo no disponible"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <span
                          className={`rounded-full px-3 py-1.5 text-xs font-semibold ${colorRol(usuario.rol)}`}
                        >
                          {nombreRol(usuario.rol)}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        {usuario.activo ? (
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
                          {formatoFecha(usuario.created_at)}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => abrirEdicion(usuario)}
                            title="Editar usuario"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
                          >
                            <Pencil size={14} />
                            Editar
                          </button>

                          <button
                            onClick={() => cambiarEstado(usuario)}
                            disabled={cambiandoEstado === usuario.id}
                            title={usuario.activo ? "Desactivar usuario" : "Activar usuario"}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                              usuario.activo
                                ? "border-red-200 text-red-600 hover:bg-red-50"
                                : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                            }`}
                          >
                            {cambiandoEstado === usuario.id ? (
                              <Loader2 size={14} className="animate-spin" />
                            ) : (
                              <Power size={14} />
                            )}
                            {usuario.activo ? "Desactivar" : "Activar"}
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
            Mostrando {usuariosFiltrados.length} de {usuarios.length} usuarios
          </div>
        </section>
      </div>

      {/* Modal de edición */}
      {usuarioEditando && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  Editar usuario
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Modifica los datos y permisos de la cuenta.
                </p>
              </div>

              <button
                onClick={cerrarEdicion}
                disabled={guardando}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="Cerrar ventana"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={guardarCambios} className="space-y-5 p-6">
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Nombre completo
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={formulario.nombre}
                  onChange={(e) =>
                    setFormulario({
                      ...formulario,
                      nombre: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                  placeholder="Nombre del usuario"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Correo electrónico
                </label>
                <input
                  type="email"
                  value={usuarioEditando.email}
                  disabled
                  className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500"
                />
                <p className="mt-1 text-xs text-slate-400">
                  El correo no se puede modificar desde esta pantalla.
                </p>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Rol del usuario
                </label>
                <select
                  value={formulario.rol}
                  onChange={(e) =>
                    setFormulario({
                      ...formulario,
                      rol: e.target.value as Usuario["rol"],
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                >
                  <option value="administrador">Administrador</option>
                  <option value="operador">Operador</option>
                  <option value="aprobador">Aprobador</option>
                </select>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-700">
                      Estado de la cuenta
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Controla si el usuario puede acceder al sistema.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setFormulario({
                        ...formulario,
                        activo: !formulario.activo,
                      })
                    }
                    aria-pressed={formulario.activo}
                    className={`relative h-7 w-12 shrink-0 rounded-full transition ${
                      formulario.activo ? "bg-teal-600" : "bg-slate-300"
                    }`}
                  >
                    <span
                      className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${
                        formulario.activo ? "left-6" : "left-1"
                      }`}
                    />
                  </button>
                </div>

                <p
                  className={`mt-3 text-xs font-semibold ${
                    formulario.activo ? "text-emerald-600" : "text-slate-500"
                  }`}
                >
                  {formulario.activo ? "Cuenta activa" : "Cuenta inactiva"}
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
                  onClick={cerrarEdicion}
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
                      Guardar cambios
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
"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import { useConfirmar } from "@/components/ConfirmDialog";
import PasswordTemporalModal, {
  type PasswordTemporal,
} from "@/components/PasswordTemporalModal";
import { useRouter } from "next/navigation";
import { obtenerSesion } from "@/lib/sesion-cliente";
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
  UserCog,
  CheckCircle2,
  XCircle,
  LockOpen,
  KeyRound,
} from "lucide-react";

type Usuario = {
  id: string;
  nombre: string;
  email: string;
  rol: "administrador" | "operador";
  activo: boolean;
  created_at: string;
  // Bloqueado por 3 intentos fallidos de inicio de sesión (o null).
  bloqueado_hasta: string | null;
  // Contraseña temporal sin cambiar (null si ya puso la suya).
  acceso: "pendiente" | "temporal" | "caducada" | null;
  temporal_vence: string | null;
};

const ETIQUETA_ACCESO = {
  pendiente: {
    texto: "Pendiente de primer ingreso",
    color: "bg-sky-50 text-sky-700",
    detalle: "Todavía no ha entrado al sistema.",
  },
  temporal: {
    texto: "Contraseña temporal",
    color: "bg-sky-50 text-sky-700",
    detalle: "Aún no ha puesto su propia contraseña.",
  },
  caducada: {
    texto: "Contraseña caducada",
    color: "bg-red-50 text-red-700",
    detalle: "No puede entrar. Restablece su contraseña.",
  },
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
  const [filtroEstado, setFiltroEstado] = useState<
    "activos" | "inactivos" | "todos"
  >("activos");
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

  // Quien tiene la sesión: no puede restablecer su propia contraseña.
  const [miId, setMiId] = useState("");
  const [passwordTemporal, setPasswordTemporal] =
    useState<PasswordTemporal | null>(null);

  // Next.js conserva la pantalla oculta al salir: que no quede la contraseña.
  useLayoutEffect(() => {
    return () => setPasswordTemporal(null);
  }, []);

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
      const sesion = await obtenerSesion();

      if (!sesion) {
        router.replace("/login");
        return;
      }

      if (sesion.rol !== "administrador") {
        router.replace("/");
        return;
      }

      setMiId(sesion.usuarioId);
      setVerificandoAcceso(false);
      await cargarUsuarios();
    }

    void verificarAcceso();
  }, [router]);

  const usuariosFiltrados = usuarios.filter((usuario) => {
    const termino = busqueda.toLowerCase();

    const coincideBusqueda =
      usuario.nombre.toLowerCase().includes(termino) ||
      usuario.email.toLowerCase().includes(termino) ||
      usuario.rol.toLowerCase().includes(termino);

    const coincideEstado =
      filtroEstado === "todos" ||
      (filtroEstado === "activos" ? usuario.activo : !usuario.activo);

    return coincideBusqueda && coincideEstado;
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
    };

    return roles[rol] ?? rol;
  };

  const colorRol = (rol: Usuario["rol"]) => {
    const colores = {
      administrador: "bg-purple-50 text-purple-700",
      operador: "bg-blue-50 text-blue-700",
    };

    return colores[rol] ?? "bg-slate-100 text-slate-600";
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

  const pedirConfirmacion = useConfirmar();

  const desbloquear = async (usuario: Usuario) => {
    const confirmado = await pedirConfirmacion(
      `¿Desbloquear la cuenta de ${usuario.nombre}? Podrá iniciar sesión de inmediato.`
    );

    if (!confirmado) return;

    setCambiandoEstado(usuario.id);
    setError("");
    setMensaje("");

    try {
      const response = await fetch(
        `/api/usuarios/${usuario.id}/desbloquear`,
        { method: "POST" }
      );

      const resultado = await response.json();

      if (!response.ok) {
        throw new Error(resultado.error || "No se pudo desbloquear el usuario.");
      }

      setMensaje("Usuario desbloqueado correctamente.");
      await cargarUsuarios();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al desbloquear el usuario."
      );
    } finally {
      setCambiandoEstado(null);
    }
  };

  const restablecerPassword = async (usuario: Usuario) => {
    const confirmado = await pedirConfirmacion(
      `¿Restablecer la contraseña de ${usuario.nombre}? Su contraseña actual dejará de servir y se creará una temporal.`
    );

    if (!confirmado) return;

    setCambiandoEstado(usuario.id);
    setError("");
    setMensaje("");

    try {
      const response = await fetch(
        `/api/usuarios/${usuario.id}/restablecer-password`,
        { method: "POST" }
      );

      const resultado = await response.json();

      if (!response.ok) {
        throw new Error(
          resultado.error || "No se pudo restablecer la contraseña."
        );
      }

      setPasswordTemporal({
        nombre: usuario.nombre,
        email: usuario.email,
        password: resultado.password,
        dias: resultado.dias,
      });

      await cargarUsuarios();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al restablecer la contraseña."
      );
    } finally {
      setCambiandoEstado(null);
    }
  };

  const cambiarEstado = async (usuario: Usuario) => {
    const accion = usuario.activo ? "desactivar" : "activar";

    const confirmado = await pedirConfirmacion(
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

  const resumen = [
    {
      titulo: "Total de usuarios",
      valor: usuarios.length,
      icono: Users,
      color: "text-teal-600",
    },
    {
      titulo: "Usuarios activos",
      valor: totalActivos,
      icono: ShieldCheck,
      color: "text-emerald-600",
    },
    {
      titulo: "Usuarios inactivos",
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
              <UserCog size={25} />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Usuarios
              </h1>
              <p className="text-sm text-slate-500">
                Administra las cuentas y los permisos del sistema.
              </p>
            </div>
          </div>

          <Link href="/usuarios/nuevo" className="btn btn-primario">
            <UserPlus size={18} />
            Nuevo usuario
          </Link>
        </div>

        {/* MENSAJES */}
        {error && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <div className="flex items-start gap-3">
              <XCircle size={19} className="mt-0.5 shrink-0" />
              <p>{error}</p>
            </div>
            <button
              onClick={() => setError("")}
              aria-label="Cerrar mensaje"
              className="shrink-0 rounded p-0.5 transition hover:bg-red-100"
            >
              <X size={17} />
            </button>
          </div>
        )}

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
                  Usuarios registrados
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Consulta las cuentas y los roles asignados.
                </p>
              </div>

              <button
                type="button"
                onClick={cargarUsuarios}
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
                placeholder="Buscar por nombre, correo o rol..."
                className="campo w-full pl-10 pr-4"
              />
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {[
                { valor: "activos", etiqueta: "Activos", total: totalActivos },
                { valor: "inactivos", etiqueta: "Inactivos", total: totalInactivos },
                { valor: "todos", etiqueta: "Todos", total: usuarios.length },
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
              <p className="mt-3 text-sm">Cargando usuarios...</p>
            </div>
          ) : usuariosFiltrados.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <UserCog size={25} />
              </div>
              <h3 className="mt-4 font-semibold text-slate-800">
                No se encontraron usuarios
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {busqueda || filtroEstado !== "todos"
                  ? "Prueba con otra búsqueda o cambia el filtro."
                  : "Todavía no hay usuarios registrados."}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="tabla min-w-175">
                  <thead>
                    <tr>
                      <th>Usuario</th>
                      <th>Rol</th>
                      <th>Fecha de registro</th>
                      <th className="text-right">Acciones</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {usuariosFiltrados.map((usuario) => (
                      <tr
                        key={usuario.id}
                        className="transition hover:bg-slate-50/70"
                      >
                        {/* USUARIO */}
                        <td>
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-sm font-semibold text-teal-700">
                              {usuario.nombre.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-800">
                                {usuario.nombre}
                              </p>
                              <p className="text-xs text-slate-400">
                                {usuario.email || "Correo no disponible"}
                              </p>
                              <span
                                className={`badge mt-1 px-2 py-0.5 font-medium ${
                                  usuario.activo
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {usuario.activo ? "Activo" : "Inactivo"}
                              </span>
                              {usuario.bloqueado_hasta && (
                                <span
                                  className="badge mt-1 ml-1 bg-amber-50 px-2 py-0.5 font-medium text-amber-700"
                                  title={`Bloqueado por intentos fallidos hasta las ${new Date(
                                    usuario.bloqueado_hasta
                                  ).toLocaleTimeString("es-EC", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}`}
                                >
                                  Bloqueado
                                </span>
                              )}
                              {usuario.activo && usuario.acceso && (
                                <span
                                  className={`badge mt-1 ml-1 px-2 py-0.5 font-medium ${
                                    ETIQUETA_ACCESO[usuario.acceso].color
                                  }`}
                                  title={`${ETIQUETA_ACCESO[usuario.acceso].detalle}${
                                    usuario.temporal_vence
                                      ? ` ${usuario.acceso === "caducada" ? "Venció" : "Vence"} el ${formatoFecha(usuario.temporal_vence)}.`
                                      : ""
                                  }`}
                                >
                                  {ETIQUETA_ACCESO[usuario.acceso].texto}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* ROL */}
                        <td>
                          <span className={`badge ${colorRol(usuario.rol)}`}>
                            {nombreRol(usuario.rol)}
                          </span>
                        </td>

                        {/* REGISTRO */}
                        <td className="text-sm text-slate-600">
                          {formatoFecha(usuario.created_at)}
                        </td>

                        {/* ACCIONES */}
                        <td>
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => abrirEdicion(usuario)}
                              title="Editar usuario"
                              className={claseAccion}
                            >
                              <Pencil size={16} />
                            </button>

                            {usuario.bloqueado_hasta && (
                              <button
                                type="button"
                                onClick={() => desbloquear(usuario)}
                                disabled={cambiandoEstado === usuario.id}
                                title="Desbloquear (intentos fallidos de inicio de sesión)"
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-amber-200 text-amber-700 transition hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <LockOpen size={16} />
                              </button>
                            )}

                            {usuario.activo && usuario.id !== miId && (
                              <button
                                type="button"
                                onClick={() => restablecerPassword(usuario)}
                                disabled={cambiandoEstado === usuario.id}
                                title="Restablecer contraseña"
                                className={`${claseAccion} disabled:cursor-not-allowed disabled:opacity-50`}
                              >
                                <KeyRound size={16} />
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => cambiarEstado(usuario)}
                              disabled={cambiandoEstado === usuario.id}
                              title={usuario.activo ? "Desactivar usuario" : "Activar usuario"}
                              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                usuario.activo
                                  ? "border-slate-200 text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                  : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                              }`}
                            >
                              {cambiandoEstado === usuario.id ? (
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
                  Mostrando {usuariosFiltrados.length} de {usuarios.length} usuarios
                </span>
              </div>
            </>
          )}
        </section>
      </div>

      {passwordTemporal && (
        <PasswordTemporalModal
          datos={passwordTemporal}
          alCerrar={() => setPasswordTemporal(null)}
        />
      )}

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
                  className="campo w-full"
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
                  className="campo w-full"
                >
                  <option value="administrador">Administrador</option>
                  <option value="operador">Operador</option>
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
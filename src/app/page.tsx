"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  LayoutDashboard,
  FileText,
  Fuel,
  Users,
  UserRound,
  CarFront,
  Tags,
  Map,
  UserCog,
  Plus,
  ArrowUpRight,
  Clock3,
  CheckCircle2,
  XCircle,
  Truck,
  LogOut,
  ClipboardList,
  FileSpreadsheet,
  RefreshCw,
  ChartColumn,
} from "lucide-react";

type Rol = "administrador" | "operador";

type Orden = {
  id: string;
  numero_orden: number | string;
  fecha: string;
  nombre_conductor: string | null;
  placa_vehiculo: string | null;
  destino: string | null;
  nombre_ruta?: string | null;
  estado: string;
};

const menuBase = [
  {
    label: "Panel principal",
    icon: LayoutDashboard,
    href: "/",
  },
  {
    label: "Órdenes de Movilización",
    icon: FileText,
    href: "/ordenes",
  },
  {
    label: "Órdenes de Combustible",
    icon: Fuel,
    href: "/ordenes-combustible",
  },
];

const menuAdministrador = [
  {
    label: "Conductores",
    icon: Users,
    href: "/conductores",
  },
  {
    label: "Funcionarios",
    icon: UserRound,
    href: "/funcionarios",
  },
  {
    label: "Vehículos",
    icon: CarFront,
    href: "/vehiculos",
  },
  {
    label: "Tipos de vehículos",
    icon: Tags,
    href: "/tipos-vehiculo",
  },
  {
    label: "Rutas",
    icon: Map,
    href: "/rutas",
  },
  {
    label: "Usuarios",
    icon: UserCog,
    href: "/usuarios",
  },
  {
    label: "Reportes",
    icon: FileSpreadsheet,
    href: "/reportes",
  },
  {
    label: "Dashboard",
    icon: ChartColumn,
    href: "/dashboard",
  },
];

function StatusBadge({ status }: { status: string }) {
  const estados: Record<string, { label: string; style: string }> = {
    borrador: {
      label: "Borrador",
      style: "bg-slate-100 text-slate-700",
    },
    pendiente: {
      label: "Pendiente",
      style: "bg-amber-50 text-amber-700",
    },
    aprobada: {
      label: "Aprobada",
      style: "bg-emerald-50 text-emerald-700",
    },
    rechazada: {
      label: "Rechazada",
      style: "bg-red-50 text-red-700",
    },
    anulada: {
      label: "Anulada",
      style: "bg-gray-100 text-gray-600",
    },
  };

  const estado = estados[status] ?? {
    label: status || "Sin estado",
    style: "bg-gray-100 text-gray-700",
  };

  return (
    <span
      className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${estado.style}`}
    >
      {estado.label}
    </span>
  );
}

function formatearFecha(fecha: string) {
  if (!fecha) return "—";

  const [year, month, day] = fecha.split("-");

  if (!year || !month || !day) return fecha;

  return `${day}/${month}/${year}`;
}

export default function Home() {
  const router = useRouter();
  const pathname = usePathname();

  const [nombre, setNombre] = useState("Usuario");
  const [rol, setRol] = useState<Rol | null>(null);
  const [ordenes, setOrdenes] = useState<Orden[]>([]);
  const [loadingUser, setLoadingUser] = useState(true);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [errorOrdenes, setErrorOrdenes] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    async function cargarPanel() {
      const supabase = createClient();
      let redirigiendo = false;

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          redirigiendo = true;
          router.replace("/login");
          return;
        }

        const { data: profile, error } = await supabase
          .from("profiles")
          .select("nombre, rol, activo")
          .eq("id", user.id)
          .maybeSingle();

        if (error || !profile || !profile.activo) {
          await supabase.auth.signOut();
          redirigiendo = true;
          router.replace("/login");
          return;
        }

        if (
          profile.rol !== "administrador" &&
          profile.rol !== "operador"
        ) {
          await supabase.auth.signOut();
          redirigiendo = true;
          router.replace("/login");
          return;
        }

        setNombre(profile.nombre || "Usuario");
        setRol(profile.rol as Rol);

        const response = await fetch("/api/ordenes", {
          method: "GET",
          cache: "no-store",
        });

        const resultado = await response.json();

        if (!response.ok) {
          throw new Error(
            resultado.error || "No fue posible cargar las órdenes."
          );
        }

        setOrdenes(resultado.data ?? []);
      } catch (error) {
        console.error("Error cargando el panel:", error);

        setErrorOrdenes(
          error instanceof Error
            ? error.message
            : "Ocurrió un error al cargar el panel."
        );
      } finally {
        if (!redirigiendo) {
          setLoadingOrders(false);
          setLoadingUser(false);
        }
      }
    }

    void cargarPanel();
  }, [router]);

  async function cerrarSesion() {
    setLoggingOut(true);

    const supabase = createClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Error al cerrar sesión:", error.message);
      setLoggingOut(false);
      return;
    }

    router.replace("/login");
    router.refresh();
  }

  const menuSecciones = [
    {
      titulo: "General",
      items: menuBase,
    },
    {
      titulo: "Administración",
      items:
        rol === "administrador"
          ? menuAdministrador.slice(0, 5)
          : [],
    },
    {
      titulo: "Análisis",
      items:
        rol === "administrador"
          ? menuAdministrador.slice(5)
          : [],
    },
  ].filter((seccion) => seccion.items.length > 0);

  const estadisticas = [
    {
      title: "Órdenes registradas",
      value: ordenes.length,
      description: "Total de órdenes disponibles",
      icon: ClipboardList,
      color: "bg-teal-50 text-teal-700",
    },
    {
      title: "Pendientes",
      value: ordenes.filter((orden) => orden.estado === "pendiente").length,
      description: "Órdenes pendientes",
      icon: Clock3,
      color: "bg-amber-50 text-amber-700",
    },
    {
      title: "Aprobadas",
      value: ordenes.filter((orden) => orden.estado === "aprobada").length,
      description: "Órdenes aprobadas",
      icon: CheckCircle2,
      color: "bg-emerald-50 text-emerald-700",
    },
    {
      title: "Rechazadas",
      value: ordenes.filter((orden) => orden.estado === "rechazada").length,
      description: "Órdenes rechazadas",
      icon: XCircle,
      color: "bg-red-50 text-red-700",
    },
  ];

  const ordenesRecientes = ordenes.slice(0, 6);

  if (loadingUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-teal-600 border-t-transparent" />
          <p className="text-sm font-medium text-slate-500">
            Cargando sistema...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* NAVEGACIÓN LATERAL */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col bg-[#142D3B] text-white lg:flex">
        <div className="flex h-20 items-center gap-3 border-b border-white/10 px-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500">
            <Truck size={23} />
          </div>

          <div>
            <h1 className="text-sm font-bold">MOVILIZACIÓN</h1>
            <p className="text-xs text-slate-400">
              Sistema institucional
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-6">
          <nav className="space-y-7">
            {menuSecciones.map((seccion) => (
              <div key={seccion.titulo}>
                <p className="mb-3 px-4 text-[10px] font-bold uppercase tracking-[2px] text-slate-400">
                  {seccion.titulo}
                </p>

                <div className="space-y-1">
                  {seccion.items.map((item) => {
                    const Icon = item.icon;

                    const activo =
                      item.href === "/"
                        ? pathname === "/"
                        : pathname === item.href ||
                          pathname.startsWith(`${item.href}/`);

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition ${
                          activo
                            ? "bg-teal-600 text-white shadow-sm"
                            : "text-slate-300 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        <Icon size={19} />
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-auto border-t border-white/10 p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-700 font-bold">
              {nombre.charAt(0).toUpperCase()}
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{nombre}</p>
              <p className="text-xs capitalize text-slate-400">{rol}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* CONTENIDO PRINCIPAL */}
      <main className="min-h-screen lg:ml-64">
        {/* ENCABEZADO */}
        <header className="sticky top-0 z-10 flex min-h-20 items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 md:px-8">
          <div>
            <h2 className="text-lg font-bold text-slate-800">
              Panel principal
            </h2>
            <p className="hidden text-xs text-slate-500 sm:block">
              Gestión de órdenes de movilización
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-slate-700">
                {nombre}
              </p>
              <p className="text-xs capitalize text-slate-400">{rol}</p>
            </div>

            <button
              onClick={cerrarSesion}
              disabled={loggingOut}
              className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
            >
              <LogOut size={18} />
              <span className="hidden sm:inline">
                {loggingOut ? "Saliendo..." : "Salir"}
              </span>
            </button>
          </div>
        </header>

        {/* NAVEGACIÓN MÓVIL */}
        <nav className="space-y-4 border-b border-slate-200 bg-white px-5 py-4 lg:hidden">
          {menuSecciones.map((seccion) => (
            <div key={seccion.titulo}>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[2px] text-slate-400">
                {seccion.titulo}
              </p>

              <div className="flex flex-wrap gap-2">
                {seccion.items.map((item) => {
                  const Icon = item.icon;

                  const activo =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname === item.href ||
                        pathname.startsWith(`${item.href}/`);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition ${
                        activo
                          ? "bg-teal-600 text-white"
                          : "bg-slate-50 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      <Icon size={16} />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* PANEL */}
        <div className="space-y-8 p-5 md:p-8">
          {/* BIENVENIDA */}
          <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-2xl font-bold text-slate-800">
                Bienvenido al sistema
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                {rol === "administrador"
                  ? "Administra las órdenes y los recursos institucionales."
                  : "Consulta y gestiona tus órdenes de movilización."}
              </p>
            </div>

            {(rol === "administrador" || rol === "operador") && (
              <Link
                href="/ordenes/nueva"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
              >
                <Plus size={18} />
                Nueva orden
              </Link>
            )}
          </section>

          {/* ESTADÍSTICAS REALES */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {estadisticas.map((stat) => {
              const Icon = stat.icon;

              return (
                <div
                  key={stat.title}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-slate-500">
                      {stat.title}
                    </p>

                    <div className={`rounded-lg p-2.5 ${stat.color}`}>
                      <Icon size={21} />
                    </div>
                  </div>

                  <h4 className="mt-5 text-3xl font-bold text-slate-800">
                    {loadingOrders ? "—" : stat.value}
                  </h4>

                  <p className="mt-1 text-xs text-slate-400">
                    {stat.description}
                  </p>
                </div>
              );
            })}
          </section>

          {/* ACCESOS ADMINISTRATIVOS */}
          {rol === "administrador" && (
            <section>
              <div className="mb-4">
                <h3 className="font-bold text-slate-800">
                  Administración
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Accesos a los módulos de gestión del sistema
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {menuAdministrador.map((item) => {
                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-teal-300 hover:shadow-md"
                    >
                      <div className="rounded-lg bg-teal-50 p-3 text-teal-700">
                        <Icon size={22} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-800">
                          {item.label}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          Administrar módulo
                        </p>
                      </div>

                      <ArrowUpRight
                        size={17}
                        className="shrink-0 text-slate-400"
                      />
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {/* ÓRDENES RECIENTES */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center">
              <div>
                <h3 className="font-bold text-slate-800">
                  Órdenes recientes
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Últimas órdenes registradas en el sistema
                </p>
              </div>

              <Link
                href="/ordenes"
                className="flex items-center gap-2 text-sm font-semibold text-teal-700 hover:text-teal-800"
              >
                Ver todas
                <ArrowUpRight size={16} />
              </Link>
            </div>

            {errorOrdenes ? (
              <div className="flex flex-col items-center gap-3 px-5 py-10 text-center">
                <p className="text-sm text-red-600">{errorOrdenes}</p>

                <button
                  onClick={() => window.location.reload()}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  <RefreshCw size={16} />
                  Volver a cargar
                </button>
              </div>
            ) : loadingOrders ? (
              <div className="flex items-center justify-center gap-3 px-5 py-12 text-sm text-slate-500">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-teal-600 border-t-transparent" />
                Cargando órdenes...
              </div>
            ) : ordenesRecientes.length === 0 ? (
              <div className="flex flex-col items-center px-5 py-12 text-center">
                <FileText size={32} className="text-slate-300" />
                <p className="mt-3 text-sm font-semibold text-slate-700">
                  No hay órdenes registradas
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Cuando se registren órdenes aparecerán aquí.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-4">N.º Orden</th>
                      <th className="px-5 py-4">Conductor</th>
                      <th className="px-5 py-4">Vehículo</th>
                      <th className="px-5 py-4">Destino</th>
                      <th className="px-5 py-4">Fecha</th>
                      <th className="px-5 py-4">Estado</th>
                      <th className="px-5 py-4">Detalle</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {ordenesRecientes.map((orden) => (
                      <tr
                        key={orden.id}
                        className="transition hover:bg-slate-50"
                      >
                        <td className="whitespace-nowrap px-5 py-4 font-semibold text-teal-700">
                          {orden.numero_orden}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 font-medium text-slate-700">
                          {orden.nombre_conductor || "—"}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                          {orden.placa_vehiculo || "—"}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                          {orden.destino || orden.nombre_ruta || "—"}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-slate-500">
                          {formatearFecha(orden.fecha)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4">
                          <StatusBadge status={orden.estado} />
                        </td>

                        <td className="whitespace-nowrap px-5 py-4">
                          <Link
                            href={`/ordenes/${orden.id}`}
                            className="font-semibold text-teal-700 hover:text-teal-900"
                          >
                            Ver orden
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <footer className="pb-3 text-center text-xs text-slate-400">
            Sistema de Gestión de Órdenes de Movilización
            <br />
            Ministerio de Infraestructura y Tecnología
          </footer>
        </div>
      </main>
    </div>
  );
}
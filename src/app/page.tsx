"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  FileText,
  Users,
  UserRound,
  CarFront,
  Tags,
  Receipt,
  Map,
  UserCog,
  Plus,
  ArrowUpRight,
  Clock3,
  CheckCircle2,
  XCircle,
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
    label: "Compras de combustible",
    icon: Receipt,
    href: "/compras-combustible",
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
      style: "bg-slate-200 text-slate-600",
    },
  };

  const estado = estados[status] ?? {
    label: status || "Sin estado",
    style: "bg-gray-100 text-gray-700",
  };

  return (
    <span
      className={`badge ${estado.style}`}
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

  const [nombre, setNombre] = useState("Usuario");
  const [rol, setRol] = useState<Rol | null>(null);
  const [ordenes, setOrdenes] = useState<Orden[]>([]);
  const [loadingUser, setLoadingUser] = useState(true);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [errorOrdenes, setErrorOrdenes] = useState("");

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
      <main>
        {/* PANEL */}
        <div className="space-y-8 p-5 md:p-8">
          {/* BIENVENIDA */}
          <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-2xl font-bold text-slate-800">
                Bienvenido, {nombre}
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
                className="btn btn-primario"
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
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>N.º Orden</th>
                      <th>Conductor</th>
                      <th>Vehículo</th>
                      <th>Destino</th>
                      <th>Fecha</th>
                      <th>Estado</th>
                      <th>Detalle</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {ordenesRecientes.map((orden) => (
                      <tr
                        key={orden.id}
                        className="transition hover:bg-slate-50"
                      >
                        <td className="whitespace-nowrap font-semibold text-teal-700">
                          {orden.numero_orden}
                        </td>

                        <td className="whitespace-nowrap font-medium text-slate-700">
                          {orden.nombre_conductor || "—"}
                        </td>

                        <td className="whitespace-nowrap text-slate-600">
                          {orden.placa_vehiculo || "—"}
                        </td>

                        <td className="whitespace-nowrap text-slate-600">
                          {orden.destino || orden.nombre_ruta || "—"}
                        </td>

                        <td className="whitespace-nowrap text-slate-500">
                          {formatearFecha(orden.fecha)}
                        </td>

                        <td className="whitespace-nowrap">
                          <StatusBadge status={orden.estado} />
                        </td>

                        <td className="whitespace-nowrap">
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
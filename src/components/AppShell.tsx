"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { obtenerSesion, olvidarSesion } from "@/lib/sesion-cliente";
import CampanaAvisos from "@/components/CampanaAvisos";
import AvisoGuardado from "@/components/AvisoGuardado";
import CierreInactividad from "@/components/CierreInactividad";
import {
  LayoutDashboard,
  FileText,
  Fuel,
  Users,
  UserRound,
  CarFront,
  Tags,
  Receipt,
  Map,
  UserCog,
  CircleUserRound,
  FileSpreadsheet,
  ChartColumn,
  Truck,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  type LucideIcon,
} from "lucide-react";

type Rol = "administrador" | "operador";

type ItemMenu = {
  label: string;
  icon: LucideIcon;
  href: string;
};

const menuGeneral: ItemMenu[] = [
  { label: "Panel principal", icon: LayoutDashboard, href: "/" },
  { label: "Órdenes de Movilización", icon: FileText, href: "/ordenes" },
  { label: "Órdenes de Combustible", icon: Fuel, href: "/ordenes-combustible" },
  { label: "Mi perfil", icon: CircleUserRound, href: "/perfil" },
];

const menuAdministracion: ItemMenu[] = [
  { label: "Conductores", icon: Users, href: "/conductores" },
  { label: "Funcionarios", icon: UserRound, href: "/funcionarios" },
  { label: "Vehículos", icon: CarFront, href: "/vehiculos" },
  { label: "Tipos de vehículos", icon: Tags, href: "/tipos-vehiculo" },
  { label: "Compras de combustible", icon: Receipt, href: "/compras-combustible" },
  { label: "Rutas", icon: Map, href: "/rutas" },
  { label: "Usuarios", icon: UserCog, href: "/usuarios" },
];

const menuAnalisis: ItemMenu[] = [
  { label: "Reportes", icon: FileSpreadsheet, href: "/reportes" },
  { label: "Dashboard", icon: ChartColumn, href: "/dashboard" },
];

// Pantallas que se muestran sin la barra lateral.
const rutasSinMenu = ["/login", "/cambiar-password"];

const CLAVE_MENU = "menu-lateral-abierto";

// Preferencia del menú en escritorio, guardada en localStorage.
const oyentesMenu = new Set<() => void>();

function suscribirMenu(oyente: () => void) {
  oyentesMenu.add(oyente);
  return () => {
    oyentesMenu.delete(oyente);
  };
}

function leerMenuAbierto() {
  return window.localStorage.getItem(CLAVE_MENU) !== "0";
}

function guardarMenuAbierto(abierto: boolean) {
  window.localStorage.setItem(CLAVE_MENU, abierto ? "1" : "0");
  oyentesMenu.forEach((oyente) => oyente());
}

export default function AppShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  if (!pathname || rutasSinMenu.includes(pathname)) {
    return <>{children}</>;
  }

  return <ShellConMenu pathname={pathname}>{children}</ShellConMenu>;
}

function ShellConMenu({
  pathname,
  children,
}: {
  pathname: string;
  children: React.ReactNode;
}) {
  const router = useRouter();

  const [nombre, setNombre] = useState("Usuario");
  const [rol, setRol] = useState<Rol | null>(null);
  const [saliendo, setSaliendo] = useState(false);

  // Escritorio: el menú empieza abierto y se recuerda la preferencia.
  const abiertoEscritorio = useSyncExternalStore(
    suscribirMenu,
    leerMenuAbierto,
    () => true
  );
  // Móvil: el menú es un panel que se abre encima del contenido.
  const [abiertoMovil, setAbiertoMovil] = useState(false);

  useEffect(() => {
    let activo = true;

    async function cargarPerfil() {
      // La misma consulta la reutilizan las pantallas: no se repite.
      const sesion = await obtenerSesion();

      if (!activo || !sesion) return;

      setNombre(sesion.nombre);
      setRol(sesion.rol);
    }

    void cargarPerfil();

    return () => {
      activo = false;
    };
  }, []);

  // Cerrar el panel móvil con la tecla Escape.
  useEffect(() => {
    if (!abiertoMovil) return;

    function alPresionar(evento: KeyboardEvent) {
      if (evento.key === "Escape") setAbiertoMovil(false);
    }

    window.addEventListener("keydown", alPresionar);
    return () => window.removeEventListener("keydown", alPresionar);
  }, [abiertoMovil]);

  function alternarEscritorio() {
    guardarMenuAbierto(!abiertoEscritorio);
  }

  async function cerrarSesion() {
    setSaliendo(true);

    const supabase = createClient();
    const { error } = await supabase.auth.signOut();
    olvidarSesion();

    if (error) {
      console.error("Error al cerrar sesión:", error.message);
      setSaliendo(false);
      return;
    }

    router.replace("/login");
    router.refresh();
  }

  const secciones = [
    { titulo: "General", items: menuGeneral },
    {
      titulo: "Administración",
      items: rol === "administrador" ? menuAdministracion : [],
    },
    {
      titulo: "Análisis",
      items: rol === "administrador" ? menuAnalisis : [],
    },
  ].filter((seccion) => seccion.items.length > 0);

  function estaActivo(href: string) {
    return href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(`${href}/`);
  }

  const inicial = nombre.charAt(0).toUpperCase();

  return (
    <div className="min-h-screen bg-slate-50">
      {/* FONDO OSCURO (MÓVIL) */}
      <div
        aria-hidden="true"
        onClick={() => setAbiertoMovil(false)}
        className={`fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-[1px] transition-opacity lg:hidden print:hidden ${
          abiertoMovil ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      {/* BARRA LATERAL */}
      <aside
        id="menu-lateral"
        aria-label="Menú principal"
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-[#142D3B] text-white shadow-xl transition-transform duration-300 ease-in-out print:hidden lg:shadow-none ${
          abiertoMovil ? "translate-x-0" : "-translate-x-full"
        } ${abiertoEscritorio ? "lg:translate-x-0" : "lg:-translate-x-full"}`}
      >
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-white/10 px-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-500">
            <Truck size={20} />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">MOVILIZACIÓN</p>
            <p className="text-xs text-slate-400">Sistema institucional</p>
          </div>

          {/* Cerrar en móvil */}
          <button
            type="button"
            onClick={() => setAbiertoMovil(false)}
            aria-label="Cerrar menú"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X size={20} />
          </button>

          {/* Ocultar en escritorio */}
          <button
            type="button"
            onClick={alternarEscritorio}
            aria-label="Ocultar menú"
            title="Ocultar menú"
            className="hidden rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white lg:block"
          >
            <PanelLeftClose size={20} />
          </button>
        </div>

        <nav className="flex-1 space-y-7 overflow-y-auto px-3 py-6">
          {secciones.map((seccion) => (
            <div key={seccion.titulo}>
              <p className="mb-3 px-4 text-[10px] font-bold uppercase tracking-[2px] text-slate-400">
                {seccion.titulo}
              </p>

              <div className="space-y-1">
                {seccion.items.map((item) => {
                  const Icon = item.icon;
                  const activo = estaActivo(item.href);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={activo ? "page" : undefined}
                      onClick={() => setAbiertoMovil(false)}
                      className={`flex items-center gap-3 rounded-lg px-4 py-2.5 text-sm font-medium transition ${
                        activo
                          ? "bg-teal-600 text-white shadow-sm"
                          : "text-slate-300 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <Icon size={19} className="shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-white/10 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-700 font-bold">
              {inicial}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{nombre}</p>
              <p className="text-xs capitalize text-slate-400">
                {rol ?? "—"}
              </p>
            </div>

            <button
              type="button"
              onClick={cerrarSesion}
              disabled={saliendo}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-red-500/15 hover:text-red-300 disabled:opacity-50"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>

      {/* CONTENIDO */}
      <div
        className={`flex min-h-screen flex-col transition-[padding] duration-300 ease-in-out print:pl-0 ${
          abiertoEscritorio ? "lg:pl-64" : "lg:pl-0"
        }`}
      >
        {/* BARRA SUPERIOR */}
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur print:hidden sm:px-6">
          {/* Abrir en móvil */}
          <button
            type="button"
            onClick={() => setAbiertoMovil(true)}
            aria-label="Abrir menú"
            aria-controls="menu-lateral"
            aria-expanded={abiertoMovil}
            className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 lg:hidden"
          >
            <Menu size={20} />
          </button>

          {/* Mostrar en escritorio (solo cuando está oculto) */}
          {!abiertoEscritorio && (
            <button
              type="button"
              onClick={alternarEscritorio}
              aria-label="Mostrar menú"
              aria-controls="menu-lateral"
              aria-expanded={false}
              title="Mostrar menú"
              className="hidden rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 lg:block"
            >
              <PanelLeftOpen size={20} />
            </button>
          )}

          <div
            className={`flex items-center gap-2 ${
              abiertoEscritorio ? "lg:hidden" : ""
            }`}
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-600 text-white">
              <Truck size={15} />
            </div>
            <span className="text-sm font-bold text-slate-800">
              MOVILIZACIÓN
            </span>
          </div>

          <div className="ml-auto flex items-center gap-3">
            <CampanaAvisos pathname={pathname} />

            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-slate-700">{nombre}</p>
              <p className="text-xs capitalize text-slate-400">
                {rol ?? "—"}
              </p>
            </div>

            <Link
              href="/perfil"
              aria-label="Mi perfil"
              title="Mi perfil"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-600 text-sm font-bold text-white transition hover:bg-teal-700"
            >
              {inicial}
            </Link>
          </div>
        </header>

        <AvisoGuardado />
        <CierreInactividad />
        <div className="app-contenido flex-1">{children}</div>
      </div>
    </div>
  );
}

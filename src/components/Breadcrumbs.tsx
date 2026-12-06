
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Home } from "lucide-react";

const nombresRutas: Record<string, string> = {
  dashboard: "Dashboard",
  ordenes: "Órdenes",
  nueva: "Nueva orden",
  editar: "Editar",
  conductores: "Conductores",
  funcionarios: "Funcionarios",
  vehiculos: "Vehículos",
  rutas: "Rutas",
  usuarios: "Usuarios",
  reportes: "Reportes",
  login: "Iniciar sesión",
  "cambiar-password": "Cambiar contraseña",
};

export default function Breadcrumbs() {
  const pathname = usePathname();

  if (!pathname || pathname === "/" || pathname === "/login") {
    return null;
  }

  const segmentos = pathname.split("/").filter(Boolean);

    const elementos = segmentos.map((segmento, index) => {
    const href = `/${segmentos.slice(0, index + 1).join("/")}`;

    const esIdentificador =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        segmento
      );

    const nombre = esIdentificador
      ? segmentos[index - 1] === "ordenes"
        ? "Detalle de orden"
        : "Detalle"
      : nombresRutas[segmento] ||
        (segmento.includes("-")
          ? segmento
              .split("-")
              .map(
                (palabra) =>
                  palabra.charAt(0).toUpperCase() + palabra.slice(1)
              )
              .join(" ")
          : segmento);

    return {
      href,
      nombre,
      ultimo: index === segmentos.length - 1,
    };
  });

  return (
    <nav
      aria-label="Migas de pan"
      className="mb-5 flex flex-wrap items-center gap-2 text-sm"
    >
      <Link
        href="/"
        className="flex items-center gap-1.5 text-slate-500 transition hover:text-teal-700"
      >
        <Home size={16} />
        <span>Inicio</span>
      </Link>

      {elementos.map((elemento) => (
        <div
          key={elemento.href}
          className="flex items-center gap-2"
        >
          <ChevronRight
            size={15}
            className="text-slate-400"
          />

          {elemento.ultimo ? (
            <span
              aria-current="page"
              className="font-semibold text-teal-700"
            >
              {elemento.nombre}
            </span>
          ) : (
            <Link
              href={elemento.href}
              className="text-slate-500 transition hover:text-teal-700"
            >
              {elemento.nombre}
            </Link>
          )}
        </div>
      ))}
    </nav>
  );
}

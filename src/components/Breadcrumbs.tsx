
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Home } from "lucide-react";

const nombresRutas: Record<string, string> = {
  dashboard: "Dashboard",
  ordenes: "Órdenes",
  "ordenes-combustible": "Órdenes de Combustible",
  "compras-combustible": "Compras Combustible",
  tickets: "Tickets",
  nueva: "Nueva orden",
  nuevo: "Nueva compra",
  editar: "Editar",
  conductores: "Conductores",
  funcionarios: "Funcionarios",
  vehiculos: "Vehículos",
  rutas: "Rutas",
  usuarios: "Usuarios",
  perfil: "Mi perfil",
  reportes: "Reportes",
  login: "Iniciar sesión",
  "cambiar-password": "Cambiar contraseña",
};

const esIdentificador = (segmento: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    segmento
  );

export default function Breadcrumbs() {
  const pathname = usePathname();

  if (!pathname || pathname === "/" || pathname === "/login") {
    return null;
  }

  const segmentos = pathname.split("/").filter(Boolean);

  const elementos = segmentos
    .map((segmento, index) => {
      // La compra no tiene una página de detalle independiente.
      // Por eso omitimos su UUID de las migas de pan.
      if (
        esIdentificador(segmento) &&
        segmentos[index - 1] === "compras-combustible"
      ) {
        return null;
      }

      const href = `/${segmentos.slice(0, index + 1).join("/")}`;

      const nombre = esIdentificador(segmento)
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
    })
    .filter((elemento) => elemento !== null);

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
          <ChevronRight size={15} className="text-slate-400" />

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

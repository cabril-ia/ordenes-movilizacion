"use client";

import { Suspense, useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, X } from "lucide-react";

// =====================================================
// AVISO "GUARDADO CORRECTAMENTE"
// =====================================================
// Al crear o editar algo, el formulario vuelve a la lista con
// ?aviso=<código> (ver urlConAviso). Este componente, que está en el
// AppShell, muestra el mensaje unos segundos y luego quita el parámetro
// de la dirección para que no vuelva a salir al recargar.
//
// Solo se muestran mensajes de esta lista: el texto nunca viene de la URL.

const AVISOS = {
  "orden-creada": "Orden de movilización creada correctamente.",
  "orden-actualizada": "Orden de movilización actualizada correctamente.",
  "combustible-creada": "Orden de combustible creada correctamente.",
  "combustible-actualizada": "Orden de combustible actualizada correctamente.",
  "compra-creada": "Compra de combustible creada correctamente.",
  "compra-actualizada": "Compra de combustible actualizada correctamente.",
  "ruta-creada": "Ruta creada correctamente.",
  "ruta-actualizada": "Ruta actualizada correctamente.",
  "tipo-creado": "Tipo de vehículo creado correctamente.",
  "tipo-actualizado": "Tipo de vehículo actualizado correctamente.",
  "usuario-creado": "Usuario creado correctamente.",
} as const;

export type CodigoAviso = keyof typeof AVISOS;

const DURACION_MS = 4000;

// Dirección de la lista con el aviso, para usar en router.push.
export function urlConAviso(ruta: string, codigo: CodigoAviso) {
  return `${ruta}?aviso=${codigo}`;
}

function urlSinAviso(pathname: string, params: URLSearchParams) {
  const resto = new URLSearchParams(params);
  resto.delete("aviso");
  const consulta = resto.toString();
  return consulta ? `${pathname}?${consulta}` : pathname;
}

function Aviso() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const codigo = params.get("aviso");
  const texto = codigo ? AVISOS[codigo as CodigoAviso] : undefined;

  useEffect(() => {
    if (!codigo) return;

    // Un código desconocido se quita de inmediato, sin mostrar nada.
    const espera = setTimeout(
      () => router.replace(urlSinAviso(pathname, params), { scroll: false }),
      texto ? DURACION_MS : 0
    );

    return () => clearTimeout(espera);
  }, [codigo, texto, pathname, params, router]);

  if (!texto) return null;

  return (
    <div
      role="status"
      className="fixed right-4 top-4 z-[60] flex max-w-sm items-start gap-3 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-sm text-emerald-800 shadow-lg print:hidden"
    >
      <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" />
      <p className="font-medium">{texto}</p>
      <button
        type="button"
        onClick={() =>
          router.replace(urlSinAviso(pathname, params), { scroll: false })
        }
        aria-label="Cerrar aviso"
        className="ml-1 shrink-0 rounded p-0.5 text-emerald-700 hover:bg-emerald-50"
      >
        <X size={16} />
      </button>
    </div>
  );
}

// useSearchParams necesita Suspense para que Next pueda generar las páginas.
export default function AvisoGuardado() {
  return (
    <Suspense fallback={null}>
      <Aviso />
    </Suspense>
  );
}

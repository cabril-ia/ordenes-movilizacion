"use client";

import { useEffect, useState } from "react";

// =====================================================
// CARGA DE UN LISTADO PAGINADO DESDE LA API
// =====================================================
// Vuelve a consultar cuando cambia la URL (página, filtro o búsqueda)
// o cuando se llama a recargar(). Mientras carga conserva los datos
// anteriores para que la tabla no parpadee.

type Estado<T> = { clave: string; datos: T | null; error: string };

export function useListadoPaginado<T>(url: string | null, mensajeError: string) {
  const [recarga, setRecarga] = useState(0);
  const [estado, setEstado] = useState<Estado<T> | null>(null);

  const clave = url ? `${url}#${recarga}` : null;

  useEffect(() => {
    if (!url || !clave) return;

    let cancelado = false;

    async function cargar(direccion: string, claveActual: string) {
      try {
        const respuesta = await fetch(direccion, { cache: "no-store" });
        const datos = await respuesta.json();

        if (!respuesta.ok) {
          throw new Error(datos.error || mensajeError);
        }

        if (!cancelado) setEstado({ clave: claveActual, datos, error: "" });
      } catch (err) {
        if (!cancelado) {
          setEstado((anterior) => ({
            clave: claveActual,
            datos: anterior?.datos ?? null,
            error: err instanceof Error ? err.message : mensajeError,
          }));
        }
      }
    }

    void cargar(url, clave);

    return () => {
      cancelado = true;
    };
  }, [url, clave, mensajeError]);

  const actualizado = clave !== null && estado?.clave === clave;

  return {
    datos: estado?.datos ?? null,
    error: actualizado ? estado.error : "",
    // true solo la primera vez (todavía no hay nada que mostrar)
    cargandoInicial: !estado,
    // true mientras se trae una página nueva
    actualizando: clave !== null && !actualizado,
    recargar: () => setRecarga((n) => n + 1),
  };
}

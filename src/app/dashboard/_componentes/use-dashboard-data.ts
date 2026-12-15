import { useEffect, useState } from "react";
import { type Filtro } from "./tipos";

/* Carga de datos (una sola lógica para los 8 endpoints)              */
/* ------------------------------------------------------------------ */

export type EstadoCarga<T> = { clave: string; data: T | null; error: string };

export function useDashboardData<T>(
  endpoint: string,
  filtro: Filtro | null,
  intento: number,
  mensajeError: string,
  parametrosExtra = ""
) {
  const clave = filtro
    ? `/api/dashboard/${endpoint}?desde=${filtro.desde}&hasta=${filtro.hasta}${
        parametrosExtra ? `&${parametrosExtra}` : ""
      }&n=${intento}`
    : null;

  const [estado, setEstado] = useState<EstadoCarga<T> | null>(null);

  useEffect(() => {
    if (!clave) return;

    let cancelado = false;

    async function cargar(url: string, key: string) {
      try {
        const response = await fetch(url, { cache: "no-store" });
        const resultado = await response.json();

        if (!response.ok) {
          throw new Error(resultado.error || mensajeError);
        }

        if (!cancelado) {
          setEstado({ clave: key, data: resultado.data ?? null, error: "" });
        }
      } catch (error) {
        if (!cancelado) {
          setEstado({
            clave: key,
            data: null,
            error: error instanceof Error ? error.message : mensajeError,
          });
        }
      }
    }

    void cargar(clave.replace(/&n=\d+$/, ""), clave);

    return () => {
      cancelado = true;
    };
  }, [clave, mensajeError]);

  const actual =
    clave !== null && estado !== null && estado.clave === clave
      ? estado
      : null;

  return {
    data: actual ? actual.data : null,
    error: actual ? actual.error : "",
    loading: actual === null,
  };
}

// Lo que devuelve useDashboardData para un tipo de datos.
export type CargaDashboard<T> = ReturnType<typeof useDashboardData<T>>;

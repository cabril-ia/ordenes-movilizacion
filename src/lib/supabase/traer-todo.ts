import type { PostgrestError } from "@supabase/supabase-js";

// =====================================================
// CONSULTAS SIN EL LÍMITE DE 1000 FILAS DE SUPABASE
// =====================================================
// Supabase (PostgREST) devuelve como máximo 1000 filas por consulta y
// corta el resto sin avisar. Estas funciones piden los datos por páginas.
//
// IMPORTANTE: la consulta debe tener un orden estable. Si el orden puede
// repetirse (por ejemplo, por fecha), agrega al final .order("id").

const TAMANO_PAGINA = 1000;

// Cantidad de ids por cada .in(...). Con muchos ids la URL se vuelve
// demasiado larga y la consulta falla.
const TAMANO_LOTE_IDS = 150;

type Respuesta<T> = {
  data: T[] | null;
  error: PostgrestError | null;
};

export type ResultadoTodo<T> = {
  data: T[];
  error: PostgrestError | null;
};

// Uso:
//   const { data, error } = await traerTodo((desde, hasta) =>
//     supabase.from("tabla").select("...").order("id").range(desde, hasta)
//   );
export async function traerTodo<T>(
  consulta: (desde: number, hasta: number) => PromiseLike<Respuesta<T>>
): Promise<ResultadoTodo<T>> {
  const filas: T[] = [];

  for (let desde = 0; ; desde += TAMANO_PAGINA) {
    const { data, error } = await consulta(desde, desde + TAMANO_PAGINA - 1);

    if (error) return { data: [], error };

    filas.push(...(data ?? []));

    if (!data || data.length < TAMANO_PAGINA) {
      return { data: filas, error: null };
    }
  }
}

// Igual que traerTodo, pero divide una lista larga de ids en lotes
// para usarla en .in("columna", lote).
export async function traerTodoPorLotes<T>(
  ids: string[],
  consulta: (
    lote: string[],
    desde: number,
    hasta: number
  ) => PromiseLike<Respuesta<T>>
): Promise<ResultadoTodo<T>> {
  const filas: T[] = [];
  const unicos = Array.from(new Set(ids));

  for (let i = 0; i < unicos.length; i += TAMANO_LOTE_IDS) {
    const lote = unicos.slice(i, i + TAMANO_LOTE_IDS);
    const { data, error } = await traerTodo<T>((desde, hasta) =>
      consulta(lote, desde, hasta)
    );

    if (error) return { data: [], error };

    filas.push(...data);
  }

  return { data: filas, error: null };
}

"use client";

import { Fragment, useLayoutEffect, useState, type ReactNode } from "react";

// =====================================================
// PANTALLA QUE SIEMPRE EMPIEZA LIMPIA
// =====================================================
// Al navegar, Next.js no borra la pantalla anterior: la deja oculta con
// todo lo que tenía. En las listas es útil (se conserva la búsqueda),
// pero un formulario de "Nueva orden" volvía a abrirse con los datos de
// la orden anterior.
//
// Al salir de la pantalla, React ejecuta la limpieza del efecto: ahí se
// cambia la "key" y el contenido se crea de nuevo, vacío.

export default function EmpezarLimpio({ children }: { children: ReactNode }) {
  const [visita, setVisita] = useState(0);

  useLayoutEffect(() => {
    return () => setVisita((anterior) => anterior + 1);
  }, []);

  return <Fragment key={visita}>{children}</Fragment>;
}

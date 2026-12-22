"use client";

import { useLayoutEffect } from "react";

// =====================================================
// ESTILOS DE IMPRESIÓN DE UNA PANTALLA
// =====================================================
// Al navegar, Next.js no borra la pantalla anterior: la deja oculta. Si
// sus estilos están en una etiqueta <style>, siguen activos y afectan a
// la pantalla nueva (el PDF de movilización salía en blanco después de
// ver una orden de combustible).
//
// Este componente pone los estilos solo mientras la pantalla está a la
// vista: React ejecuta la limpieza del efecto también cuando la oculta.

export default function EstilosImpresion({ css }: { css: string }) {
  useLayoutEffect(() => {
    const etiqueta = document.createElement("style");
    etiqueta.textContent = css;
    document.head.appendChild(etiqueta);

    return () => etiqueta.remove();
  }, [css]);

  return null;
}

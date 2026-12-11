// =====================================================
// SEMÁFORO DE COMBUSTIBLE DISPONIBLE
// =====================================================
// Cambia aquí los valores (en galones) para ajustar el semáforo
// que aparece al crear una nueva orden de combustible.
//
//   - Verde:    galones disponibles >= verde
//   - Amarillo: galones disponibles >= amarillo (y menos que verde)
//   - Rojo:     galones disponibles <  amarillo
//   - Crítico:  galones disponibles <= critico (rojo con aviso urgente)

export const UMBRALES_COMBUSTIBLE = {
  verde: 100,
  amarillo: 50,
  critico: 20,
};

export type NivelCombustible = "verde" | "amarillo" | "rojo";

export function obtenerNivelCombustible(galones: number): {
  nivel: NivelCombustible;
  critico: boolean;
} {
  if (galones >= UMBRALES_COMBUSTIBLE.verde) {
    return { nivel: "verde", critico: false };
  }

  if (galones >= UMBRALES_COMBUSTIBLE.amarillo) {
    return { nivel: "amarillo", critico: false };
  }

  return {
    nivel: "rojo",
    critico: galones <= UMBRALES_COMBUSTIBLE.critico,
  };
}

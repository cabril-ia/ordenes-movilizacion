"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock } from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { olvidarSesion } from "@/lib/sesion-cliente";

// =====================================================
// CIERRE DE SESIÓN POR INACTIVIDAD
// =====================================================
// Si nadie usa la app durante 30 minutos, se cierra la sesión.
// 2 minutos antes aparece un aviso para seguir conectado.
//
// La última actividad se guarda en localStorage, así todas las pestañas
// abiertas comparten el mismo reloj: usar una pestaña mantiene viva la
// sesión en las demás. Si la computadora se suspende, al volver se revisa
// el tiempo real transcurrido.

const MINUTOS_INACTIVIDAD = 30;
const LIMITE_MS = MINUTOS_INACTIVIDAD * 60_000;
const AVISO_ANTES_MS = 2 * 60_000;
const CLAVE = "ordenes:ultima-actividad";

const EVENTOS_ACTIVIDAD = [
  "pointerdown",
  "pointermove",
  "keydown",
  "wheel",
  "scroll",
  "touchstart",
] as const;

function marcarActividad() {
  try {
    localStorage.setItem(CLAVE, String(Date.now()));
  } catch {
    // Sin localStorage (modo muy restringido): no se puede medir.
  }
}

function ultimaActividad() {
  try {
    const valor = Number(localStorage.getItem(CLAVE));
    return Number.isFinite(valor) && valor > 0 ? valor : Date.now();
  } catch {
    return Date.now();
  }
}

function formatoTiempo(ms: number) {
  const segundos = Math.max(0, Math.ceil(ms / 1000));
  const minutos = Math.floor(segundos / 60);
  return `${minutos}:${String(segundos % 60).padStart(2, "0")}`;
}

export default function CierreInactividad() {
  const router = useRouter();
  // Tiempo que falta para cerrar, solo cuando se muestra el aviso.
  const [restante, setRestante] = useState<number | null>(null);
  const cerrando = useRef(false);

  async function cerrarPorInactividad() {
    if (cerrando.current) return;
    cerrando.current = true;

    try {
      // "local": solo esta computadora, no las otras sesiones del usuario.
      await createClient().auth.signOut({ scope: "local" });
    } catch (error) {
      console.error("Error al cerrar sesión por inactividad:", error);
    } finally {
      olvidarSesion();
      router.replace("/login?motivo=inactividad");
      router.refresh();
    }
  }

  // Se llama desde el intervalo con la versión más reciente de la función.
  const alVencer = useEffectEvent(() => {
    void cerrarPorInactividad();
  });

  useEffect(() => {
    // Entrar a una página cuenta como actividad.
    marcarActividad();

    // Escribir en localStorage como mucho cada 5 segundos.
    let ultimaEscritura = Date.now();
    const alActuar = () => {
      const ahora = Date.now();
      if (ahora - ultimaEscritura < 5_000) return;
      ultimaEscritura = ahora;
      marcarActividad();
    };

    const revisar = () => {
      const falta = ultimaActividad() + LIMITE_MS - Date.now();

      if (falta <= 0) {
        alVencer();
        return;
      }

      setRestante(falta <= AVISO_ANTES_MS ? falta : null);
    };

    for (const evento of EVENTOS_ACTIVIDAD) {
      window.addEventListener(evento, alActuar, { passive: true });
    }
    document.addEventListener("visibilitychange", revisar);
    const intervalo = setInterval(revisar, 1000);

    return () => {
      for (const evento of EVENTOS_ACTIVIDAD) {
        window.removeEventListener(evento, alActuar);
      }
      document.removeEventListener("visibilitychange", revisar);
      clearInterval(intervalo);
    };
  }, []);

  if (restante === null) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4 print:hidden"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="titulo-inactividad"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
          <Clock size={24} />
        </div>
        <h2
          id="titulo-inactividad"
          className="text-lg font-semibold text-slate-800"
        >
          ¿Sigues ahí?
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Por seguridad, tu sesión se cerrará por inactividad en{" "}
          <strong className="tabular-nums text-slate-800">
            {formatoTiempo(restante)}
          </strong>
          .
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
          <button
            type="button"
            autoFocus
            onClick={() => {
              marcarActividad();
              setRestante(null);
            }}
            className="btn btn-primario flex-1 justify-center"
          >
            Seguir conectado
          </button>
          <button
            type="button"
            onClick={() => void cerrarPorInactividad()}
            className="flex-1 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    </div>
  );
}

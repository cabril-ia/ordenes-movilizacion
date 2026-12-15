"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Info,
  OctagonAlert,
  type LucideIcon,
} from "lucide-react";

import type { Aviso, NivelAviso } from "@/lib/avisos";

const CADA_CUANTO_MS = 5 * 60 * 1000;
// Al cambiar de pantalla o volver a la pestaña solo se consulta si pasó
// al menos este tiempo desde la última vez. Al abrir la campana siempre.
const MINIMO_ENTRE_CARGAS_MS = 60 * 1000;

const ESTILO_NIVEL: Record<
  NivelAviso,
  { icono: LucideIcon; clases: string }
> = {
  alerta: { icono: OctagonAlert, clases: "bg-red-50 text-red-600" },
  advertencia: { icono: AlertTriangle, clases: "bg-amber-50 text-amber-600" },
  info: { icono: Info, clases: "bg-sky-50 text-sky-600" },
};

// Campana con los avisos del usuario. `pathname` hace que se
// actualicen al cambiar de pantalla (por ejemplo, después de aprobar),
// como máximo una vez por minuto; al abrirla se actualizan siempre.
export default function CampanaAvisos({ pathname }: { pathname: string }) {
  const [avisos, setAvisos] = useState<Aviso[] | null>(null);
  const [abierto, setAbierto] = useState(false);
  const contenedor = useRef<HTMLDivElement | null>(null);
  const ultimaCarga = useRef(0);
  const cargarRef = useRef<((forzar?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    async function cargar(forzar = false) {
      if (!forzar && Date.now() - ultimaCarga.current < MINIMO_ENTRE_CARGAS_MS) {
        return;
      }

      ultimaCarga.current = Date.now();

      try {
        const respuesta = await fetch("/api/avisos", { cache: "no-store" });
        if (!respuesta.ok) return;
        const datos = (await respuesta.json()) as { avisos?: Aviso[] };
        setAvisos(datos.avisos ?? []);
      } catch {
        // Sin conexión: se conservan los avisos anteriores y se reintenta
        // en la siguiente ocasión.
        ultimaCarga.current = 0;
      }
    }

    cargarRef.current = cargar;

    void cargar();
    const intervalo = window.setInterval(() => void cargar(true), CADA_CUANTO_MS);

    function alVolverALaPestana() {
      if (document.visibilityState === "visible") void cargar();
    }

    document.addEventListener("visibilitychange", alVolverALaPestana);

    return () => {
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolverALaPestana);
    };
  }, [pathname]);

  // Cerrar al hacer clic fuera o con Escape.
  useEffect(() => {
    if (!abierto) return;

    function alHacerClic(evento: MouseEvent) {
      if (!contenedor.current?.contains(evento.target as Node)) {
        setAbierto(false);
      }
    }

    function alPresionar(evento: KeyboardEvent) {
      if (evento.key === "Escape") setAbierto(false);
    }

    document.addEventListener("mousedown", alHacerClic);
    window.addEventListener("keydown", alPresionar);

    return () => {
      document.removeEventListener("mousedown", alHacerClic);
      window.removeEventListener("keydown", alPresionar);
    };
  }, [abierto]);

  const cantidad = avisos?.length ?? 0;
  const hayAlerta = avisos?.some((a) => a.nivel === "alerta") ?? false;

  return (
    <div ref={contenedor} className="relative">
      <button
        type="button"
        onClick={() => {
          if (!abierto) void cargarRef.current?.(true);
          setAbierto((valor) => !valor);
        }}
        aria-label={cantidad > 0 ? `Avisos (${cantidad})` : "Avisos"}
        aria-expanded={abierto}
        aria-haspopup="true"
        title="Avisos"
        className="relative rounded-lg p-2 text-slate-600 transition hover:bg-slate-100"
      >
        <Bell size={20} />

        {cantidad > 0 && (
          <span
            className={`absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ${
              hayAlerta ? "bg-red-500" : "bg-amber-500"
            }`}
          >
            {cantidad > 9 ? "9+" : cantidad}
          </span>
        )}
      </button>

      {abierto && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-semibold text-slate-800">Avisos</p>
          </div>

          {avisos === null ? (
            <p className="px-4 py-6 text-center text-sm text-slate-500">
              Cargando avisos...
            </p>
          ) : avisos.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
              <CheckCircle2 size={26} className="text-emerald-500" />
              <p className="text-sm text-slate-500">
                Todo en orden. No hay avisos por ahora.
              </p>
            </div>
          ) : (
            <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
              {avisos.map((aviso) => {
                const estilo = ESTILO_NIVEL[aviso.nivel];
                const Icono = estilo.icono;

                return (
                  <li key={aviso.id}>
                    <Link
                      href={aviso.href}
                      onClick={() => setAbierto(false)}
                      className="flex gap-3 px-4 py-3 transition hover:bg-slate-50"
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${estilo.clases}`}
                      >
                        <Icono size={17} />
                      </span>

                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-slate-800">
                          {aviso.titulo}
                        </span>
                        <span className="block text-xs text-slate-500">
                          {aviso.detalle}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

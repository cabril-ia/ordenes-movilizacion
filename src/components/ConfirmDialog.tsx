"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";

// =====================================================
// VENTANA DE CONFIRMACIÓN CON EL ESTILO DE LA APP
// =====================================================
// Reemplaza a window.confirm(). Uso dentro de una función async:
//
//   const confirmar = useConfirmar();
//   if (!(await confirmar("¿Deseas desactivar la ruta?"))) return;
//
// Si el mensaje habla de "desactivar", "dar de baja" o "eliminar",
// la ventana se muestra en rojo; si no, en verde azulado.

type Pendiente = {
  mensaje: string;
  resolver: (valor: boolean) => void;
};

const ContextoConfirmar = createContext<
  ((mensaje: string) => Promise<boolean>) | null
>(null);

export function useConfirmar() {
  const confirmar = useContext(ContextoConfirmar);

  // Si la página se usa fuera del proveedor, se mantiene el comportamiento original.
  return confirmar ?? ((mensaje: string) => Promise.resolve(window.confirm(mensaje)));
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [pendiente, setPendiente] = useState<Pendiente | null>(null);

  const confirmar = useCallback(
    (mensaje: string) =>
      new Promise<boolean>((resolver) => {
        setPendiente({ mensaje, resolver });
      }),
    []
  );

  const cerrar = useCallback(
    (valor: boolean) => {
      pendiente?.resolver(valor);
      setPendiente(null);
    },
    [pendiente]
  );

  return (
    <ContextoConfirmar.Provider value={confirmar}>
      {children}
      {pendiente && (
        <VentanaConfirmacion mensaje={pendiente.mensaje} alCerrar={cerrar} />
      )}
    </ContextoConfirmar.Provider>
  );
}

function VentanaConfirmacion({
  mensaje,
  alCerrar,
}: {
  mensaje: string;
  alCerrar: (valor: boolean) => void;
}) {
  const botonConfirmar = useRef<HTMLButtonElement>(null);
  const peligro = /desactivar|dar de baja|eliminar/i.test(mensaje);

  useEffect(() => {
    botonConfirmar.current?.focus();

    function alPresionar(event: KeyboardEvent) {
      if (event.key === "Escape") alCerrar(false);
    }

    window.addEventListener("keydown", alPresionar);
    return () => window.removeEventListener("keydown", alPresionar);
  }, [alCerrar]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 print:hidden"
      onClick={() => alCerrar(false)}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirmar-titulo"
        aria-describedby="confirmar-mensaje"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="flex items-start gap-4">
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
              peligro ? "bg-red-50 text-red-600" : "bg-teal-100 text-teal-700"
            }`}
          >
            {peligro ? <AlertTriangle size={24} /> : <CheckCircle2 size={24} />}
          </div>

          <div className="min-w-0">
            <h2 id="confirmar-titulo" className="text-lg font-bold text-slate-900">
              Confirmar acción
            </h2>
            <p id="confirmar-mensaje" className="mt-1 text-sm text-slate-600">
              {mensaje}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => alCerrar(false)}
            className="btn btn-secundario"
          >
            Cancelar
          </button>
          <button
            ref={botonConfirmar}
            type="button"
            onClick={() => alCerrar(true)}
            className={`btn ${peligro ? "btn-peligro" : "btn-primario"}`}
          >
            Confirmar
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import EmpezarLimpio from "@/components/EmpezarLimpio";
import { urlConAviso } from "@/components/AvisoGuardado";
import Link from "next/link";
import {
  ArrowLeft,
  AlertCircle,
  Loader2,
  Save,
  ShoppingCart,
} from "lucide-react";
import { obtenerSesion } from "@/lib/sesion-cliente";
import Breadcrumbs from "@/components/Breadcrumbs";

type CompraCombustible = {
  id: string;
  numero_compra: string;
  created_at: string;
};

function ContenidoEditarCompra() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const compraId = params.id;

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [compra, setCompra] = useState<CompraCombustible | null>(null);
  const [numeroCompra, setNumeroCompra] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let activo = true;

    async function cargarCompra() {
      try {
        setCargando(true);
        setError("");

        const sesion = await obtenerSesion();

        if (!sesion) {
          router.replace("/login");
          return;
        }

        if (sesion.rol !== "administrador") {
          router.replace("/dashboard");
          return;
        }

        // Solo esta compra (antes se descargaban todas para buscarla).
        const respuesta = await fetch(
          `/api/compras-combustible/${encodeURIComponent(compraId)}`,
          { cache: "no-store" }
        );

        const datos = await respuesta.json();

        if (!respuesta.ok) {
          throw new Error(
            datos.error || "No se pudo cargar la compra."
          );
        }

        const compraEncontrada:
          | (CompraCombustible & { activo: boolean })
          | undefined = datos.compra;

        // Igual que antes: las compras dadas de baja no se editan.
        if (!compraEncontrada || !compraEncontrada.activo) {
          throw new Error("No se encontró la compra de combustible.");
        }

        if (activo) {
          setCompra(compraEncontrada);
          setNumeroCompra(compraEncontrada.numero_compra);
        }
      } catch (err) {
        if (activo) {
          setError(
            err instanceof Error
              ? err.message
              : "Ocurrió un error al cargar la compra."
          );
        }
      } finally {
        if (activo) {
          setCargando(false);
        }
      }
    }

    cargarCompra();

    return () => {
      activo = false;
    };
  }, [compraId, router]);

  async function guardarCambios(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const numero = numeroCompra.trim().toUpperCase();

    if (!numero) {
      setError("Ingresa el número de compra.");
      return;
    }

    if (numero.length > 50) {
      setError("El número de compra no puede superar 50 caracteres.");
      return;
    }

    try {
      setGuardando(true);
      setError("");

      const respuesta = await fetch(
        `/api/compras-combustible/${compraId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            numero_compra: numero,
          }),
        }
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          datos.error || "No se pudo actualizar la compra."
        );
      }

      router.push(urlConAviso("/compras-combustible", "compra-actualizada"));
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al guardar los cambios."
      );
    } finally {
      setGuardando(false);
    }
  }

  if (cargando) {
    return (
      <div className="flex min-h-75 items-center justify-center">
        <Loader2 className="animate-spin text-teal-600" size={32} />
      </div>
    );
  }

  if (!compra) {
    return (
      <div className="space-y-4">
        <Breadcrumbs />
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          <div className="flex items-center gap-2">
            <AlertCircle size={18} />
            {error || "No se pudo encontrar la compra."}
          </div>
        </div>
        <Link
          href="/compras-combustible"
          className="inline-flex items-center gap-2 text-sm font-medium text-teal-700 hover:text-teal-800"
        >
          <ArrowLeft size={16} />
          Volver a compras
        </Link>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
    <div className="mx-auto max-w-4xl space-y-6">
      <Breadcrumbs />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
            <ShoppingCart size={25} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Editar compra de combustible
            </h1>
            <p className="text-sm text-slate-500">
              Modifica el número de identificación de la compra.
            </p>
          </div>
        </div>
        <Link href="/compras-combustible" className="btn btn-secundario">
          <ArrowLeft size={16} />
          Volver
        </Link>
      </div>

      <div className="mx-auto w-full max-w-2xl">
        <form
          onSubmit={guardarCambios}
          className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="flex items-center gap-3 border-b border-slate-100 p-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <ShoppingCart size={22} />
            </div>
            <div>
              <h2 className="font-semibold text-slate-800">
                Datos de la compra
              </h2>
              <p className="text-xs text-slate-500">
                Actualización de información
              </p>
            </div>
          </div>

          <div className="space-y-5 p-5">
            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                <p>{error}</p>
              </div>
            )}

            <div>
              <label
                htmlFor="numero_compra"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Número de compra de combustible
                <span className="ml-1 text-red-500">*</span>
              </label>

              <input
                id="numero_compra"
                type="text"
                value={numeroCompra}
                onChange={(e) => setNumeroCompra(e.target.value)}
                maxLength={50}
                required
                autoFocus
                placeholder="Ej. COMP-001"
                className="campo w-full"
              />

              <p className="mt-2 text-xs text-slate-500">
                Máximo 50 caracteres. El número debe ser único.
              </p>
            </div>

            <div className="rounded-lg border border-blue-100 bg-blue-50 p-4">
              <p className="text-sm font-medium text-blue-800">
                Importante
              </p>
              <p className="mt-1 text-xs leading-5 text-blue-700">
                Esta modificación solamente cambia el número de compra.
                Los tickets registrados y su historial se conservarán.
              </p>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50 p-5 sm:flex-row sm:justify-end">
            <Link
              href="/compras-combustible"
              className="btn btn-secundario"
            >
              Cancelar
            </Link>

            <button
              type="submit"
              disabled={guardando || !numeroCompra.trim()}
              className="btn btn-primario"
            >
              {guardando ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  Guardando...
                </>
              ) : (
                <>
                  <Save size={17} />
                  Guardar cambios
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
    </main>
  );
}

function ContenidoEditarCompraCombustiblePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-75 items-center justify-center">
          <Loader2 className="animate-spin text-teal-600" size={32} />
        </div>
      }
    >
      <ContenidoEditarCompra />
    </Suspense>
  );
}

// Al salir se borra lo escrito: la próxima visita empieza limpia.
export default function EditarCompraCombustiblePage() {
  return (
    <EmpezarLimpio>
      <ContenidoEditarCompraCombustiblePage />
    </EmpezarLimpio>
  );
}

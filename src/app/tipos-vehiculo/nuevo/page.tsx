
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Save, Tags, Loader2, AlertCircle } from "lucide-react";
import Breadcrumbs from "@/components/Breadcrumbs";

export default function NuevoTipoVehiculoPage() {
  const router = useRouter();

  const [nombre, setNombre] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  async function guardarTipo(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    try {
      setGuardando(true);
      setError("");

      const respuesta = await fetch("/api/tipos-vehiculo", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          nombre: nombre.trim().toUpperCase(),
        }),
      });

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          datos.error || "No se pudo registrar el tipo de vehículo."
        );
      }

      router.push("/tipos-vehiculo");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al registrar el tipo."
      );
    } finally {
      setGuardando(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <Breadcrumbs />

        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
            <Tags size={25} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Nuevo tipo de vehículo
            </h1>
            <p className="text-sm text-slate-500">
              Registra una nueva categoría de vehículo institucional.
            </p>
          </div>
        </div>

        <form
          onSubmit={guardarTipo}
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="space-y-6 p-6">
            {error && (
              <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                <AlertCircle size={19} className="mt-0.5 shrink-0" />
                <p>{error}</p>
              </div>
            )}

            <div>
              <label
                htmlFor="nombre"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Nombre del tipo de vehículo
                <span className="ml-1 text-red-500">*</span>
              </label>

              <input
                id="nombre"
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. DOBLE CABINA"
                maxLength={100}
                required
                autoFocus
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm uppercase text-slate-800 outline-none transition placeholder:normal-case placeholder:text-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              />

              <p className="mt-2 text-xs text-slate-500">
                Ingresa un nombre descriptivo. Se guardará en letras
                mayúsculas.
              </p>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4 sm:flex-row sm:justify-end">
            <Link
              href="/tipos-vehiculo"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
            >
              <ArrowLeft size={17} />
              Cancelar
            </Link>

            <button
              type="submit"
              disabled={guardando || nombre.trim().length < 2}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {guardando ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  Guardando...
                </>
              ) : (
                <>
                  <Save size={17} />
                  Guardar tipo
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

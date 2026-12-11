"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Breadcrumbs from "@/components/Breadcrumbs";
import { useConfirmar } from "@/components/ConfirmDialog";
import { ImportarTicketsExcel } from "@/components/ImportarTicketsExcel";
import {
  ShoppingCart,
  Plus,
  Search,
  Pencil,
  ReceiptText,
  Loader2,
  RefreshCw,
  AlertCircle,
  Trash2,
} from "lucide-react";

type CompraCombustible = {
  id: string;
  numero_compra: string;
  created_at: string;
  total_tickets: number;
  activo: boolean;
  eliminado_at: string | null;
};

export default function ComprasCombustiblePage() {
  const router = useRouter();

  const [verificandoAcceso, setVerificandoAcceso] = useState(true);
  const [compras, setCompras] = useState<CompraCombustible[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<
    "activas" | "inactivas" | "todas"
  >("activas");
  const [cargando, setCargando] = useState(true);
  const [eliminando, setEliminando] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [mensajeExito, setMensajeExito] = useState("");

  const cargarCompras = useCallback(async () => {
    try {
      setCargando(true);
      setError("");

      const respuesta = await fetch(
        `/api/compras-combustible?estado=${filtroEstado}`,
        {
          cache: "no-store",
        }
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          datos.error || "No se pudieron cargar las compras."
        );
      }

      setCompras(datos.compras ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al consultar las compras."
      );
    } finally {
      setCargando(false);
    }
  }, [filtroEstado]);

  const pedirConfirmacion = useConfirmar();

  async function eliminarCompra(compra: CompraCombustible) {
    const confirmar = await pedirConfirmacion(
      `¿Deseas dar de baja la compra ${compra.numero_compra}? La compra se conservará en el historial. Solo se permite dar de baja compras sin tickets asociados.`
    );

    if (!confirmar) return;

    setEliminando(compra.id);
    setError("");
    setMensajeExito("");

    try {
      const respuesta = await fetch(
        `/api/compras-combustible/${compra.id}`,
        {
          method: "DELETE",
        }
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          datos.error || "No se pudo dar de baja la compra."
        );
      }

      setMensajeExito("Compra dada de baja correctamente.");

      await cargarCompras();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo dar de baja la compra."
      );
    } finally {
      setEliminando(null);
    }
  }

  async function reactivarCompra(compra: CompraCombustible) {
    const confirmar = await pedirConfirmacion(
      `¿Deseas reactivar la compra ${compra.numero_compra}?`
    );

    if (!confirmar) return;

    setEliminando(compra.id);
    setError("");
    setMensajeExito("");

    try {
      const respuesta = await fetch(
        `/api/compras-combustible/${compra.id}`,
        {
          method: "POST",
        }
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo reactivar la compra.");
      }

      setMensajeExito("Compra reactivada correctamente.");

      await cargarCompras();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo reactivar la compra."
      );
    } finally {
      setEliminando(null);
    }
  }

  useEffect(() => {
    async function verificarAcceso() {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data: perfil, error: perfilError } = await supabase
        .from("profiles")
        .select("rol, activo")
        .eq("id", user.id)
        .maybeSingle();

      if (perfilError || !perfil || !perfil.activo) {
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      if (perfil.rol !== "administrador") {
        router.replace("/");
        return;
      }

      setVerificandoAcceso(false);
      await cargarCompras();
    }

    void verificarAcceso();
  }, [router, cargarCompras]);

  const comprasFiltradas = useMemo(() => {
    const termino = busqueda.toLowerCase().trim();

    return compras.filter((compra) =>
      compra.numero_compra.toLowerCase().includes(termino)
    );
  }, [compras, busqueda]);

  const fechaUltimaCompra = useMemo(() => {
    if (compras.length === 0) return "—";

    const fechas = compras
      .map((compra) => new Date(compra.created_at).getTime())
      .filter((fecha) => !Number.isNaN(fecha));

    if (fechas.length === 0) return "—";

    return new Date(Math.max(...fechas)).toLocaleDateString("es-EC", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  }, [compras]);

  if (verificandoAcceso) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-teal-600 border-t-transparent" />
          <p className="text-sm font-medium text-slate-500">
            Verificando permisos...
          </p>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <Breadcrumbs />

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
              <ShoppingCart size={25} />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Compras de combustible
              </h1>
              <p className="text-sm text-slate-500">
                Administra las compras y sus tickets de combustible.
              </p>
            </div>
          </div>

          <Link
            href="/compras-combustible/nuevo"
            className="btn btn-primario"
          >
            <Plus size={18} />
            Nueva compra
          </Link>
        </div>

        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {mensajeExito && (
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            <p>{mensajeExito}</p>
          </div>
        )}

        <ImportarTicketsExcel
          onImportSuccess={() => {
            setError("");
            setMensajeExito(
              "Tickets importados desde Excel correctamente."
            );
            void cargarCompras();
          }}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Total de compras
              </p>
              <ShoppingCart className="text-teal-600" size={21} />
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900">
              {compras.length}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Última compra registrada
              </p>
              <ReceiptText className="text-slate-400" size={21} />
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-900">
              {fechaUltimaCompra}
            </p>
          </div>
        </div>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold text-slate-900">
                  Compras registradas
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Consulta las compras y administra sus tickets.
                </p>
              </div>

              <button
                type="button"
                onClick={cargarCompras}
                disabled={cargando}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw
                  size={16}
                  className={cargando ? "animate-spin" : ""}
                />
                Actualizar
              </button>
            </div>

            <div className="mt-5">
              <div className="relative">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar por número de compra..."
                  className="campo w-full pl-10 pr-4"
                />
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {[
                  { valor: "activas", etiqueta: "Activas" },
                  { valor: "inactivas", etiqueta: "Inactivas" },
                  { valor: "todas", etiqueta: "Todas" },
                ].map((opcion) => (
                  <button
                    key={opcion.valor}
                    type="button"
                    onClick={() =>
                      setFiltroEstado(
                        opcion.valor as "activas" | "inactivas" | "todas"
                      )
                    }
                    className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                      filtroEstado === opcion.valor
                        ? "bg-teal-700 text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {opcion.etiqueta}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {cargando ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-500">
              <Loader2 size={30} className="animate-spin text-teal-600" />
              <p className="mt-3 text-sm">
                Cargando compras de combustible...
              </p>
            </div>
          ) : comprasFiltradas.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <ShoppingCart size={25} />
              </div>
              <h3 className="mt-4 font-semibold text-slate-800">
                No se encontraron compras
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {busqueda
                  ? "Prueba con otro número de compra."
                  : "Todavía no hay compras registradas."}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="tabla min-w-187.5">
                  <thead>
                    <tr>
                      <th>
                        Número de compra
                      </th>
                      <th>
                        Tickets asociados
                      </th>
                      <th>
                        Fecha de registro
                      </th>
                      <th className="text-right">
                        Acciones
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {comprasFiltradas.map((compra) => (
                      <tr
                        key={compra.id}
                        className="transition hover:bg-slate-50/70"
                      >
                        <td>
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                              <ShoppingCart size={19} />
                            </div>
                            <div>
                              <p className="font-semibold text-slate-800">
                                {compra.numero_compra}
                              </p>
                              <p className="text-xs text-slate-400">
                                ID: {compra.id.slice(0, 8)}
                              </p>
                              <span
                                className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                                  compra.activo
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {compra.activo ? "Activa" : "Inactiva"}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td>
                          <span className="font-medium">
                            {compra.total_tickets}
                          </span>
                        </td>

                        <td className="text-sm text-slate-600">
                          {compra.created_at
                            ? new Date(compra.created_at).toLocaleDateString(
                                "es-EC",
                                {
                                  day: "2-digit",
                                  month: "2-digit",
                                  year: "numeric",
                                }
                              )
                            : "—"}
                        </td>

                        <td>
                          <div className="flex items-center justify-end gap-2">
                            {compra.activo ? (
                              <>
                                <Link
                                  href={`/compras-combustible/${compra.id}/editar`}
                                  title="Editar compra"
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700"
                                >
                                  <Pencil size={16} />
                                </Link>

                                <Link
                                  href={`/compras-combustible/${compra.id}/tickets`}
                                  title="Administrar tickets"
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700"
                                >
                                  <ReceiptText size={16} />
                                </Link>

                                <button
                                  type="button"
                                  onClick={() => eliminarCompra(compra)}
                                  disabled={
                                    compra.total_tickets > 0 ||
                                    eliminando === compra.id
                                  }
                                  title={
                                    compra.total_tickets > 0
                                      ? "No se puede dar de baja: tiene tickets asociados"
                                      : "Dar de baja compra"
                                  }
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {eliminando === compra.id ? (
                                    <Loader2
                                      size={16}
                                      className="animate-spin"
                                    />
                                  ) : (
                                    <Trash2 size={16} />
                                  )}
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => reactivarCompra(compra)}
                                disabled={eliminando === compra.id}
                                title="Reactivar compra"
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-200 text-emerald-700 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {eliminando === compra.id ? (
                                  <Loader2
                                    size={16}
                                    className="animate-spin"
                                  />
                                ) : (
                                  <RefreshCw size={16} />
                                )}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="border-t border-slate-100 px-6 py-4 text-xs text-slate-500">
                Mostrando {comprasFiltradas.length} de {compras.length} compras
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
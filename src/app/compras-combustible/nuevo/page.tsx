"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import EmpezarLimpio from "@/components/EmpezarLimpio";
import { urlConAviso } from "@/components/AvisoGuardado";
import {
  ArrowLeft,
  Save,
  ShoppingCart,
  Plus,
  Trash2,
  Loader2,
  AlertCircle,
  Ticket,
} from "lucide-react";
import Breadcrumbs from "@/components/Breadcrumbs";

interface TicketFormulario {
  id: number;
  numero_ticket: string;
  cantidad_galones: string;
}

function ContenidoNuevaCompraCombustiblePage() {
  const router = useRouter();
  const siguienteId = useRef(1);

  const [numeroCompra, setNumeroCompra] = useState("");
  const [tickets, setTickets] = useState<TicketFormulario[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  function agregarTicket() {
    setTickets((actuales) => [
      ...actuales,
      {
        id: siguienteId.current++,
        numero_ticket: "",
        cantidad_galones: "",
      },
    ]);
  }

  function actualizarTicket(
    id: number,
    campo: "numero_ticket" | "cantidad_galones",
    valor: string
  ) {
    setTickets((actuales) =>
      actuales.map((ticket) =>
        ticket.id === id ? { ...ticket, [campo]: valor } : ticket
      )
    );
  }

  function eliminarTicket(id: number) {
    setTickets((actuales) =>
      actuales.filter((ticket) => ticket.id !== id)
    );
  }

  async function guardarCompra(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    try {
      setGuardando(true);
      setError("");

      const numero = numeroCompra.trim().toUpperCase();

      if (!numero) {
        throw new Error("Ingresa el número de compra.");
      }

      for (const ticket of tickets) {
        const numeroTicket = ticket.numero_ticket.trim();

        if (
          !/^[A-Z0-9-]+$/i.test(numeroTicket) ||
          numeroTicket.length > 30
        ) {
          throw new Error(
            "Todos los tickets deben tener un código válido de hasta 30 caracteres. Solo se permiten letras, números y guiones."
          );
        }

        const galonesTexto = ticket.cantidad_galones.trim();

        if (galonesTexto !== "") {
          const galones = Number(galonesTexto);

          if (
            !Number.isFinite(galones) ||
            galones <= 0 ||
            galones > 99999999.99 ||
            !/^\d+(\.\d{1,2})?$/.test(galonesTexto)
          ) {
            throw new Error(
              "Si ingresas galones en un ticket, debe ser un número mayor a 0 con máximo dos decimales."
            );
          }
        }
      }

      const numeros = tickets.map((ticket) =>
        ticket.numero_ticket.trim().toUpperCase()
      );

      if (new Set(numeros).size !== numeros.length) {
        throw new Error(
          "No puedes registrar códigos de ticket duplicados."
        );
      }

      const respuesta = await fetch("/api/compras-combustible", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          numero_compra: numero,
          tickets: tickets.map((ticket) => {
            const galonesTexto = ticket.cantidad_galones.trim();
            return {
              numero_ticket: ticket.numero_ticket.trim().toUpperCase(),
              cantidad_galones:
                galonesTexto === "" ? null : Number(galonesTexto),
            };
          }),
        }),
      });

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          datos.error || "No se pudo registrar la compra de combustible."
        );
      }

      router.push(urlConAviso("/compras-combustible", "compra-creada"));
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al registrar la compra."
      );
    } finally {
      setGuardando(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <Breadcrumbs />

        {/* ENCABEZADO */}
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
            <ShoppingCart size={25} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Nueva compra de combustible
            </h1>
            <p className="text-sm text-slate-500">
              Registra una compra y sus tickets de combustible.
            </p>
          </div>
        </div>

        <form onSubmit={guardarCompra} className="space-y-6">
          {error && (
            <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <AlertCircle size={19} className="mt-0.5 shrink-0" />
              <p>{error}</p>
            </div>
          )}

          {/* DATOS DE LA COMPRA */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-6 py-5">
              <h2 className="font-bold text-slate-800">
                Datos de la compra
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Ingresa el número identificador de la compra.
              </p>
            </div>

            <div className="p-6">
              <label
                htmlFor="numero_compra"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Número de compra de combustible
                <span className="ml-1 text-red-500">*</span>
              </label>

              <input
                id="numero_compra"
                type="text"
                value={numeroCompra}
                onChange={(e) => setNumeroCompra(e.target.value)}
                placeholder="Ej. ORDEN-01"
                maxLength={50}
                required
                autoFocus
                className="campo w-full uppercase placeholder:normal-case sm:max-w-md"
              />

              <p className="mt-2 text-xs text-slate-500">
                El número de compra debe ser único.
              </p>
            </div>
          </section>

          {/* TICKETS */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-4 border-b border-slate-100 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <Ticket size={21} />
                </div>

                <div>
                  <h2 className="font-bold text-slate-800">
                    Tickets de combustible
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Puedes agregar uno o varios tickets. Los galones son opcionales.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="badge bg-slate-100 text-slate-600">
                  {tickets.length}{" "}
                  {tickets.length === 1 ? "ticket" : "tickets"}
                </span>

                <button
                  type="button"
                  onClick={agregarTicket}
                  className="btn btn-primario"
                >
                  <Plus size={17} />
                  Agregar ticket
                </button>
              </div>
            </div>

            <div className="space-y-4 p-6">
              {tickets.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center">
                  <Ticket
                    size={30}
                    className="mx-auto text-slate-400"
                  />
                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    No hay tickets agregados
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Puedes guardar la compra sin tickets o agregarlos ahora.
                  </p>
                  <button
                    type="button"
                    onClick={agregarTicket}
                    className="mt-4 inline-flex items-center gap-2 rounded-lg border border-teal-200 bg-white px-4 py-2 text-sm font-semibold text-teal-700 transition hover:bg-teal-50"
                  >
                    <Plus size={16} />
                    Agregar primer ticket
                  </button>
                </div>
              ) : (
                <>
                  <div className="hidden grid-cols-[1fr_1fr_44px] gap-4 px-1 sm:grid">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Número de ticket
                    </p>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Cantidad de galones (opcional)
                    </p>
                    <span />
                  </div>

                  {tickets.map((ticket, indice) => (
                    <div
                      key={ticket.id}
                      className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-[1fr_1fr_44px] sm:items-end"
                    >
                      <div>
                        <label
                          htmlFor={`numero-ticket-${ticket.id}`}
                          className="mb-2 block text-sm font-semibold text-slate-700"
                        >
                          Número de ticket {indice + 1}
                        </label>

                        <input
                          id={`numero-ticket-${ticket.id}`}
                          type="text"
                          maxLength={30}
                          value={ticket.numero_ticket}
                          onChange={(e) =>
                            actualizarTicket(
                              ticket.id,
                              "numero_ticket",
                              e.target.value
                            )
                          }
                          placeholder="Ej. TI-001"
                          required
                          className="campo w-full"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`galones-${ticket.id}`}
                          className="mb-2 block text-sm font-semibold text-slate-700"
                        >
                          Cantidad de galones (opcional)
                        </label>

                        <input
                          id={`galones-${ticket.id}`}
                          type="number"
                          min="0.01"
                          max="99999999.99"
                          step="0.01"
                          inputMode="decimal"
                          value={ticket.cantidad_galones}
                          onChange={(e) =>
                            actualizarTicket(
                              ticket.id,
                              "cantidad_galones",
                              e.target.value
                            )
                          }
                          placeholder="Opcional, ej. 15.50"
                          className="campo w-full"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => eliminarTicket(ticket.id)}
                        title="Eliminar ticket"
                        aria-label={`Eliminar ticket ${indice + 1}`}
                        className="flex h-11 w-full items-center justify-center rounded-xl border border-red-200 bg-white text-red-600 transition hover:bg-red-50 sm:w-11"
                      >
                        <Trash2 size={18} />
                        <span className="ml-2 text-sm sm:hidden">
                          Eliminar ticket
                        </span>
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={agregarTicket}
                    className="inline-flex items-center gap-2 rounded-lg border border-dashed border-teal-300 px-4 py-2.5 text-sm font-semibold text-teal-700 transition hover:bg-teal-50"
                  >
                    <Plus size={16} />
                    Agregar otro ticket
                  </button>
                </>
              )}
            </div>
          </section>

          {/* BOTONES */}
          <div className="flex flex-col-reverse gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:justify-end">
            <Link
              href="/compras-combustible"
              className="btn btn-secundario"
            >
              <ArrowLeft size={17} />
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
                  Guardar compra
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

// Al salir se borra lo escrito: la próxima visita empieza limpia.
export default function NuevaCompraCombustiblePage() {
  return (
    <EmpezarLimpio>
      <ContenidoNuevaCompraCombustiblePage />
    </EmpezarLimpio>
  );
}

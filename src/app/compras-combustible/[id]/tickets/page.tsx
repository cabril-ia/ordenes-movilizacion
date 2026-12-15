"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ReceiptText,
  Plus,
  Ticket,
  Search,
  Pencil,
  Trash2,
  X,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Fuel,
  RefreshCw,
  LockKeyhole,
} from "lucide-react";

import { obtenerSesion } from "@/lib/sesion-cliente";
import Breadcrumbs from "@/components/Breadcrumbs";
import { useConfirmar } from "@/components/ConfirmDialog";
import { SincronizarTicketsExcel } from "@/components/SincronizarTicketsExcel";

type Compra = {
  id: string;
  numero_compra: string;
  created_at: string;
};

type TicketCombustible = {
  id: string;
  compra_combustible_id: string;
  numero_ticket: string;
  cantidad_galones: number;
  created_at: string;
  activo: boolean;
  eliminado_at: string | null;
  estado_ticket: "disponible" | "reservado" | "utilizado";
  orden_id: string | null;
  tiene_historial: boolean;
};

type Resumen = {
  total: number;
  disponibles: number;
  reservados: number;
  utilizados: number;
  inactivos: number;
};

type FormularioTicket = {
  numero_ticket: string;
  cantidad_galones: string;
};

const formularioVacio: FormularioTicket = {
  numero_ticket: "",
  cantidad_galones: "",
};

type FiltroEstado = "activas" | "inactivas" | "todas";

type ResultadoCarga =
  | { tipo: "redirigir"; destino: string }
  | {
      tipo: "ok";
      esAdministrador: boolean;
      compra: Compra;
      tickets: TicketCombustible[];
      resumen: Resumen;
    };

const resumenVacio: Resumen = {
  total: 0,
  disponibles: 0,
  reservados: 0,
  utilizados: 0,
  inactivos: 0,
};

function mensajeDeError(err: unknown) {
  return err instanceof Error
    ? err.message
    : "Ocurrió un error al cargar los datos.";
}

// Consulta la sesión (compartida), la compra y sus tickets. No toca el estado de React:
// devuelve lo que hay que mostrar o a dónde redirigir.
async function consultarTicketsDeCompra(
  compraId: string,
  filtroEstado: FiltroEstado
): Promise<ResultadoCarga> {
  const sesion = await obtenerSesion();

  if (!sesion) {
    return { tipo: "redirigir", destino: "/login" };
  }

  // Una sola consulta: la API de tickets también devuelve la compra.
  const ticketsResponse = await fetch(
    `/api/tickets-combustible?compra_id=${encodeURIComponent(compraId)}&estado=${filtroEstado}`,
    { cache: "no-store" }
  );

  // La compra no existe o está dada de baja.
  if (ticketsResponse.status === 404) {
    return { tipo: "redirigir", destino: "/compras-combustible" };
  }

  const ticketsData = await ticketsResponse.json();

  if (!ticketsResponse.ok) {
    throw new Error(
      ticketsData.error || "No se pudieron consultar los tickets."
    );
  }

  const compraEncontrada: Compra | undefined = ticketsData.compra;

  if (!compraEncontrada) {
    return { tipo: "redirigir", destino: "/compras-combustible" };
  }

  return {
    tipo: "ok",
    esAdministrador: sesion.rol === "administrador",
    compra: compraEncontrada,
    tickets: ticketsData.tickets ?? [],
    resumen: ticketsData.resumen ?? resumenVacio,
  };
}

function ContenidoTicketsCompra() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const compraId = params.id;

  const [compra, setCompra] = useState<Compra | null>(null);
  const [tickets, setTickets] = useState<TicketCombustible[]>([]);
  const [resumen, setResumen] = useState<Resumen>(resumenVacio);

  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>("activas");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [eliminando, setEliminando] = useState<string | null>(null);

  const [modalAbierto, setModalAbierto] = useState(false);
  const [ticketEditando, setTicketEditando] =
    useState<TicketCombustible | null>(null);
  const [formulario, setFormulario] =
    useState<FormularioTicket>(formularioVacio);

  const [error, setError] = useState("");
  const [exito, setExito] = useState("");
  const [esAdministrador, setEsAdministrador] = useState(false);

  const aplicarResultado = useCallback(
    (resultado: ResultadoCarga) => {
      if (resultado.tipo === "redirigir") {
        router.replace(resultado.destino);
        return;
      }

      setEsAdministrador(resultado.esAdministrador);
      setError("");
      setCompra(resultado.compra);
      setTickets(resultado.tickets);
      setResumen(resultado.resumen);
    },
    [router]
  );

  // Recarga manual (botón Actualizar y después de guardar). Mientras llegan
  // los datos nuevos se conservan los que ya están en pantalla.
  const cargarDatos = useCallback(async () => {
    try {
      aplicarResultado(await consultarTicketsDeCompra(compraId, filtroEstado));
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setCargando(false);
    }
  }, [compraId, filtroEstado, aplicarResultado]);

  // Carga al entrar y cada vez que cambia la compra o el filtro.
  useEffect(() => {
    let cancelado = false;

    async function cargar() {
      try {
        const resultado = await consultarTicketsDeCompra(compraId, filtroEstado);
        if (!cancelado) aplicarResultado(resultado);
      } catch (err) {
        if (!cancelado) setError(mensajeDeError(err));
      } finally {
        if (!cancelado) setCargando(false);
      }
    }

    void cargar();

    return () => {
      cancelado = true;
    };
  }, [compraId, filtroEstado, aplicarResultado]);

  const ticketsFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();

    if (!termino) return tickets;

    return tickets.filter((ticket) =>
      ticket.numero_ticket.toLowerCase().includes(termino)
    );
  }, [tickets, busqueda]);

  function abrirNuevo() {
    setTicketEditando(null);
    setFormulario(formularioVacio);
    setError("");
    setExito("");
    setModalAbierto(true);
  }

  function abrirEdicion(ticket: TicketCombustible) {
    if (ticket.tiene_historial) return;

    setTicketEditando(ticket);
    setFormulario({
      numero_ticket: String(ticket.numero_ticket),
      cantidad_galones: String(ticket.cantidad_galones),
    });
    setError("");
    setExito("");
    setModalAbierto(true);
  }

  function cerrarModal() {
    if (guardando) return;

    setModalAbierto(false);
    setTicketEditando(null);
    setFormulario(formularioVacio);
  }

  async function guardarTicket(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setExito("");

    const numero = formulario.numero_ticket.trim().toUpperCase();
    const galones = Number(formulario.cantidad_galones);

    if (!/^[A-Z0-9-]{1,30}$/.test(numero)) {
      setError(
        "Ingresa un código de ticket válido de hasta 30 caracteres. Solo se permiten letras, números y guiones."
      );
      return;
    }

    if (
      !Number.isFinite(galones) ||
      galones <= 0 ||
      galones > 99999999.99 ||
      !/^\d+(\.\d{1,2})?$/.test(formulario.cantidad_galones.trim())
    ) {
      setError("Ingresa una cantidad de galones válida, con máximo dos decimales.");
      return;
    }

    setGuardando(true);

    try {
      const editando = !!ticketEditando;

      const url = editando
        ? `/api/tickets-combustible/${ticketEditando.id}`
        : "/api/tickets-combustible";

      const response = await fetch(url, {
        method: editando ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          compra_combustible_id: compraId,
          numero_ticket: numero,
          cantidad_galones: galones,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "No se pudo guardar el ticket.");
      }

      setModalAbierto(false);
      setTicketEditando(null);
      setFormulario(formularioVacio);
      setExito(
        editando
          ? "Ticket actualizado correctamente."
          : "Ticket registrado correctamente."
      );

      await cargarDatos();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al guardar el ticket."
      );
    } finally {
      setGuardando(false);
    }
  }

  const pedirConfirmacion = useConfirmar();

  async function eliminarTicket(ticket: TicketCombustible) {
    if (ticket.estado_ticket !== "disponible") return;

    const confirmar = await pedirConfirmacion(
      `¿Deseas dar de baja el ticket ${ticket.numero_ticket}? El registro histórico se conservará.`
    );

    if (!confirmar) return;

    setEliminando(ticket.id);
    setError("");
    setExito("");

    try {
      const response = await fetch(
        `/api/tickets-combustible/${ticket.id}`,
        { method: "DELETE" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "No se pudo dar de baja el ticket.");
      }

      setExito("Ticket dado de baja correctamente.");
      await cargarDatos();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al dar de baja el ticket."
      );
    } finally {
      setEliminando(null);
    }
  }

  async function reactivarTicket(ticket: TicketCombustible) {
    const confirmar = await pedirConfirmacion(
      `¿Deseas reactivar el ticket ${ticket.numero_ticket}?`
    );

    if (!confirmar) return;

    setEliminando(ticket.id);
    setError("");
    setExito("");

    try {
      const response = await fetch(
        `/api/tickets-combustible/${ticket.id}`,
        { method: "POST" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "No se pudo reactivar el ticket.");
      }

      setExito("Ticket reactivado correctamente.");
      await cargarDatos();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al reactivar el ticket."
      );
    } finally {
      setEliminando(null);
    }
  }

  function formatoFecha(fecha: string) {
    return new Date(fecha).toLocaleDateString("es-EC", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  }

  function formatoGalones(valor: number) {
    return Number(valor).toLocaleString("es-EC", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  function etiquetaEstado(ticket: TicketCombustible) {
    if (!ticket.activo) {
      return (
        <span className="badge bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-300">
          Inactivo
        </span>
      );
    }

    const estilos = {
      disponible: "bg-emerald-50 text-emerald-700 ring-emerald-200",
      reservado: "bg-amber-50 text-amber-700 ring-amber-200",
      utilizado: "bg-sky-50 text-sky-700 ring-sky-200",
    };

    const etiquetas = {
      disponible: "Disponible",
      reservado: "Reservado",
      utilizado: "Utilizado",
    };

    return (
      <span
        className={`badge ring-1 ring-inset ${estilos[ticket.estado_ticket]}`}
      >
        {etiquetas[ticket.estado_ticket]}
      </span>
    );
  }

  if (cargando) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-3 text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin text-teal-600" />
          <span className="text-sm font-medium">Cargando tickets...</span>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
    <div className="mx-auto max-w-7xl space-y-6">
      <Breadcrumbs />

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
            <ReceiptText size={25} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Tickets de la compra {compra?.numero_compra}
            </h1>
            <p className="text-sm text-slate-500">
              Administra los tickets de combustible asociados a esta compra.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={cargarDatos}
            className="btn btn-secundario"
          >
            <RefreshCw className="h-4 w-4" />
            Actualizar
          </button>

          <button
            type="button"
            onClick={abrirNuevo}
            className="btn btn-primario"
          >
            <Plus className="h-4 w-4" />
            Agregar ticket
          </button>
        </div>
      </div>

      {error && !modalAbierto && (
        <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {exito && (
        <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{exito}</p>
        </div>
      )}

      {esAdministrador && compra && (
        <SincronizarTicketsExcel
          compraId={compra.id}
          numeroCompra={compra.numero_compra}
          tickets={tickets.filter((ticket) => ticket.activo)}
          onSyncSuccess={() => {
            setError("");
            setExito("Tickets agregados / actualizados desde Excel correctamente.");
            void cargarDatos();
          }}
        />
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-slate-500">
            <Ticket className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-wide">
              Total tickets
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-800">
            {resumen.total}
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-wide">
              Disponibles
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-emerald-700">
            {resumen.disponibles}
          </p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-amber-700">
            <Fuel className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-wide">
              Reservados
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-amber-700">
            {resumen.reservados}
          </p>
        </div>

        <div className="rounded-xl border border-sky-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-sky-700">
            <LockKeyhole className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-wide">
              Utilizados
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-sky-700">
            {resumen.utilizados}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-slate-500">
            <Trash2 className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-wide">
              Inactivos
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-600">
            {resumen.inactivos}
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-200 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-slate-800">
                Tickets registrados
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Los tickets se muestran ordenados por número.
              </p>
            </div>

            <div className="relative w-full sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={busqueda}
                onChange={(event) => setBusqueda(event.target.value)}
                placeholder="Buscar número de ticket..."
                className="campo w-full pl-9 pr-3"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFiltroEstado("activas")}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                filtroEstado === "activas"
                  ? "bg-teal-700 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              Activos ({resumen.total - resumen.inactivos})
            </button>

            <button
              type="button"
              onClick={() => setFiltroEstado("inactivas")}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                filtroEstado === "inactivas"
                  ? "bg-teal-700 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              Inactivos ({resumen.inactivos})
            </button>

            <button
              type="button"
              onClick={() => setFiltroEstado("todas")}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                filtroEstado === "todas"
                  ? "bg-teal-700 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              Todos ({resumen.total})
            </button>
          </div>
        </div>

        {ticketsFiltrados.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
            <div className="mb-3 rounded-full bg-slate-100 p-4">
              <Ticket className="h-7 w-7 text-slate-400" />
            </div>
            <h3 className="font-semibold text-slate-700">
              {tickets.length === 0
                ? "Esta compra todavía no tiene tickets"
                : "No se encontraron tickets"}
            </h3>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              {tickets.length === 0
                ? "Puedes registrar tickets ahora o agregarlos posteriormente."
                : "Intenta buscar con otro número de ticket."}
            </p>
            {tickets.length === 0 && (
              <button
                type="button"
                onClick={abrirNuevo}
                className="btn btn-primario mt-4"
              >
                <Plus className="h-4 w-4" />
                Agregar primer ticket
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="tabla min-w-190">
                <thead>
                  <tr>
                    <th>N.º ticket</th>
                    <th>Galones</th>
                    <th>Estado</th>
                    <th>Registro</th>
                    <th>Historial</th>
                    <th className="text-right">
                      Acciones
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {ticketsFiltrados.map((ticket) => (
                    <tr
                      key={ticket.id}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="font-semibold text-slate-800">
                        {ticket.numero_ticket}
                      </td>

                      <td className="text-slate-700">
                        {formatoGalones(ticket.cantidad_galones)} gal
                      </td>

                      <td>{etiquetaEstado(ticket)}</td>

                      <td className="text-slate-500">
                        {formatoFecha(ticket.created_at)}
                      </td>

                      <td>
                        {ticket.tiene_historial ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                            <LockKeyhole className="h-3.5 w-3.5" />
                            Asociado a orden
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">
                            Sin historial
                          </span>
                        )}
                      </td>

                      <td>
                        <div className="flex justify-end gap-1">
                          {ticket.activo ? (
                            <>
                              <button
                                type="button"
                                onClick={() => abrirEdicion(ticket)}
                                disabled={
                                  ticket.tiene_historial ||
                                  eliminando === ticket.id
                                }
                                title={
                                  ticket.tiene_historial
                                    ? "No se puede editar: tiene historial"
                                    : "Editar ticket"
                                }
                                className="rounded-lg p-2 text-slate-500 transition hover:bg-teal-50 hover:text-teal-700 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-500"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>

                              <button
                                type="button"
                                onClick={() => eliminarTicket(ticket)}
                                disabled={
                                  ticket.estado_ticket !== "disponible" ||
                                  eliminando === ticket.id
                                }
                                title={
                                  ticket.estado_ticket !== "disponible"
                                    ? "No se puede dar de baja: ticket reservado o utilizado"
                                    : "Dar de baja ticket"
                                }
                                className="rounded-lg p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-500"
                              >
                                {eliminando === ticket.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Trash2 className="h-4 w-4" />
                                )}
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => reactivarTicket(ticket)}
                              disabled={eliminando === ticket.id}
                              title="Reactivar ticket"
                              className="rounded-lg p-2 text-emerald-600 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              {eliminando === ticket.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <RefreshCw className="h-4 w-4" />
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

            <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
              Mostrando {ticketsFiltrados.length} de {tickets.length} tickets.
              Los tickets con historial no se pueden editar. Solo los tickets
              disponibles pueden darse de baja.
            </div>
          </>
        )}
      </div>

      {modalAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  {ticketEditando ? "Editar ticket" : "Agregar ticket"}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Compra {compra?.numero_compra}
                </p>
              </div>

              <button
                type="button"
                onClick={cerrarModal}
                disabled={guardando}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={guardarTicket} className="space-y-5 p-6">
              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>{error}</p>
                </div>
              )}

              <div>
                <label
                  htmlFor="numero_ticket"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Número de ticket
                </label>
                <input
                  id="numero_ticket"
                  type="text"
                  maxLength={30}
                  required
                  value={formulario.numero_ticket}
                  onChange={(event) =>
                    setFormulario((actual) => ({
                      ...actual,
                      numero_ticket: event.target.value,
                    }))
                  }
                  placeholder="Ej. TI-001"
                  className="campo w-full"
                />
              </div>

              <div>
                <label
                  htmlFor="cantidad_galones"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Cantidad de galones
                </label>
                <input
                  id="cantidad_galones"
                  type="number"
                  min="0.01"
                  max="99999999.99"
                  step="0.01"
                  required
                  value={formulario.cantidad_galones}
                  onChange={(event) =>
                    setFormulario((actual) => ({
                      ...actual,
                      cantidad_galones: event.target.value,
                    }))
                  }
                  placeholder="Ej. 25.50"
                  className="campo w-full"
                />
                <p className="mt-1 text-xs text-slate-400">
                  Puedes ingresar hasta dos decimales.
                </p>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={cerrarModal}
                  disabled={guardando}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={guardando}
                  className="btn btn-primario"
                >
                  {guardando ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {guardando
                    ? "Guardando..."
                    : ticketEditando
                      ? "Guardar cambios"
                      : "Registrar ticket"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
    </main>
  );
}

export default function TicketsCompraPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="flex items-center gap-3 text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-teal-600" />
            <span className="text-sm font-medium">Cargando tickets...</span>
          </div>
        </div>
      }
    >
      <ContenidoTicketsCompra />
    </Suspense>
  );
}
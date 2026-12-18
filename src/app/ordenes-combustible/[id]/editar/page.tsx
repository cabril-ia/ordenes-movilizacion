"use client";

import {
  Suspense,
  useEffect,
  useEffectEvent,
  useState,
  type FormEvent,
} from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import SemaforoCombustible from "@/components/SemaforoCombustible";
import { obtenerSesion } from "@/lib/sesion-cliente";
import {
  Save,
  Loader2,
  UserRound,
  Truck,
  CalendarDays,
  Fuel,
} from "lucide-react";

type Conductor = {
  id: string;
  cedula: string;
  nombre: string;
  puesto: string;
  activo: boolean;
};

type TipoVehiculo = {
  id: string;
  nombre: string;
};

type Vehiculo = {
  id: string;
  placa: string;
  registro: string;
  marca: string | null;
  tipo_vehiculo_id: string | null;
  tipos_vehiculo: TipoVehiculo | TipoVehiculo[] | null;
  activo: boolean;
};

type CompraCombustible = {
  id: string;
  numero_compra: string;
  activo: boolean;
};

type TicketCombustible = {
  id: string;
  numero_ticket: string;
  cantidad_galones: number | null;
  activo: boolean;
  estado_ticket: "disponible" | "reservado" | "utilizado";
  orden_id?: string | null;
};

function generarTarjeta(nombre: string, fecha: string): string {
  if (!nombre || !fecha) return "";

  const palabras = nombre.trim().split(/\s+/);

  if (palabras.length < 2) return "";

  const inicialNombre = palabras[0][0];
  const inicialApellido =
    palabras.length >= 4 ? palabras[2][0] : palabras[1][0];

  const [, mes, dia] = fecha.split("-");

  if (!mes || !dia) return "";

  return (
    `${inicialNombre}${inicialApellido}`.toUpperCase() + `-${mes}-${dia}`
  );
}

function obtenerTipoVehiculo(vehiculo?: Vehiculo) {
  if (!vehiculo?.tipos_vehiculo) return "";

  const tipo = Array.isArray(vehiculo.tipos_vehiculo)
    ? vehiculo.tipos_vehiculo[0]
    : vehiculo.tipos_vehiculo;

  return tipo?.nombre ?? "";
}

type OrdenCombustible = {
  id: string;
  compra_combustible_id: string;
  ticket_combustible_id: string;
  numero_solicitud: number | string;
  numero_compra: string;
  numero_ticket: string;
  conductor_responsable_id: string;
  conductor_tanqueo_id: string;
  vehiculo_id: string;
  kilometraje: number | string;
  cantidad_galones: number | string | null;
  galones_tanque: number | string;
  fecha: string;
  estado: string;
  created_by: string;
};

function FallbackEdicion() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <div className="flex flex-col items-center gap-3">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-teal-600 border-t-transparent" />
        <p className="text-sm font-medium text-slate-500">
          Cargando formulario de edición...
        </p>
      </div>
    </div>
  );
}

function EditarOrdenCombustibleContenido() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const ordenId = params?.id ?? "";

  const [verificandoAcceso, setVerificandoAcceso] = useState(true);
  const [conductores, setConductores] = useState<Conductor[]>([]);
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [cargandoCatalogos, setCargandoCatalogos] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [guardadoCorrecto, setGuardadoCorrecto] = useState(false);
  const [rol, setRol] = useState("");
  const [usuarioId, setUsuarioId] = useState("");
  const [numeroSolicitud, setNumeroSolicitud] = useState("");
  const [noEditable, setNoEditable] = useState("");

  const [fecha, setFecha] = useState("");

  const [compras, setCompras] = useState<CompraCombustible[]>([]);
  const [compraCombustibleId, setCompraCombustibleId] = useState("");
  const [tickets, setTickets] = useState<TicketCombustible[]>([]);
  const [ticketCombustibleId, setTicketCombustibleId] = useState("");
  const [cargandoTickets, setCargandoTickets] = useState(false);
  const [ticketOriginalId, setTicketOriginalId] = useState("");

  const [conductorResponsableId, setConductorResponsableId] = useState("");
  const [conductorTanqueoId, setConductorTanqueoId] = useState("");
  const [vehiculoId, setVehiculoId] = useState("");

  const [kilometraje, setKilometraje] = useState("");
  const [cantidadGalones, setCantidadGalones] = useState("");
  const [galonesTanque, setGalonesTanque] = useState("0");

  const conductorTanqueoSeleccionado = conductores.find(
    (item) => item.id === conductorTanqueoId
  );

  const vehiculoSeleccionado = vehiculos.find(
    (item) => item.id === vehiculoId
  );

  const ticketSeleccionado = tickets.find(
    (item) => item.id === ticketCombustibleId
  );

  const tarjeta = conductorTanqueoSeleccionado
    ? generarTarjeta(conductorTanqueoSeleccionado.nombre, fecha)
    : "";

  function manejarCambioTicket(nuevoTicketId: string) {
    setTicketCombustibleId(nuevoTicketId);
    setError("");
  }

  async function manejarCambioCompra(
    nuevaCompraId: string,
    ticketPermitidoId = ticketOriginalId
  ) {
    setCompraCombustibleId(nuevaCompraId);
    setTicketCombustibleId("");
    setTickets([]);
    setError("");

    if (!nuevaCompraId) {
      setCargandoTickets(false);
      return;
    }

    try {
      setCargandoTickets(true);

      const respuesta = await fetch(
        `/api/tickets-combustible?compra_id=${nuevaCompraId}&estado=activas`,
        { cache: "no-store" }
      );

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error ?? "No se pudieron cargar los tickets."
        );
      }

      const listaTickets: TicketCombustible[] =
        resultado.tickets ?? [];

      setTickets(
        listaTickets
          .filter(
            (ticket) =>
              ticket.activo &&
              (ticket.estado_ticket === "disponible" ||
                ticket.id === ticketPermitidoId)
          )
          .sort((a, b) =>
            a.numero_ticket.localeCompare(b.numero_ticket, "es", {
              numeric: true,
              sensitivity: "base",
            })
          )
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al cargar los tickets."
      );
    } finally {
      setCargandoTickets(false);
    }
  }

  // Permite usar la función desde el efecto de carga sin volver a
  // ejecutarlo cada vez que cambia el ticket original.
  const cargarTicketsDeCompra = useEffectEvent(
    (compraId: string, ticketPermitidoId: string) =>
      manejarCambioCompra(compraId, ticketPermitidoId)
  );

  useEffect(() => {
    async function verificarAcceso() {
      const sesion = await obtenerSesion();

      if (!sesion) {
        router.replace("/login");
        return;
      }

      if (
        sesion.rol !== "administrador" &&
        sesion.rol !== "operador"
      ) {
        router.replace("/");
        return;
      }

      setRol(sesion.rol);
      setUsuarioId(sesion.usuarioId);
      setVerificandoAcceso(false);
    }

    void verificarAcceso();
  }, [router]);

  useEffect(() => {
    if (verificandoAcceso || !ordenId) return;

    async function cargarCatalogos() {
      try {
        setCargandoCatalogos(true);
        setError("");

        const [
          respuestaConductores,
          respuestaVehiculos,
          respuestaOrden,
          respuestaCompras,
        ] = await Promise.all([
          fetch("/api/conductores", { cache: "no-store" }),
          fetch("/api/vehiculos", { cache: "no-store" }),
          fetch(`/api/ordenes-combustible/${ordenId}`, {
            cache: "no-store",
          }),
          fetch("/api/compras-combustible?estado=activas", {
            cache: "no-store",
          }),
        ]);

        const datosOrden = await respuestaOrden.json();

        const datosCompras = await respuestaCompras.json();

        if (!respuestaCompras.ok) {
          throw new Error(
            datosCompras.error ?? "No se pudieron cargar las compras de combustible."
          );
        }

        const listaCompras: CompraCombustible[] =
          datosCompras.compras ?? [];

        setCompras(listaCompras.filter((item) => item.activo));

        if (!respuestaOrden.ok || !datosOrden.data) {
          throw new Error(
            datosOrden.error ?? "No se pudo cargar la orden de combustible."
          );
        }

        const orden = datosOrden.data as OrdenCombustible;

        // Mismas reglas que el listado y la API:
        // pendiente o rechazada; el operador solo sus propias órdenes.
        const estadoEditable =
          orden.estado === "pendiente" || orden.estado === "rechazada";

        if (
          !estadoEditable ||
          (rol !== "administrador" && orden.created_by !== usuarioId)
        ) {
          setNoEditable(
            "Esta orden no se puede editar. Solo se editan órdenes pendientes o rechazadas, y el operador solo sus propias órdenes."
          );
        }

        setNumeroSolicitud(String(orden.numero_solicitud));
        setFecha(orden.fecha);

        setCompraCombustibleId(orden.compra_combustible_id);
        setTicketOriginalId(orden.ticket_combustible_id);

        await cargarTicketsDeCompra(
          orden.compra_combustible_id,
          orden.ticket_combustible_id
        );

        setTicketCombustibleId(orden.ticket_combustible_id);

        setConductorResponsableId(orden.conductor_responsable_id);
        setConductorTanqueoId(orden.conductor_tanqueo_id);
        setVehiculoId(orden.vehiculo_id);
        setKilometraje(String(orden.kilometraje ?? ""));
        setCantidadGalones(
          orden.cantidad_galones !== null &&
            orden.cantidad_galones !== undefined &&
            Number(orden.cantidad_galones) > 0
            ? String(orden.cantidad_galones)
            : ""
        );
        setGalonesTanque(String(orden.galones_tanque ?? "0"));

        if (!respuestaConductores.ok) {
          throw new Error("No se pudieron cargar los conductores.");
        }

        if (!respuestaVehiculos.ok) {
          throw new Error("No se pudieron cargar los vehículos.");
        }

        const datosConductores = await respuestaConductores.json();
        const datosVehiculos = await respuestaVehiculos.json();

        const listaConductores: Conductor[] =
          datosConductores.conductores ?? [];

        const listaVehiculos: Vehiculo[] = Array.isArray(datosVehiculos)
          ? datosVehiculos
          : [];

        setConductores(listaConductores.filter((item) => item.activo));

        setVehiculos(listaVehiculos.filter((item) => item.activo));
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Ocurrió un error al cargar los catálogos."
        );
      } finally {
        setCargandoCatalogos(false);
      }
    }

    void cargarCatalogos();
  }, [verificandoAcceso, ordenId, rol, usuarioId]);

  function manejarCambioVehiculo(nuevoVehiculoId: string) {
    setVehiculoId(nuevoVehiculoId);
    setError("");
  }

  async function manejarEnvio(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (
      !fecha ||
      !conductorResponsableId ||
      !conductorTanqueoId ||
      !vehiculoId ||
      cantidadGalones === "" ||
      galonesTanque === ""
    ) {
      setError("Completa todos los campos obligatorios.");
      return;
    }

    if (!compraCombustibleId) {
      setError("Selecciona una compra de combustible.");
      return;
    }

    if (!ticketCombustibleId || !ticketSeleccionado) {
      setError("Selecciona un ticket disponible.");
      return;
    }

    if (
      kilometraje.trim() === "" ||
      !Number.isFinite(Number(kilometraje)) ||
      Number(kilometraje) < 0
    ) {
      setError("Ingresa un kilometraje válido.");
      return;
    }

    const cantidadNumero = Number(cantidadGalones);

    if (
      !Number.isFinite(cantidadNumero) ||
      cantidadNumero <= 0 ||
      cantidadNumero > 99999999.99
    ) {
      setError("Ingresa una cantidad de galones válida mayor que cero.");
      return;
    }

    const tanqueNumero = Number(galonesTanque);

    if (!Number.isFinite(tanqueNumero) || tanqueNumero < 0) {
      setError("Los galones en el tanque no pueden ser negativos.");
      return;
    }

    try {
      setGuardando(true);
      setError("");
      setGuardadoCorrecto(false);

      const respuesta = await fetch(`/api/ordenes-combustible/${ordenId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          compra_combustible_id: compraCombustibleId,
          ticket_combustible_id: ticketCombustibleId,
          conductor_responsable_id: conductorResponsableId,
          conductor_tanqueo_id: conductorTanqueoId,
          vehiculo_id: vehiculoId,
          kilometraje: Number(kilometraje),
          cantidad_galones: cantidadNumero,
          galones_tanque: tanqueNumero,
          fecha,
        }),
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error ?? "No se pudo actualizar la orden de combustible."
        );
      }

      setGuardadoCorrecto(true);
      void manejarCambioCompra(compraCombustibleId, ticketCombustibleId);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al guardar la orden."
      );
    } finally {
      setGuardando(false);
    }
  }

  if (verificandoAcceso) {
    return <FallbackEdicion />;
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <Breadcrumbs />

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
              <Fuel size={25} />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Editar orden de combustible
              </h1>
              <p className="text-sm text-slate-500">
                Modifica los datos de la solicitud N.º {numeroSolicitud || "—"}.
              </p>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
            {error}
          </div>
        )}

        {guardadoCorrecto && (
          <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800">
            <p className="font-semibold">
              ¡Orden de combustible actualizada correctamente!
            </p>
            <div className="mt-2 flex flex-wrap gap-4">
              <Link
                href={`/ordenes-combustible/${ordenId}`}
                className="font-semibold underline"
              >
                Ver detalle de la orden
              </Link>
              <Link
                href="/ordenes-combustible"
                className="font-semibold underline"
              >
                Volver al listado de órdenes
              </Link>
            </div>
          </div>
        )}

        {noEditable && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            {noEditable}
            <Link
              href="/ordenes-combustible"
              className="ml-2 font-semibold underline"
            >
              Volver al listado
            </Link>
          </div>
        )}

        {cargandoCatalogos ? (
          <div className="flex items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-10 text-sm text-slate-500">
            <Loader2 className="animate-spin" size={20} />
            Cargando la orden, conductores y vehículos...
          </div>
        ) : noEditable ? null : (
          <form onSubmit={manejarEnvio} className="space-y-4">
            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
                <UserRound className="text-teal-700" size={17} />
                <h2 className="text-sm font-semibold text-slate-800">
                  Conductores responsables
                </h2>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Conductor responsable del vehículo *
                  </label>
                  <select
                    value={conductorResponsableId}
                    onChange={(e) => setConductorResponsableId(e.target.value)}
                    required
                    className="campo w-full"
                  >
                    <option value="">
                      Selecciona el conductor responsable
                    </option>
                    {conductores.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.nombre} — {item.cedula}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Conductor de tanqueo del vehículo *
                  </label>
                  <select
                    value={conductorTanqueoId}
                    onChange={(e) => setConductorTanqueoId(e.target.value)}
                    required
                    className="campo w-full"
                  >
                    <option value="">Selecciona el conductor de tanqueo</option>
                    {conductores.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.nombre} — {item.cedula}
                      </option>
                    ))}
                  </select>
                </div>

                {conductores.length === 0 && (
                  <p className="text-xs text-amber-700 md:col-span-2">
                    No hay conductores activos.
                  </p>
                )}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
                <Truck className="text-teal-700" size={17} />
                <h2 className="text-sm font-semibold text-slate-800">
                  Información del vehículo
                </h2>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Vehículo *
                  </label>
                  <select
                    value={vehiculoId}
                    onChange={(e) => manejarCambioVehiculo(e.target.value)}
                    required
                    className="campo w-full"
                  >
                    <option value="">Selecciona un vehículo</option>
                    {vehiculos.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.placa} — Código MTOP: {item.registro}
                      </option>
                    ))}
                  </select>
                  {vehiculos.length === 0 && (
                    <p className="mt-1 text-xs text-amber-700">
                      No hay vehículos activos.
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Código vehículo MTOP
                  </label>
                  <input
                    value={vehiculoSeleccionado?.registro ?? ""}
                    readOnly
                    className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-700 outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Placa
                  </label>
                  <input
                    value={vehiculoSeleccionado?.placa ?? ""}
                    readOnly
                    className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-700 outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Tipo de vehículo
                  </label>
                  <input
                    value={obtenerTipoVehiculo(vehiculoSeleccionado)}
                    readOnly
                    placeholder="Sin tipo asignado"
                    className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-700 outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Marca
                  </label>
                  <input
                    value={vehiculoSeleccionado?.marca ?? ""}
                    readOnly
                    placeholder="Sin marca"
                    className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-700 outline-none"
                  />
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
                <Fuel className="text-teal-700" size={17} />
                <h2 className="text-sm font-semibold text-slate-800">
                  Datos de combustible
                </h2>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Kilometraje *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={kilometraje}
                    onChange={(e) => {
                      setKilometraje(e.target.value);
                      setError("");
                    }}
                    required
                    placeholder="Ej. 125430"
                    className="campo w-full"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Cantidad de galones *
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    max="99999999.99"
                    step="0.01"
                    value={cantidadGalones}
                    onChange={(e) => {
                      setCantidadGalones(e.target.value);
                      setError("");
                    }}
                    required
                    placeholder="Ej. 15.50"
                    className="campo w-full"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Galones de combustible en el tanque *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={galonesTanque}
                    onChange={(e) => setGalonesTanque(e.target.value)}
                    required
                    placeholder="Ej. 5.00"
                    className="campo w-full"
                  />
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
                <CalendarDays className="text-teal-700" size={17} />
                <h2 className="text-sm font-semibold text-slate-800">
                  Compra, ticket y fecha
                </h2>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Fecha de la orden *
                  </label>
                  <input
                    type="date"
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                    required
                    className="campo w-full"
                  />
                </div>

                {/* COMPRA DE COMBUSTIBLE */}
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Compra de combustible *
                  </label>

                  <select
                    value={compraCombustibleId}
                    onChange={(e) => manejarCambioCompra(e.target.value)}
                    disabled={guardando || cargandoCatalogos}
                    className="campo w-full"
                    required
                  >
                    <option value="">Seleccionar compra</option>

                    {compras.map((compra) => (
                      <option key={compra.id} value={compra.id}>
                        {compra.numero_compra}
                      </option>
                    ))}
                  </select>
                </div>

                {/* TICKET DE COMBUSTIBLE */}
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Ticket de combustible *
                  </label>

                  <select
                    value={ticketCombustibleId}
                    onChange={(e) => manejarCambioTicket(e.target.value)}
                    disabled={
                      !compraCombustibleId || cargandoTickets || guardando
                    }
                    className="campo w-full"
                    required
                  >
                    <option value="">
                      {cargandoTickets
                        ? "Cargando tickets..."
                        : "Seleccionar ticket"}
                    </option>

                    {tickets.map((ticket) => (
                      <option key={ticket.id} value={ticket.id}>
                        Ticket {ticket.numero_ticket}
                        {ticket.id === ticketOriginalId ? " (Actual)" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Tarjeta (automática)
                  </label>
                  <input
                    value={tarjeta}
                    readOnly
                    placeholder="XX-MM-DD"
                    className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-semibold text-teal-800 outline-none"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Se genera con el conductor de tanqueo.
                  </p>
                </div>
              </div>

              <SemaforoCombustible
                numeroCompra={
                  compras.find((item) => item.id === compraCombustibleId)
                    ?.numero_compra ?? null
                }
                galones={tickets.reduce(
                  (total, ticket) => total + Number(ticket.cantidad_galones || 0),
                  0
                )}
                cargando={cargandoTickets}
              />
            </section>

            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <Link
                href="/ordenes-combustible"
                className="btn btn-secundario btn-sm"
              >
                Cancelar
              </Link>

              <button
                type="submit"
                disabled={
                  guardando ||
                  cargandoCatalogos ||
                  cargandoTickets ||
                  conductores.length === 0 ||
                  vehiculos.length === 0 ||
                  compras.length === 0 ||
                  !ticketCombustibleId ||
                  !!noEditable
                }
                className="btn btn-primario btn-sm"
              >
                {guardando ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Guardando...
                  </>
                ) : (
                  <>
                    <Save size={16} />
                    Guardar cambios
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default function EditarOrdenCombustiblePage() {
  return (
    <Suspense fallback={<FallbackEdicion />}>
      <EditarOrdenCombustibleContenido />
    </Suspense>
  );
}
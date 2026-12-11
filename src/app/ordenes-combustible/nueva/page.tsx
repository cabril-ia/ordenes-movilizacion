"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import SemaforoCombustible from "@/components/SemaforoCombustible";
import { createClient } from "@/lib/supabase/client";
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
  conductor_responsable_id: string | null;
  conductor_responsable: {
    id: string;
    cedula: string;
    nombre: string;
    activo: boolean;
  } | null;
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
  cantidad_galones: number;
  activo: boolean;
  estado_ticket: "disponible" | "reservado" | "utilizado";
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

export default function NuevaOrdenCombustiblePage() {
  const router = useRouter();

  const [verificandoAcceso, setVerificandoAcceso] = useState(true);
  const [conductores, setConductores] = useState<Conductor[]>([]);
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [cargandoCatalogos, setCargandoCatalogos] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [numeroSolicitudGenerado, setNumeroSolicitudGenerado] = useState<
    number | null
  >(null);

  const [fecha, setFecha] = useState("");

  const [compras, setCompras] = useState<CompraCombustible[]>([]);
  const [compraCombustibleId, setCompraCombustibleId] = useState("");
  const [tickets, setTickets] = useState<TicketCombustible[]>([]);
  const [ticketCombustibleId, setTicketCombustibleId] = useState("");
  const [cargandoTickets, setCargandoTickets] = useState(false);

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

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("rol, activo")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError || !profile || !profile.activo) {
        await supabase.auth.signOut();
        router.replace("/login");
        return;
      }

      if (
        profile.rol !== "administrador" &&
        profile.rol !== "operador"
      ) {
        router.replace("/");
        return;
      }

      setVerificandoAcceso(false);
    }

    void verificarAcceso();
  }, [router]);

  useEffect(() => {
    if (verificandoAcceso) return;

    const hoy = new Date();
    const fechaLocal = new Date(
      hoy.getTime() - hoy.getTimezoneOffset() * 60000
    )
      .toISOString()
      .slice(0, 10);

    setFecha(fechaLocal);

    async function cargarCatalogos() {
      try {
        setCargandoCatalogos(true);
        setError("");

        const [
          respuestaConductores,
          respuestaVehiculos,
          respuestaCompras,
        ] = await Promise.all([
          fetch("/api/conductores", { cache: "no-store" }),
          fetch("/api/vehiculos", { cache: "no-store" }),
          fetch("/api/compras-combustible?estado=activas", {
            cache: "no-store",
          }),
        ]);

        if (!respuestaConductores.ok) {
          throw new Error("No se pudieron cargar los conductores.");
        }

        if (!respuestaVehiculos.ok) {
          throw new Error("No se pudieron cargar los vehículos.");
        }

        if (!respuestaCompras.ok) {
          throw new Error("No se pudieron cargar las compras de combustible.");
        }

        const [
          datosConductores,
          datosVehiculos,
          datosCompras,
        ] = await Promise.all([
          respuestaConductores.json(),
          respuestaVehiculos.json(),
          respuestaCompras.json(),
        ]);

        const listaConductores: Conductor[] =
          datosConductores.conductores ?? [];

        const listaCompras: CompraCombustible[] =
          datosCompras.compras ?? [];

        const listaVehiculos: Vehiculo[] = Array.isArray(datosVehiculos)
          ? datosVehiculos
          : [];

        setConductores(
          listaConductores.filter((item) => item.activo)
        );

        setVehiculos(
          listaVehiculos.filter((item) => item.activo)
        );

        const comprasActivas = listaCompras.filter((item) => item.activo);

        setCompras(comprasActivas);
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
  }, [verificandoAcceso]);

  async function manejarCambioCompra(nuevaCompraId: string) {
    setCompraCombustibleId(nuevaCompraId);
    setTicketCombustibleId("");
    setTickets([]);
    setCantidadGalones("");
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
              ticket.estado_ticket === "disponible"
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

  function manejarCambioTicket(nuevoTicketId: string) {
    setTicketCombustibleId(nuevoTicketId);

    const ticket = tickets.find(
      (item) => item.id === nuevoTicketId
    );

    setCantidadGalones(
      ticket ? String(ticket.cantidad_galones) : ""
    );

    setError("");
  }

  function manejarCambioVehiculo(nuevoVehiculoId: string) {
    setVehiculoId(nuevoVehiculoId);

    const vehiculo = vehiculos.find(
      (item) => item.id === nuevoVehiculoId
    );

    setConductorResponsableId(
      vehiculo?.conductor_responsable_id ?? ""
    );

    setError("");
  }

  async function manejarEnvio(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (
      !fecha ||
      !compraCombustibleId ||
      !ticketCombustibleId ||
      !ticketSeleccionado ||
      !vehiculoId ||
      !vehiculoSeleccionado?.conductor_responsable_id ||
      !conductorResponsableId ||
      !conductorTanqueoId ||
      kilometraje === "" ||
      galonesTanque === ""
    ) {
      setError(
        "Completa todos los campos obligatorios y verifica que el vehículo tenga un conductor responsable asignado."
      );
      return;
    }

    const kilometrajeNumero = Number(kilometraje);
    const tanqueNumero = Number(galonesTanque);
    const cantidadNumero = Number(ticketSeleccionado.cantidad_galones);

    if (
      !Number.isFinite(kilometrajeNumero) ||
      kilometrajeNumero < 0
    ) {
      setError("Ingresa un kilometraje válido y no negativo.");
      return;
    }

    if (!Number.isFinite(cantidadNumero) || cantidadNumero <= 0) {
      setError("El ticket seleccionado no tiene una cantidad de galones válida.");
      return;
    }

    if (!Number.isFinite(tanqueNumero) || tanqueNumero < 0) {
      setError("Los galones en el tanque no pueden ser negativos.");
      return;
    }

    try {
      setGuardando(true);
      setError("");
      setNumeroSolicitudGenerado(null);

      const respuesta = await fetch("/api/ordenes-combustible", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fecha,
          compra_combustible_id: compraCombustibleId,
          ticket_combustible_id: ticketCombustibleId,
          conductor_responsable_id: conductorResponsableId,
          conductor_tanqueo_id: conductorTanqueoId,
          vehiculo_id: vehiculoId,
          kilometraje: kilometrajeNumero,
          galones_tanque: tanqueNumero,
        }),
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error ?? "No se pudo crear la orden de combustible."
        );
      }

      setNumeroSolicitudGenerado(Number(resultado.numero_solicitud));

      // Recarga los tickets de la compra para actualizar los galones disponibles.
      void manejarCambioCompra(compraCombustibleId);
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
                Nueva orden de combustible
              </h1>
              <p className="text-sm text-slate-500">
                Completa los datos para registrar una orden de combustible.
              </p>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
            {error}
          </div>
        )}

        {numeroSolicitudGenerado !== null && (
          <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800">
            <p className="font-semibold">
              ¡Orden de combustible creada correctamente!
            </p>
            <p className="mt-1">
              Número de solicitud:{" "}
              <strong>{numeroSolicitudGenerado}</strong>
            </p>
            <Link
              href="/ordenes-combustible"
              className="mt-2 inline-block font-semibold underline"
            >
              Volver al listado de órdenes
            </Link>
          </div>
        )}

        {cargandoCatalogos ? (
          <div className="flex items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-10 text-sm text-slate-500">
            <Loader2 className="animate-spin" size={20} />
            Cargando conductores y vehículos...
          </div>
        ) : (
          <form onSubmit={manejarEnvio} className="space-y-4">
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
                  <input
                    type="text"
                    value={
                      vehiculoSeleccionado?.conductor_responsable
                        ? `${vehiculoSeleccionado.conductor_responsable.nombre} — ${vehiculoSeleccionado.conductor_responsable.cedula}`
                        : ""
                    }
                    readOnly
                    placeholder="Selecciona primero un vehículo"
                    className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-700 outline-none"
                  />
                  {vehiculoId && !conductorResponsableId && (
                    <p className="mt-1 text-xs text-amber-700">
                      Este vehículo no tiene un conductor responsable asignado.
                    </p>
                  )}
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
                <Fuel className="text-teal-700" size={17} />
                <h2 className="text-sm font-semibold text-slate-800">
                  Datos de combustible
                </h2>
              </div>

              <div className="grid gap-3 sm:grid-cols-1">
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

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Compra de combustible *
                  </label>
                  <select
                    value={compraCombustibleId}
                    onChange={(e) => manejarCambioCompra(e.target.value)}
                    required
                    className="campo w-full"
                  >
                    <option value="">Selecciona una compra</option>
                    {compras.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.numero_compra}
                      </option>
                    ))}
                  </select>

                  {compras.length === 0 && (
                    <p className="mt-1 text-xs text-amber-700">
                      No hay compras de combustible activas.
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Número de ticket *
                  </label>
                  <select
                    value={ticketCombustibleId}
                    onChange={(e) => manejarCambioTicket(e.target.value)}
                    required
                    disabled={
                      !compraCombustibleId ||
                      cargandoTickets ||
                      tickets.length === 0
                    }
                    className="campo w-full"
                  >
                    <option value="">
                      {!compraCombustibleId
                        ? "Primero selecciona una compra"
                        : cargandoTickets
                          ? "Cargando tickets..."
                          : tickets.length === 0
                            ? "No hay tickets disponibles"
                            : "Selecciona un ticket"}
                    </option>

                    {tickets.map((item) => (
                      <option key={item.id} value={item.id}>
                        Ticket {item.numero_ticket} —{" "}
                        {Number(item.cantidad_galones).toFixed(2)} galones
                      </option>
                    ))}
                  </select>

                  {cargandoTickets && (
                    <p className="mt-1 text-xs text-teal-700">
                      Cargando tickets disponibles...
                    </p>
                  )}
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

            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
                <Fuel className="text-teal-700" size={17} />
                <h2 className="text-sm font-semibold text-slate-800">
                  Cantidad de galones
                </h2>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Cantidad de galones *
                  </label>
                  <input
                    type="number"
                    value={cantidadGalones}
                    readOnly
                    placeholder="Se completa al seleccionar un ticket"
                    className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-semibold text-teal-800 outline-none"
                  />

                  {ticketSeleccionado && (
                    <p className="mt-1 text-xs text-teal-700">
                      Cantidad obtenida del ticket{" "}
                      {ticketSeleccionado.numero_ticket}.
                    </p>
                  )}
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
                  cargandoTickets ||
                  cargandoCatalogos ||
                  conductores.length === 0 ||
                  vehiculos.length === 0 ||
                  compras.length === 0 ||
                  !ticketCombustibleId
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
                    Crear orden de combustible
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
"use client";

import {
  Suspense,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import {
  ArrowLeft,
  ClipboardList,
  Save,
  Loader2,
  UserRound,
  Truck,
  CalendarDays,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Conductor = {
  id: string;
  cedula: string;
  nombre: string;
  puesto: string;
  activo: boolean;
};

type Vehiculo = {
  id: string;
  placa: string;
  registro: string;
  activo: boolean;
};

type Ruta = {
  id: string;
  nombre: string;
  kilometros: number;
  activo: boolean;
};

type Funcionario = {
  id: string;
  cedula: string;
  nombre: string;
  cargo: string;
  activo: boolean;
};

type Orden = {
  id: string;
  numero_orden: number;
  fecha: string;
  tarjeta: string | null;
  unidad_administrativa: string;
  conductor_id: string;
  vehiculo_id: string;
  cedula_conductor: string;
  nombre_conductor: string;
  puesto_conductor: string;
  placa_vehiculo: string;
  registro_vehiculo: string;
  funcionario_id: string | null;
  nombre_funcionario: string | null;
  cargo_funcionario: string | null;
  hora_salida: string;
  hora_llegada: string | null;
  kilometraje_salida: number;
  kilometraje_llegada: number | null;
  destino: string;
  ruta_id: string | null;
  nombre_ruta: string | null;
  kilometros_ruta: number | null;
  observaciones: string | null;
  estado: string;
  creado_por: string;
  motivo_rechazo: string | null;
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
    `${inicialNombre}${inicialApellido}`.toUpperCase() +
    `-${mes}-${dia}`
  );
}

function EditarOrdenContenido() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const ordenId = params.id;

  const [orden, setOrden] = useState<Orden | null>(null);
  const [conductores, setConductores] = useState<Conductor[]>([]);
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [rutas, setRutas] = useState<Ruta[]>([]);
  const [funcionarios, setFuncionarios] = useState<Funcionario[]>([]);

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [rol, setRol] = useState("");

  const [fecha, setFecha] = useState("");
  const [unidadAdministrativa, setUnidadAdministrativa] = useState("");
  const [funcionarioId, setFuncionarioId] = useState("");
  const [conductorId, setConductorId] = useState("");
  const [vehiculoId, setVehiculoId] = useState("");
  const [rutaId, setRutaId] = useState("");
  const [horaSalida, setHoraSalida] = useState("");
  const [horaLlegada, setHoraLlegada] = useState("");
  const [kilometrajeSalida, setKilometrajeSalida] = useState("");
  const [observaciones, setObservaciones] = useState("");

  const [kilometrajeMinimo, setKilometrajeMinimo] = useState<number | null>(null);
  const [consultandoKilometraje, setConsultandoKilometraje] = useState(false);
  const [kilometrajeConsultado, setKilometrajeConsultado] = useState(false);

  const vehiculoIdActual = useRef("");

  const rutaSeleccionada = rutas.find(
    (item) => item.id === rutaId
  );

  const conductorSeleccionado = conductores.find(
    (item) => item.id === conductorId
  );

  const tarjeta = conductorSeleccionado
    ? generarTarjeta(conductorSeleccionado.nombre, fecha)
    : "";

  const kilometrajeLlegadaCalculado =
    rutaSeleccionada && kilometrajeSalida !== ""
      ? Number(kilometrajeSalida) + Number(rutaSeleccionada.kilometros)
      : null;

  async function manejarCambioVehiculo(
    nuevoVehiculoId: string,
    ordenIdConsulta?: string
  ) {
    vehiculoIdActual.current = nuevoVehiculoId;
    setVehiculoId(nuevoVehiculoId);
    setKilometrajeSalida("");
    setKilometrajeMinimo(null);
    setKilometrajeConsultado(false);
    setError("");

    if (!nuevoVehiculoId) {
      setConsultandoKilometraje(false);
      return;
    }

    try {
      setConsultandoKilometraje(true);

      const url = ordenIdConsulta
        ? `/api/vehiculos/${nuevoVehiculoId}/ultimo-kilometraje?orden_id=${ordenIdConsulta}`
        : `/api/vehiculos/${nuevoVehiculoId}/ultimo-kilometraje`;

      const respuesta = await fetch(url, {
        cache: "no-store",
      });

      const resultado = await respuesta.json();

      if (nuevoVehiculoId !== vehiculoIdActual.current) {
        return;
      }

      if (!respuesta.ok) {
        throw new Error(
          resultado.error ?? "No se pudo consultar el kilometraje."
        );
      }

      setKilometrajeConsultado(true);

      if (resultado.kilometraje !== null) {
        const ultimoKilometraje = Number(resultado.kilometraje);

        setKilometrajeMinimo(ultimoKilometraje);
        setKilometrajeSalida(String(ultimoKilometraje));
      }
    } catch (err) {
      if (nuevoVehiculoId === vehiculoIdActual.current) {
        setError(
          err instanceof Error
            ? err.message
            : "No se pudo consultar el kilometraje del vehículo."
        );
      }
    } finally {
      if (nuevoVehiculoId === vehiculoIdActual.current) {
        setConsultandoKilometraje(false);
      }
    }
  }

  useEffect(() => {
    async function cargarDatos() {
      try {
        setCargando(true);
        setError("");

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

        if (
          perfil.rol !== "administrador" &&
          perfil.rol !== "operador"
        ) {
          router.replace("/");
          return;
        }

        setRol(perfil.rol);

        const [
          respuestaOrdenes,
          respuestaConductores,
          respuestaVehiculos,
          respuestaFuncionarios,
          respuestaRutas,
        ] = await Promise.all([
          fetch("/api/ordenes", { cache: "no-store" }),
          fetch("/api/conductores", { cache: "no-store" }),
          fetch("/api/vehiculos", { cache: "no-store" }),
          fetch("/api/funcionarios", { cache: "no-store" }),
          supabase
            .from("rutas")
            .select("id, nombre, kilometros, activo")
            .order("nombre", { ascending: true }),
        ]);

        if (!respuestaOrdenes.ok) {
          throw new Error("No se pudieron consultar las órdenes.");
        }

        if (!respuestaConductores.ok) {
          throw new Error("No se pudieron cargar los conductores.");
        }

        if (!respuestaVehiculos.ok) {
          throw new Error("No se pudieron cargar los vehículos.");
        }

        if (!respuestaFuncionarios.ok) {
          throw new Error("No se pudieron cargar los funcionarios.");
        }

        if (respuestaRutas.error) {
          throw new Error("No se pudieron cargar las rutas.");
        }

        const datosOrdenes = await respuestaOrdenes.json();
        const datosConductores = await respuestaConductores.json();
        const datosVehiculos = await respuestaVehiculos.json();
        const datosFuncionarios = await respuestaFuncionarios.json();
        const datosRutas: Ruta[] = respuestaRutas.data ?? [];

        const ordenEncontrada: Orden | undefined =
          (datosOrdenes.data ?? []).find(
            (item: Orden) => item.id === ordenId
          );

        if (!ordenEncontrada) {
          throw new Error(
            "La orden no existe o no tienes permiso para consultarla."
          );
        }

        if (perfil.rol === "operador") {
          if (ordenEncontrada.creado_por !== user.id) {
            throw new Error(
              "No tienes permiso para editar una orden creada por otro usuario."
            );
          }

          if (
            ordenEncontrada.estado !== "borrador" &&
            ordenEncontrada.estado !== "rechazada"
          ) {
            throw new Error(
              "Solo puedes editar tus órdenes en estado borrador o rechazado."
            );
          }
        }

        if (perfil.rol === "administrador") {
          if (
            ordenEncontrada.estado !== "borrador" &&
            ordenEncontrada.estado !== "pendiente" &&
            ordenEncontrada.estado !== "rechazada"
          ) {
            throw new Error(
              "Esta orden no se puede editar porque su estado no lo permite."
            );
          }
        }

        setOrden(ordenEncontrada);

        const listaConductores: Conductor[] =
          datosConductores.conductores ?? [];

        const listaVehiculos: Vehiculo[] =
          Array.isArray(datosVehiculos) ? datosVehiculos : [];

        const listaFuncionarios: Funcionario[] =
          datosFuncionarios.funcionarios ?? [];

        setConductores(listaConductores);
        setVehiculos(listaVehiculos);
        setFuncionarios(listaFuncionarios);
        setRutas(datosRutas);

        setFecha(ordenEncontrada.fecha);
        setUnidadAdministrativa(
          ordenEncontrada.unidad_administrativa
        );
        setFuncionarioId(ordenEncontrada.funcionario_id ?? "");
        setConductorId(ordenEncontrada.conductor_id);

        setHoraSalida(
          ordenEncontrada.hora_salida?.slice(0, 5) ?? ""
        );
        setHoraLlegada(
          ordenEncontrada.hora_llegada?.slice(0, 5) ?? ""
        );

        await manejarCambioVehiculo(
          ordenEncontrada.vehiculo_id,
          ordenEncontrada.id
        );

        setKilometrajeSalida(
          String(ordenEncontrada.kilometraje_salida)
        );

        setRutaId(ordenEncontrada.ruta_id ?? "");
        setObservaciones(ordenEncontrada.observaciones ?? "");
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Ocurrió un error al cargar la orden."
        );
      } finally {
        setCargando(false);
      }
    }

    cargarDatos();
  }, [ordenId, router]);

  async function manejarEnvio(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (
      !funcionarioId ||
      !fecha ||
      !conductorId ||
      !vehiculoId ||
      !horaSalida ||
      kilometrajeSalida === "" ||
      !rutaId
    ) {
      setError("Completa todos los campos obligatorios.");
      return;
    }

    const kmSalida = Number(kilometrajeSalida);

    if (!Number.isFinite(kmSalida) || kmSalida < 0) {
      setError("El kilometraje de salida no es válido.");
      return;
    }

    if (consultandoKilometraje) {
      setError("Espera a que termine la consulta del kilometraje.");
      return;
    }

    if (vehiculoId && !kilometrajeConsultado) {
      setError(
        "No se pudo verificar el último kilometraje del vehículo. Vuelve a seleccionarlo e inténtalo nuevamente."
      );
      return;
    }

    if (
      kilometrajeMinimo !== null &&
      kmSalida < kilometrajeMinimo
    ) {
      setError(
        `El kilometraje de salida no puede ser menor a ${kilometrajeMinimo.toFixed(2)} km.`
      );
      return;
    }

    try {
      setGuardando(true);
      setError("");

      const respuesta = await fetch(`/api/ordenes/${ordenId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          accion: "editar",
          fecha,
          tarjeta,
          funcionario_id: funcionarioId,
          conductor_id: conductorId,
          vehiculo_id: vehiculoId,
          hora_salida: horaSalida,
          hora_llegada: horaLlegada || null,
          kilometraje_salida: kmSalida,
          ruta_id: rutaId,
          observaciones: observaciones.trim() || null,
          unidad_administrativa: unidadAdministrativa.trim(),
        }),
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error ?? "No se pudo actualizar la orden."
        );
      }

      router.push("/ordenes");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al actualizar la orden."
      );
    } finally {
      setGuardando(false);
    }
  }

  const funcionarioActual = funcionarios.find(
    (item) => item.id === funcionarioId
  );

  const conductorActual = conductores.find(
    (item) => item.id === conductorId
  );

  const vehiculoActual = vehiculos.find(
    (item) => item.id === vehiculoId
  );

  if (cargando) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-3 text-slate-500">
          <Loader2 size={22} className="animate-spin" />
          Cargando información de la orden...
        </div>
      </div>
    );
  }

  if (error && !orden) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="mx-auto max-w-2xl rounded-2xl border border-red-200 bg-white p-7 shadow-sm">
          <h1 className="text-xl font-bold text-slate-800">
            No se puede editar la orden
          </h1>

          <p className="mt-3 text-sm text-red-700">{error}</p>

          <Link
            href="/ordenes"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800"
          >
            <ArrowLeft size={17} />
            Volver a órdenes
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <Breadcrumbs />

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            

            <h1 className="flex items-center gap-3 text-2xl font-bold text-slate-800">
              <span className="rounded-xl bg-teal-100 p-2 text-teal-700">
                <ClipboardList size={25} />
              </span>
              Editar orden de movilización
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Orden N.º {orden?.numero_orden}
            </p>
          </div>

          <span className="w-fit rounded-full bg-amber-100 px-4 py-2 text-sm font-semibold text-amber-700">
            {orden?.estado === "rechazada"
              ? "Rechazada"
              : orden?.estado === "pendiente"
                ? "Pendiente"
                : "Borrador"}
          </span>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {orden?.motivo_rechazo && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4">
            <p className="text-sm font-semibold text-red-800">
              Motivo del rechazo
            </p>
            <p className="mt-1 text-sm text-red-700">
              {orden.motivo_rechazo}
            </p>
          </div>
        )}

        <form onSubmit={manejarEnvio} className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
            <div className="mb-6 flex items-center gap-3 border-b border-slate-100 pb-4">
              <CalendarDays className="text-teal-700" size={21} />
              <div>
                <h2 className="font-semibold text-slate-800">
                  Información general
                </h2>
                <p className="text-xs text-slate-500">
                  Datos administrativos de la orden
                </p>
              </div>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Fecha de la orden *
                </label>
                <input
                  type="date"
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Unidad administrativa *
                </label>
                <input
                  type="text"
                  value={unidadAdministrativa}
                  onChange={(e) =>
                    setUnidadAdministrativa(e.target.value)
                  }
                  required
                  maxLength={200}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
            <div className="mb-6 flex items-center gap-3 border-b border-slate-100 pb-4">
              <UserRound className="text-teal-700" size={21} />
              <div>
                <h2 className="font-semibold text-slate-800">
                  Conductor y vehículo
                </h2>
                <p className="text-xs text-slate-500">
                  Selecciona los recursos de la movilización
                </p>
              </div>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Funcionario solicitante *
                </label>

                <select
                  value={funcionarioId}
                  onChange={(e) => setFuncionarioId(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                >
                  <option value="">Selecciona un funcionario</option>

                  {funcionarioActual && !funcionarioActual.activo && (
                    <option value={funcionarioActual.id}>
                      {funcionarioActual.nombre} — {funcionarioActual.cargo} — Inactivo
                    </option>
                  )}

                  {funcionarios
                    .filter((item) => item.activo)
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.nombre} — {item.cargo}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Conductor *
                </label>
                <select
                  value={conductorId}
                  onChange={(e) => setConductorId(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                >
                  <option value="">Selecciona un conductor</option>

                  {conductorActual &&
                    !conductorActual.activo && (
                      <option value={conductorActual.id}>
                        {conductorActual.nombre} — Inactivo
                      </option>
                    )}

                  {conductores
                    .filter((item) => item.activo)
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.nombre} — {item.cedula}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Vehículo *
                </label>
                <select
                  value={vehiculoId}
                  onChange={(e) =>
                    manejarCambioVehiculo(e.target.value, ordenId)
                  }
                  required
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                >
                  <option value="">Selecciona un vehículo</option>

                  {vehiculoActual &&
                    !vehiculoActual.activo && (
                      <option value={vehiculoActual.id}>
                        {vehiculoActual.placa} — Inactivo
                      </option>
                    )}

                  {vehiculos
                    .filter((item) => item.activo)
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.placa} — Registro: {item.registro}
                      </option>
                    ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Tarjeta (generada automáticamente)
                </label>

                <input
                  type="text"
                  value={tarjeta}
                  readOnly
                  placeholder="Se genera al seleccionar conductor y fecha"
                  className="w-full rounded-xl border border-slate-300 bg-slate-100 px-4 py-3 text-sm font-semibold tracking-wide text-slate-700 outline-none"
                />

                <p className="mt-2 text-xs text-slate-500">
                  Se actualiza automáticamente según las iniciales del conductor y la fecha de la orden.
                </p>
              </div>
            </div>

            {(conductores.filter((item) => item.activo).length === 0 ||
              vehiculos.filter((item) => item.activo).length === 0 ||
              funcionarios.filter((item) => item.activo).length === 0) && (
              <p className="mt-4 text-xs text-amber-700">
                Comprueba que existan funcionarios, conductores y vehículos activos para poder guardar los cambios.
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
            <div className="mb-6 flex items-center gap-3 border-b border-slate-100 pb-4">
              <Truck className="text-teal-700" size={21} />
              <div>
                <h2 className="font-semibold text-slate-800">
                  Datos de movilización
                </h2>
                <p className="text-xs text-slate-500">
                  Información de salida, llegada y destino
                </p>
              </div>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Hora de salida *
                </label>
                <input
                  type="time"
                  value={horaSalida}
                  onChange={(e) => setHoraSalida(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Hora de llegada
                </label>
                <input
                  type="time"
                  value={horaLlegada}
                  onChange={(e) => setHoraLlegada(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Kilometraje de salida *
                </label>
                <input
                  type="number"
                  min={kilometrajeMinimo ?? 0}
                  step="0.01"
                  value={kilometrajeSalida}
                  onChange={(e) => {
                    setKilometrajeSalida(e.target.value);
                    setError("");
                  }}
                  required
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />

                {consultandoKilometraje && (
                  <p className="mt-2 text-xs text-teal-700">
                    Consultando último kilometraje del vehículo...
                  </p>
                )}

                {kilometrajeMinimo !== null && (
                  <p className="mt-2 text-xs text-slate-500">
                    El kilometraje de salida no puede ser menor a{" "}
                    {kilometrajeMinimo.toFixed(2)} km.
                  </p>
                )}
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Ruta / Destino *
                </label>

                <select
                  value={rutaId}
                  onChange={(e) => setRutaId(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                >
                  <option value="">Selecciona una ruta</option>

                  {rutas
                    .filter((item) => item.activo || item.id === rutaId)
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.nombre} — {Number(item.kilometros).toFixed(2)} km
                        {!item.activo ? " — Inactiva" : ""}
                      </option>
                    ))}
                </select>

                {rutas.length === 0 && (
                  <p className="mt-2 text-xs text-amber-700">
                    No hay rutas registradas disponibles.
                  </p>
                )}
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Kilometraje de llegada (calculado)
                </label>

                <input
                  type="text"
                  value={
                    kilometrajeLlegadaCalculado !== null
                      ? kilometrajeLlegadaCalculado.toFixed(2)
                      : ""
                  }
                  readOnly
                  placeholder="Se calcula automáticamente"
                  className="w-full rounded-xl border border-slate-300 bg-slate-100 px-4 py-3 text-sm text-slate-700 outline-none"
                />

                <p className="mt-2 text-xs text-slate-500">
                  Se calcula sumando los kilómetros de la ruta al kilometraje de salida.
                </p>
              </div>

              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Observaciones
                </label>
                <textarea
                  value={observaciones}
                  onChange={(e) => setObservaciones(e.target.value)}
                  rows={4}
                  maxLength={2000}
                  className="w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />
              </div>
            </div>
          </section>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link
              href="/ordenes"
              className="rounded-xl border border-slate-300 bg-white px-6 py-3 text-center text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Cancelar
            </Link>

            <button
              type="submit"
              disabled={
                guardando ||
                consultandoKilometraje ||
                (!!vehiculoId && !kilometrajeConsultado)
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {guardando ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Guardando cambios...
                </>
              ) : (
                <>
                  <Save size={18} />
                  Guardar cambios
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function EditarOrdenPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50">
          <Loader2 size={32} className="animate-spin text-teal-700" />
        </div>
      }
    >
      <EditarOrdenContenido />
    </Suspense>
  );
}
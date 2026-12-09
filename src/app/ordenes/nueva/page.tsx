"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft,
  ClipboardList,
  Save,
  Loader2,
  UserRound,
  Truck,
  CalendarDays,
} from "lucide-react";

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

const UNIDAD_PREDETERMINADA =
  "DIRECCIÓN DISTRITAL DE 07D02 MACHALA - EL ORO - MIT";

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

export default function NuevaOrdenPage() {
  const router = useRouter();
  const [verificandoAcceso, setVerificandoAcceso] = useState(true);

  const [conductores, setConductores] = useState<Conductor[]>([]);
  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [rutas, setRutas] = useState<Ruta[]>([]);
  const [funcionarios, setFuncionarios] = useState<Funcionario[]>([]);
  const [cargandoCatalogos, setCargandoCatalogos] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const [fecha, setFecha] = useState("");
  const [unidadAdministrativa, setUnidadAdministrativa] =
    useState(UNIDAD_PREDETERMINADA);
  const [conductorId, setConductorId] = useState("");
  const [funcionarioId, setFuncionarioId] = useState("");
  const [vehiculoId, setVehiculoId] = useState("");
  const [horaSalida, setHoraSalida] = useState("");
  const [horaLlegada, setHoraLlegada] = useState("");
  const [kilometrajeSalida, setKilometrajeSalida] = useState("");
  const [kilometrajeMinimo, setKilometrajeMinimo] = useState<number | null>(
    null
  );
  const [consultandoKilometraje, setConsultandoKilometraje] = useState(false);
  const [kilometrajeConsultado, setKilometrajeConsultado] = useState(false);
  const [rutaId, setRutaId] = useState("");
  const [observaciones, setObservaciones] = useState("");

  const vehiculoIdActual = useRef("");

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

  useEffect(() => {
    if (verificandoAcceso) {
      return;
    }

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
          respuestaRutas,
          respuestaFuncionarios,
        ] = await Promise.all([
          fetch("/api/conductores", { cache: "no-store" }),
          fetch("/api/vehiculos", { cache: "no-store" }),
          fetch("/api/rutas", { cache: "no-store" }),
          fetch("/api/funcionarios", { cache: "no-store" }),
        ]);

        if (!respuestaConductores.ok) {
          throw new Error("No se pudieron cargar los conductores.");
        }

        if (!respuestaVehiculos.ok) {
          throw new Error("No se pudieron cargar los vehículos.");
        }

        if (!respuestaRutas.ok) {
          throw new Error("No se pudieron cargar las rutas.");
        }

        if (!respuestaFuncionarios.ok) {
          throw new Error(
            "No se pudieron cargar los funcionarios solicitantes."
          );
        }

        const datosConductores = await respuestaConductores.json();
        const datosVehiculos = await respuestaVehiculos.json();
        const datosRutas = await respuestaRutas.json();
        const datosFuncionarios = await respuestaFuncionarios.json();

        const listaConductores: Conductor[] =
          datosConductores.conductores ?? [];

        const listaVehiculos: Vehiculo[] =
          Array.isArray(datosVehiculos) ? datosVehiculos : [];

        const listaFuncionarios: Funcionario[] =
          datosFuncionarios.funcionarios ?? [];

        const conductoresActivos = listaConductores.filter(
          (conductor) => conductor.activo
        );

        const vehiculosActivos = listaVehiculos.filter(
          (vehiculo) => vehiculo.activo
        );

        const funcionariosActivos = listaFuncionarios.filter(
          (funcionario) => funcionario.activo
        );

        setConductores(conductoresActivos);
        setVehiculos(vehiculosActivos);
        setRutas(datosRutas.rutas ?? []);
        setFuncionarios(funcionariosActivos);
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

    cargarCatalogos();
  }, [verificandoAcceso]);

  async function manejarCambioVehiculo(nuevoVehiculoId: string) {
    vehiculoIdActual.current = nuevoVehiculoId;
    setVehiculoId(nuevoVehiculoId);
    setKilometrajeSalida("");
    setKilometrajeMinimo(null);
    setError("");
    setKilometrajeConsultado(false);

    if (!nuevoVehiculoId) {
      setConsultandoKilometraje(false);
      return;
    }

    try {
      setConsultandoKilometraje(true);

      const respuesta = await fetch(
        `/api/vehiculos/${nuevoVehiculoId}/ultimo-kilometraje`,
        { cache: "no-store" }
      );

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

  async function manejarEnvio(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (
      !fecha ||
      !conductorId ||
      !funcionarioId ||
      !vehiculoId ||
      !horaSalida ||
      !horaLlegada ||
      !kilometrajeSalida ||
      !rutaId
    ) {
      setError("Completa todos los campos obligatorios.");
      return;
    }

    const kilometraje = Number(kilometrajeSalida);

    if (!Number.isFinite(kilometraje) || kilometraje < 0) {
      setError("El kilometraje debe ser un número válido y no negativo.");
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
      kilometraje < kilometrajeMinimo
    ) {
      setError(
        `El kilometraje de salida no puede ser menor a ${kilometrajeMinimo.toFixed(2)} km.`
      );
      return;
    }

    try {
      setGuardando(true);
      setError("");

      const respuesta = await fetch("/api/ordenes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fecha,
          tarjeta,
          conductor_id: conductorId,
          funcionario_id: funcionarioId,
          vehiculo_id: vehiculoId,
          hora_salida: horaSalida,
          hora_llegada: horaLlegada,
          kilometraje_salida: Number(kilometrajeSalida),
          ruta_id: rutaId,
          observaciones,
          unidad_administrativa: unidadAdministrativa,
        }),
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(
          resultado.error ?? "No se pudo crear la orden."
        );
      }

      router.push("/ordenes");
      router.refresh();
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
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mx-auto max-w-6xl space-y-4">
        <Breadcrumbs />

        {/* Encabezado compacto */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">

            <div>
              <h1 className="flex items-center gap-2 text-lg font-bold text-slate-800 md:text-xl">
                <ClipboardList className="text-teal-700" size={20} />
                Nueva orden de movilización
              </h1>
              <p className="text-xs text-slate-500">
                Completa los datos para registrar una nueva orden.
              </p>
            </div>
          </div>

          <span className="w-fit rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
            Nueva · Pendiente de aprobación
          </span>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
            {error}
          </div>
        )}

        {cargandoCatalogos ? (
          <div className="flex items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-10 text-sm text-slate-500">
            <Loader2 className="animate-spin" size={20} />
            Cargando conductores, vehículos y funcionarios...
          </div>
        ) : (
          <form onSubmit={manejarEnvio} className="space-y-4">
            {/* Información general */}
            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
                <CalendarDays className="text-teal-700" size={17} />
                <h2 className="text-sm font-semibold text-slate-800">
                  Información general
                </h2>
              </div>

              <div className="grid gap-3 lg:grid-cols-12">
                <div className="lg:col-span-3">
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Fecha de la orden *
                  </label>
                  <input
                    type="date"
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  />
                </div>

                <div className="lg:col-span-3">
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Tarjeta (auto)
                  </label>
                  <input
                    type="text"
                    value={tarjeta}
                    readOnly
                    placeholder="XX-MM-DD"
                    className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-semibold text-teal-800 outline-none"
                  />
                </div>

                <div className="lg:col-span-6">
                  <label className="mb-1 block text-xs font-medium text-slate-700">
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
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  />
                </div>
              </div>
            </section>

            {/* Solicitante, conductor y vehículo en 3 columnas */}
            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
                <UserRound className="text-teal-700" size={17} />
                <h2 className="text-sm font-semibold text-slate-800">
                  Solicitante, conductor y vehículo
                </h2>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Funcionario solicitante *
                  </label>
                  <select
                    value={funcionarioId}
                    onChange={(e) => setFuncionarioId(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  >
                    <option value="">Selecciona un funcionario</option>
                    {funcionarios.map((funcionario) => (
                      <option key={funcionario.id} value={funcionario.id}>
                        {funcionario.nombre} — {funcionario.cargo}
                      </option>
                    ))}
                  </select>
                  {funcionarios.length === 0 && (
                    <p className="mt-1 text-xs text-amber-700">
                      No hay funcionarios activos.
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Conductor *
                  </label>
                  <select
                    value={conductorId}
                    onChange={(e) => setConductorId(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  >
                    <option value="">Selecciona un conductor</option>
                    {conductores.map((conductor) => (
                      <option key={conductor.id} value={conductor.id}>
                        {conductor.nombre} — {conductor.cedula}
                      </option>
                    ))}
                  </select>
                  {conductores.length === 0 && (
                    <p className="mt-1 text-xs text-amber-700">
                      No hay conductores activos.
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Vehículo *
                  </label>
                  <select
                    value={vehiculoId}
                    onChange={(e) => manejarCambioVehiculo(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  >
                    <option value="">Selecciona un vehículo</option>
                    {vehiculos.map((vehiculo) => (
                      <option key={vehiculo.id} value={vehiculo.id}>
                        {vehiculo.placa} — Reg: {vehiculo.registro}
                      </option>
                    ))}
                  </select>
                  {vehiculos.length === 0 && (
                    <p className="mt-1 text-xs text-amber-700">
                      No hay vehículos activos.
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* Datos de movilización */}
            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
                <Truck className="text-teal-700" size={17} />
                <h2 className="text-sm font-semibold text-slate-800">
                  Datos de movilización
                </h2>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Hora de salida *
                  </label>
                  <input
                    type="time"
                    value={horaSalida}
                    onChange={(e) => setHoraSalida(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Hora de llegada *
                  </label>
                  <input
                    type="time"
                    value={horaLlegada}
                    onChange={(e) => setHoraLlegada(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Kilometraje salida *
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
                    placeholder="Ej. 125430"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  />
                  {consultandoKilometraje && (
                    <p className="mt-1 text-xs text-teal-700">
                      Consultando kilometraje...
                    </p>
                  )}
                  {kilometrajeMinimo !== null && (
                    <p className="mt-1 text-xs text-teal-700">
                      Mínimo: <strong>{kilometrajeMinimo.toFixed(2)} km</strong>
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Kilometraje llegada (auto)
                  </label>
                  <input
                    type="text"
                    value={
                      kilometrajeLlegadaCalculado !== null
                        ? `${kilometrajeLlegadaCalculado.toFixed(2)} km`
                        : ""
                    }
                    readOnly
                    placeholder="Salida + ruta"
                    className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-600 outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="ruta"
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    Ruta <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="ruta"
                    value={rutaId}
                    onChange={(e) => setRutaId(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  >
                    <option value="">Selecciona una ruta</option>
                    {rutas
                      .filter((ruta) => ruta.activo)
                      .map((ruta) => (
                        <option key={ruta.id} value={ruta.id}>
                          {ruta.nombre} — {ruta.kilometros} km
                        </option>
                      ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Observaciones
                  </label>
                  <input
                    type="text"
                    value={observaciones}
                    onChange={(e) => setObservaciones(e.target.value)}
                    maxLength={2000}
                    placeholder="Observaciones adicionales (opcional)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  />
                </div>
              </div>
            </section>

            {/* Acciones */}
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <Link
                href="/ordenes"
                className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-center text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                Cancelar
              </Link>

              <button
                type="submit"
                disabled={
                  guardando ||
                  consultandoKilometraje ||
                  (!!vehiculoId && !kilometrajeConsultado) ||
                  cargandoCatalogos ||
                  conductores.length === 0 ||
                  vehiculos.length === 0 ||
                  funcionarios.length === 0
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {guardando ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Guardando...
                  </>
                ) : (
                  <>
                    <Save size={16} />
                    Crear orden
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
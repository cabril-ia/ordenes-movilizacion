"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import { ResumenVencimientos } from "@/components/AvisoVigencia";
import { useConfirmar } from "@/components/ConfirmDialog";
import { createClient } from "@/lib/supabase/client";
import { obtenerSesion } from "@/lib/sesion-cliente";
import { Plus, CarFront, CheckCircle2, XCircle } from "lucide-react";
import {
  type TipoVehiculo,
  type Conductor,
  type Vehiculo,
  type FormularioVehiculo,
  formularioInicial,
} from "./_componentes/tipos";
import TablaVehiculos from "./_componentes/TablaVehiculos";
import ModalVehiculo from "./_componentes/ModalVehiculo";

export default function VehiculosPage() {
  const router = useRouter();
  const [verificandoAcceso, setVerificandoAcceso] = useState(true);

  const [vehiculos, setVehiculos] = useState<Vehiculo[]>([]);
  const [tiposVehiculo, setTiposVehiculo] = useState<TipoVehiculo[]>([]);
  const [conductores, setConductores] = useState<Conductor[]>([]);
  const [cargandoConductores, setCargandoConductores] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<
    "activos" | "inactivos" | "todos"
  >("activos");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [cambiandoEstado, setCambiandoEstado] = useState<string | null>(null);

  const [modalAbierto, setModalAbierto] = useState(false);
  const [vehiculoSeleccionado, setVehiculoSeleccionado] =
    useState<Vehiculo | null>(null);

  const [formulario, setFormulario] =
    useState<FormularioVehiculo>(formularioInicial);

  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  const cargarVehiculos = useCallback(async () => {
    setCargando(true);
    setError("");

    try {
      const respuesta = await fetch("/api/vehiculos", {
        cache: "no-store",
      });

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudieron cargar los vehículos.");
      }

      setVehiculos(datos);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al cargar los vehículos."
      );
    } finally {
      setCargando(false);
    }
  }, []);

  const cargarTiposVehiculo = useCallback(async () => {
    const supabase = createClient();

    const { data, error } = await supabase
      .from("tipos_vehiculo")
      .select("id, nombre")
      .eq("activo", true)
      .order("nombre", { ascending: true });

    if (error) {
      console.error("Error al cargar tipos de vehículo:", error);
      return;
    }

    setTiposVehiculo(data ?? []);
  }, []);

  const cargarConductores = useCallback(async () => {
    setCargandoConductores(true);

    const supabase = createClient();

    const { data, error } = await supabase
      .from("conductores")
      .select("id, cedula, nombre, activo")
      .eq("activo", true)
      .order("nombre", { ascending: true });

    if (error) {
      console.error("Error al cargar conductores:", error);
      setConductores([]);
    } else {
      setConductores(data ?? []);
    }

    setCargandoConductores(false);
  }, []);

  useEffect(() => {
    async function verificarAcceso() {
      const sesion = await obtenerSesion();

      if (!sesion) {
        router.replace("/login");
        return;
      }

      if (sesion.rol !== "administrador") {
        router.replace("/");
        return;
      }

      setVerificandoAcceso(false);
      await cargarVehiculos();
      await cargarTiposVehiculo();
      await cargarConductores();
    }

    void verificarAcceso();
  }, [router, cargarVehiculos, cargarTiposVehiculo, cargarConductores]);

  const conductoresDisponibles = useMemo(() => {
    return conductores.filter((conductor) => {
      const vehiculoAsignado = vehiculos.find(
        (vehiculo) =>
          vehiculo.conductor_responsable_id === conductor.id
      );

      return (
        !vehiculoAsignado ||
        vehiculoAsignado.id === vehiculoSeleccionado?.id
      );
    });
  }, [conductores, vehiculos, vehiculoSeleccionado]);

  const vehiculosFiltrados = useMemo(() => {
    const termino = busqueda.toLowerCase().trim();

    return vehiculos.filter((vehiculo) => {
      const coincideEstado =
        filtroEstado === "todos" ||
        (filtroEstado === "activos" ? vehiculo.activo : !vehiculo.activo);

      if (!coincideEstado) return false;
      if (!termino) return true;

      return (
        [
          vehiculo.placa,
          vehiculo.registro,
          vehiculo.marca || "",
          vehiculo.modelo || "",
          vehiculo.color || "",
          vehiculo.tipos_vehiculo?.nombre || "",
          vehiculo.anio_fabricacion?.toString() || "",
        ].some((valor) => valor.toLowerCase().includes(termino)) ||
        (vehiculo.conductor_responsable?.nombre ?? "")
          .toLowerCase()
          .includes(termino) ||
        (vehiculo.conductor_responsable?.cedula ?? "")
          .toLowerCase()
          .includes(termino)
      );
    });
  }, [vehiculos, busqueda, filtroEstado]);

  const totalVehiculos = vehiculos.length;
  const vehiculosActivos = vehiculos.filter((v) => v.activo).length;
  const vehiculosInactivos = totalVehiculos - vehiculosActivos;

  function abrirNuevo() {
    setVehiculoSeleccionado(null);
    setFormulario(formularioInicial);
    setError("");
    setMensaje("");
    setModalAbierto(true);
  }

  function abrirEdicion(vehiculo: Vehiculo) {
    setVehiculoSeleccionado(vehiculo);
    setFormulario({
      placa: vehiculo.placa,
      registro: vehiculo.registro,
      anio_fabricacion: vehiculo.anio_fabricacion?.toString() || "",
      modelo: vehiculo.modelo || "",
      marca: vehiculo.marca || "",
      color: vehiculo.color || "",
      vigencia_matricula: vehiculo.vigencia_matricula || "",
      tipo_vehiculo_id: vehiculo.tipo_vehiculo_id || "",
      conductor_responsable_id: vehiculo.conductor_responsable_id ?? "",
    });
    setError("");
    setMensaje("");
    setModalAbierto(true);
  }

  function cerrarModal() {
    if (guardando) return;

    setModalAbierto(false);
    setVehiculoSeleccionado(null);
    setFormulario(formularioInicial);
    setError("");
  }

  async function guardarVehiculo(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setMensaje("");

    const placa = formulario.placa.trim().toUpperCase();
    const registro = formulario.registro.trim();
    const anioFabricacion = formulario.anio_fabricacion.trim();
    const modelo = formulario.modelo.trim();
    const marca = formulario.marca.trim();
    const color = formulario.color.trim();
    const vigenciaMatricula = formulario.vigencia_matricula;
    const tipoVehiculoId = formulario.tipo_vehiculo_id || null;

    if (placa.length < 3 || placa.length > 15) {
      setError("La placa debe tener entre 3 y 15 caracteres.");
      return;
    }

    if (registro.length < 1 || registro.length > 20) {
      setError("El registro debe tener entre 1 y 20 caracteres.");
      return;
    }

    if (!formulario.conductor_responsable_id) {
      setError("Debes seleccionar un conductor responsable.");
      return;
    }

    if (anioFabricacion) {
      const anio = Number(anioFabricacion);

      if (
        !Number.isInteger(anio) ||
        anio < 1900 ||
        anio > new Date().getFullYear() + 1
      ) {
        setError("El año de fabricación no es válido.");
        return;
      }
    }

    setGuardando(true);

    try {
      const esEdicion = Boolean(vehiculoSeleccionado);

      const respuesta = await fetch(
        esEdicion
          ? `/api/vehiculos/${vehiculoSeleccionado!.id}`
          : "/api/vehiculos",
        {
          method: esEdicion ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            placa,
            registro,
            anio_fabricacion: anioFabricacion ? Number(anioFabricacion) : null,
            modelo: modelo || null,
            marca: marca || null,
            color: color || null,
            vigencia_matricula: vigenciaMatricula || null,
            tipo_vehiculo_id: tipoVehiculoId,
            conductor_responsable_id: formulario.conductor_responsable_id,
          }),
        }
      );

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo guardar el vehículo.");
      }

      setModalAbierto(false);
      setVehiculoSeleccionado(null);
      setFormulario(formularioInicial);
      setMensaje(
        esEdicion
          ? "Vehículo actualizado correctamente."
          : "Vehículo registrado correctamente."
      );

      await cargarVehiculos();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al guardar el vehículo."
      );
    } finally {
      setGuardando(false);
    }
  }

  const pedirConfirmacion = useConfirmar();

  async function cambiarEstado(vehiculo: Vehiculo) {
    const accion = vehiculo.activo ? "desactivar" : "activar";

    const confirmado = await pedirConfirmacion(
      `¿Estás seguro de ${accion} el vehículo ${vehiculo.placa}?`
    );

    if (!confirmado) return;

    setCambiandoEstado(vehiculo.id);
    setError("");
    setMensaje("");

    try {
      const respuesta = await fetch(`/api/vehiculos/${vehiculo.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ activo: !vehiculo.activo }),
      });

      const datos = await respuesta.json();

      if (!respuesta.ok) {
        throw new Error(datos.error || "No se pudo cambiar el estado.");
      }

      setMensaje(
        vehiculo.activo
          ? "Vehículo desactivado correctamente."
          : "Vehículo activado correctamente."
      );

      await cargarVehiculos();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al cambiar el estado."
      );
    } finally {
      setCambiandoEstado(null);
    }
  }

  const formatoFecha = (fecha: string) =>
    new Intl.DateTimeFormat("es-EC", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(new Date(fecha));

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

  const resumen = [
    {
      titulo: "Total de vehículos",
      valor: totalVehiculos,
      icono: CarFront,
      color: "text-teal-600",
    },
    {
      titulo: "Vehículos activos",
      valor: vehiculosActivos,
      icono: CheckCircle2,
      color: "text-emerald-600",
    },
    {
      titulo: "Vehículos inactivos",
      valor: vehiculosInactivos,
      icono: XCircle,
      color: "text-slate-400",
    },
  ];

  const claseAccion =
    "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700";

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <Breadcrumbs />

        {/* ENCABEZADO */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
              <CarFront size={25} />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Vehículos
              </h1>
              <p className="text-sm text-slate-500">
                Administra el registro de vehículos institucionales.
              </p>
            </div>
          </div>

          <button onClick={abrirNuevo} className="btn btn-primario">
            <Plus size={18} />
            Nuevo vehículo
          </button>
        </div>

        {/* MENSAJES */}
        {error && !modalAbierto && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <div className="flex items-start gap-3">
              <XCircle size={19} className="mt-0.5 shrink-0" />
              <p>{error}</p>
            </div>
          </div>
        )}

        {mensaje && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            <div className="flex items-start gap-3">
              <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
              <p>{mensaje}</p>
            </div>
          </div>
        )}

        {/* RESUMEN */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {resumen.map((tarjeta) => {
            const Icono = tarjeta.icono;

            return (
              <div
                key={tarjeta.titulo}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-slate-500">
                    {tarjeta.titulo}
                  </p>
                  <Icono className={`shrink-0 ${tarjeta.color}`} size={21} />
                </div>
                <p className="mt-3 text-3xl font-bold text-slate-900">
                  {cargando ? "—" : tarjeta.valor}
                </p>
              </div>
            );
          })}
        </div>

        {/* AVISO DE VENCIMIENTOS */}
        {!cargando && (
          <ResumenVencimientos
            fechas={vehiculos
              .filter((item) => item.activo)
              .map((item) => item.vigencia_matricula)}
            queVence="matrícula"
            sujeto={["vehículo activo", "vehículos activos"]}
          />
        )}

        <TablaVehiculos
          vehiculosFiltrados={vehiculosFiltrados}
          totalVehiculos={totalVehiculos}
          vehiculosActivos={vehiculosActivos}
          vehiculosInactivos={vehiculosInactivos}
          busqueda={busqueda}
          setBusqueda={setBusqueda}
          filtroEstado={filtroEstado}
          setFiltroEstado={setFiltroEstado}
          cargando={cargando}
          cargandoConductores={cargandoConductores}
          cargarVehiculos={cargarVehiculos}
          cargarTiposVehiculo={cargarTiposVehiculo}
          cargarConductores={cargarConductores}
          abrirEdicion={abrirEdicion}
          cambiarEstado={cambiarEstado}
          cambiandoEstado={cambiandoEstado}
          claseAccion={claseAccion}
          formatoFecha={formatoFecha}
        />
      </div>

      <ModalVehiculo
        modalAbierto={modalAbierto}
        vehiculoSeleccionado={vehiculoSeleccionado}
        formulario={formulario}
        setFormulario={setFormulario}
        tiposVehiculo={tiposVehiculo}
        conductoresDisponibles={conductoresDisponibles}
        cargandoConductores={cargandoConductores}
        guardando={guardando}
        error={error}
        cerrarModal={cerrarModal}
        guardarVehiculo={guardarVehiculo}
      />
    </main>
  );
}

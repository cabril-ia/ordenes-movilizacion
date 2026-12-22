import { Fragment } from "react";
import { type OrdenCombustible } from "./tipos";
import { formatoFecha } from "./utilidades";

// =====================================================
// FORMATO DE IMPRESIÓN (CONSUMO DE COMBUSTIBLE ECOPAÍS)
// =====================================================

export function numeroImpresion(
  valor: number | string | null | undefined,
  decimales: number
) {
  const numero = Number(valor);

  if (valor === null || valor === undefined || valor === "" || !Number.isFinite(numero)) {
    return "0";
  }

  return numero.toLocaleString("es-EC", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales === 0 ? 3 : decimales,
  });
}

export function FormatoOrdenImpresion({
  orden,
  esCopia = false,
}: {
  orden: OrdenCombustible;
  esCopia?: boolean;
}) {
  const filas: [string, string, string, string][] = [
    [
      "CONDUCTOR RESPONSABLE VEHÍCULO:",
      orden.nombre_conductor_responsable,
      "CÓDIGO VEHÍCULO MTOP:",
      orden.codigo_vehiculo_mtop,
    ],
    [
      "CONDUCTOR TANQUEO VEHÍCULO:",
      orden.nombre_conductor_tanqueo,
      "TIPO VEHÍCULO:",
      orden.nombre_tipo_vehiculo || "—",
    ],
    [
      "KILOMETRAJE:",
      numeroImpresion(orden.kilometraje, 0),
      "MARCA:",
      orden.marca || "—",
    ],
    [
      "CANTIDAD EN GALONES:",
      numeroImpresion(orden.cantidad_galones, 2),
      "PLACA:",
      orden.placa,
    ],
    ["TARJETA:", orden.tarjeta, "FECHA:", formatoFecha(orden.fecha)],
  ];

  return (
    <div className={`copia-combustible ${esCopia ? "copia-secundaria" : ""}`}>
      <div className="encabezado-comb encabezado-comb-grid">
        <div className="logo-comb-izq">
          <img
            src="/images/logo-gobierno-ecuador.png"
            alt="Gobierno del Ecuador"
            className="h-12 w-auto object-contain"
          />
        </div>

        <div className="encabezado-comb-centro">
          <div className="titulo-ministerio">
            DIRECCIÓN DISTRITAL DE 07D02 MACHALA - EL ORO
          </div>
          <div className="titulo-direccion">
            Dirección Administrativa
          </div>
          <div className="titulo-direccion">Consumo de Combustible</div>
        </div>

        <div className="encabezado-comb-der">
          MINISTERIO DE INFRAESTRUCTURA Y TECNOLOGÍA
        </div>
      </div>

      <div className="fila-datos-comb">
        <span>DATOS</span>
        <span className="tipo-copia">{esCopia}</span>
        <span className="solicitud-comb">
          SOLICITUD N°:
          <span className="numero-solicitud">{orden.numero_solicitud}</span>
        </span>
      </div>

      <table className="tabla-comb">
        <tbody>
          {filas.map(([etiquetaIzq, valorIzq, etiquetaDer, valorDer]) => (
            <Fragment key={etiquetaIzq}>
              <tr>
                <th>{etiquetaIzq}</th>
                <th>{etiquetaDer}</th>
              </tr>
              <tr>
                <td>{valorIzq || "—"}</td>
                <td>{valorDer || "—"}</td>
              </tr>
            </Fragment>
          ))}

          <tr>
            <th>GALONES COMBUSTIBLE EN EL TANQUE:</th>
            <td>{numeroImpresion(orden.galones_tanque, 0)}</td>
          </tr>
        </tbody>
      </table>

      <div className="firmas-comb mt-4">
        <div>
          <div className="referencia-comb">
            # Orden de Compra: {orden.numero_compra || "—"}
          </div>
          <div className="linea-firma mt-10 mb-1.5" />
          <div className="nombre-firma">{orden.nombre_conductor_tanqueo}</div>
        </div>

        <div>
          <div className="referencia-comb">
            # TICKET: {orden.numero_ticket || "—"}
          </div>
          <div className="linea-firma mt-10 mb-1.5" />
          <div className="nombre-firma">Administrador de Combustible</div>
        </div>
      </div>
      {esCopia && <div className="marca-copia">C O P I A</div>}
    </div>
  );
}
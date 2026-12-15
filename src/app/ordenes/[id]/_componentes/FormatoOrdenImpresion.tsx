import { type Orden } from "./tipos";
import { formatoFecha, formatoHora, obtenerSiglas } from "./utilidades";

export function FormatoOrdenImpresion({
  orden,
  esCopia = false,
}: {
  orden: Orden;
  esCopia?: boolean;
}) {
  return (
    <div className={`copia-orden ${esCopia ? "copia-secundaria" : ""}`}>
      <table className="tabla-orden">
        <tbody>
          <tr>
            <th colSpan={7} className="encabezado-institucional">
              MINISTERIO DE INFRAESTRUCTURA Y TECNOLOGIA
            </th>
            <td rowSpan={3} className="siglas-conductor">
              {obtenerSiglas(orden.nombre_conductor)}
            </td>
          </tr>

          <tr>
            <th colSpan={7} className="titulo-orden">
              ORDEN DE MOVILIZACIÓN
            </th>
          </tr>

          <tr>
            <td className="celda-label">FECHA</td>
            <td colSpan={3} className="celda-centrada">
              {formatoFecha(orden.fecha)}
            </td>
            <td colSpan={3} className="celda-centrada">
              {orden.numero_orden}
            </td>
          </tr>

          <tr>
            <td className="celda-label">UNIDAD ADMINISTRATIVA</td>
            <td colSpan={7}>{orden.unidad_administrativa}</td>
          </tr>

          <tr>
            <td className="celda-label">VEHICULO No.</td>
            <td colSpan={2} className="celda-centrada">
              {orden.placa_vehiculo}
            </td>
            <td className="celda-label">NOMBRE DEL CONDUCTOR</td>
            <td colSpan={4} className="celda-centrada">
              {orden.nombre_conductor}
            </td>
          </tr>

          <tr>
            <td className="celda-label">REGISTRO No.</td>
            <td colSpan={2} className="celda-centrada">
              {orden.registro_vehiculo}
            </td>
            <td className="celda-label">NOMBRE DEL SOLICITANTE</td>
            <td colSpan={4} className="celda-centrada">
              {orden.nombre_funcionario || "—"}
              {orden.cargo_funcionario ? ` - ${orden.cargo_funcionario}` : ""}
            </td>
          </tr>

          <tr>
            <th colSpan={2}>HORA</th>
            <th colSpan={2}>KILOMETRAJE</th>
            <th rowSpan={2} colSpan={2}>
              DESTINO
            </th>
            <th rowSpan={2} colSpan={2}>
              OBSERVACIONES
            </th>
          </tr>

          <tr>
            <th>SALIDA</th>
            <th>LLEGADA</th>
            <th>SALIDA</th>
            <th>LLEGADA</th>
          </tr>

          <tr className="fila-datos">
            <td>{formatoHora(orden.hora_salida)}</td>
            <td>{orden.hora_llegada ? formatoHora(orden.hora_llegada) : ""}</td>
            <td>{orden.kilometraje_salida ?? ""}</td>
            <td>{orden.kilometraje_llegada ?? ""}</td>
            <td colSpan={2}>{orden.destino}</td>
            <td colSpan={2}>{orden.observaciones || ""}</td>
          </tr>
        </tbody>
      </table>

      <div className="firmas-orden">
        <div>
          SOLICITADO POR EL
          <br />
          CONDUCTOR
        </div>

        <div>FUNCIONARIO RESPONSABLE</div>
      </div>

      {esCopia && <div className="marca-copia">C O P I A</div>}
    </div>
  );
}

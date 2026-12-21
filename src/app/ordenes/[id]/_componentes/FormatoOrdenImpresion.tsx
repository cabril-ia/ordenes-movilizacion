import { type Orden } from "./tipos";
import { formatoFecha, formatoHora, obtenerSiglas } from "./utilidades";

function formatoNombre(texto: string | null | undefined): string {
  if (!texto) return "—";

  const minusculas = new Set(["de", "del", "la", "las", "los", "y", "e"]);

  return texto
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((palabra, idx) => {
      if (idx > 0 && minusculas.has(palabra)) return palabra;
      return palabra.charAt(0).toUpperCase() + palabra.slice(1);
    })
    .join(" ");
}

function formatoSolicitante(orden: Orden): string {
  if (!orden.nombre_funcionario) return "—";
  const nombre = formatoNombre(orden.nombre_funcionario);
  if (!orden.cargo_funcionario) return nombre;
  return `${nombre} - ${formatoNombre(orden.cargo_funcionario)}`;
}

export function FormatoOrdenImpresion({
  orden,
  esCopia = false,
}: {
  orden: Orden;
  esCopia?: boolean;
}) {
  const nombreConductor = formatoNombre(orden.nombre_conductor);
  const nombreFuncionario = formatoNombre(orden.nombre_funcionario);

  return (
    <div className={`copia-orden ${esCopia ? "copia-secundaria" : ""}`}>
      <div className="encabezado-mov-grid">
        <div className="logo-mov-izq">
          <img
            src="/images/logo-gobierno-ecuador.png"
            alt="Gobierno del Ecuador"
            className="logo-mov-img"
          />
        </div>

        <div className="encabezado-mov-centro">
          <div className="titulo-mov-distrito">
            DIRECCIÓN DISTRITAL DE 07D02 MACHALA - EL ORO
          </div>
          <div className="titulo-mov-sub">Dirección Administrativa</div>
          <div className="titulo-mov-sub">Orden de Movilización</div>
        </div>

        <div className="encabezado-mov-der">
          MINISTERIO DE INFRAESTRUCTURA Y TECNOLOGÍA
        </div>
      </div>

      <table className="tabla-orden">
        <colgroup>
          <col style={{ width: "16%" }} />
          <col style={{ width: "10%" }} />
          <col style={{ width: "10%" }} />
          <col style={{ width: "15%" }} />
          <col style={{ width: "11%" }} />
          <col style={{ width: "11%" }} />
          <col style={{ width: "13%" }} />
          <col style={{ width: "14%" }} />
        </colgroup>
        <tbody>
          <tr>
            <td className="celda-label">FECHA</td>
            <td colSpan={3} className="celda-centrada">
              {formatoFecha(orden.fecha)}
            </td>
            <td colSpan={3} className="celda-centrada">
              {orden.numero_orden}
            </td>
            <td rowSpan={2} className="siglas-conductor">
              {obtenerSiglas(orden.nombre_conductor)}
            </td>
          </tr>

          <tr>
            <td className="celda-label">UNIDAD ADMINISTRATIVA</td>
            <td colSpan={6}>{orden.unidad_administrativa}</td>
          </tr>

          <tr>
            <td className="celda-label">VEHICULO No.</td>
            <td colSpan={2} className="celda-centrada">
              {orden.placa_vehiculo}
            </td>
            <td className="celda-label">NOMBRE DEL CONDUCTOR</td>
            <td colSpan={4} className="celda-centrada">
              {nombreConductor}
            </td>
          </tr>

          <tr>
            <td className="celda-label">REGISTRO No.</td>
            <td colSpan={2} className="celda-centrada">
              {orden.registro_vehiculo}
            </td>
            <td className="celda-label">NOMBRE DEL SOLICITANTE</td>
            <td colSpan={4} className="celda-centrada">
              {formatoSolicitante(orden)}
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
        <div className="bloque-firma-orden">
          <div className="linea-firma-orden" />
          <div className="titulo-firma-orden">
            SOLICITADO POR EL
            <br />
            CONDUCTOR
          </div>
          <div className="subtexto-firma-orden">{nombreConductor}</div>
        </div>

        <div className="bloque-firma-orden">
          <div className="linea-firma-orden" />
          <div className="titulo-firma-orden">FUNCIONARIO RESPONSABLE</div>
          <div className="subtexto-firma-orden">{nombreFuncionario}</div>
        </div>
      </div>

      {esCopia && <div className="marca-copia">C O P I A</div>}
    </div>
  );
}
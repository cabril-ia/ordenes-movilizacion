import { type Orden } from "./tipos";
import { formatoFecha, formatoHora } from "./utilidades";

// Estilos de impresión incluidos en el componente (no requiere globals.css)
const ESTILOS = `
/* Orden de movilización: original + copia en una hoja A4 completa */
.om-hoja { width: 100%; color: #000; font-family: Arial, sans-serif; }

.om-copia {
  height: 136mm;
  display: flex;
  flex-direction: column;
  break-inside: avoid;
  page-break-inside: avoid;
}

.om-encabezado {
  display: grid;
  grid-template-columns: auto 1fr 46mm;
  align-items: center;
  gap: 2mm;
  height: 18mm;
}
.om-logo { height: 11mm; width: auto; }
.om-centro { text-align: center; font-size: 12pt; font-weight: 700; line-height: 1.25; }
.om-ministerio { text-align: right; font-size: 9pt; font-weight: 700; color: #1d4ed8; }

.om-tabla { width: 100%; table-layout: fixed; border-collapse: collapse; }
.om-tabla th,
.om-tabla td {
  border: 1.2px solid #000;
  padding: 1mm 1.2mm;
  text-align: center;
  vertical-align: middle;
  line-height: 1.15;
  overflow-wrap: break-word;
}
.om-tabla td { font-size: 13pt; }
.om-tabla th { font-size: 11pt; font-weight: 700; }
.om-tabla th.om-label { font-size: 9.5pt; }
.om-baja { height: 9mm; }
.om-media { height: 12mm; }
.om-sub { height: 8mm; }
.om-datos { height: 35mm; }
.om-tabla .om-datos td { font-size: 14pt; }

.om-firmas {
  display: flex;
  justify-content: space-between;
  margin-top: auto;
  padding: 0 8mm 1mm;
  text-align: center;
  font-size: 11pt;
  font-weight: 700;
  line-height: 1.25;
}
.om-firma { width: 70mm; border-top: 1.2px solid #000; padding-top: 1.5mm; }

.om-marca {
  height: 11mm;
  line-height: 11mm;
  text-align: center;
  font-size: 28pt;
  letter-spacing: 14px;
  color: #666;
}
`;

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
  const nombreAdministrativo = "Cristhian Abril";

  return (
    <div className="om-hoja">
      <style>{ESTILOS}</style>
      <div className="om-copia">
        <div className="om-encabezado">
          <img
            src="/images/logo-gobierno-ecuador.png"
            alt="Gobierno del Ecuador"
            className="om-logo"
            style={{ height: "11mm", width: "auto" }}
          />
          <div className="om-centro">
            DIRECCIÓN DISTRITAL DE 07D02 MACHALA - EL ORO
            <br />
            Dirección Administrativa
            <br />
            Orden de Movilización
          </div>
          <div className="om-ministerio">
            MINISTERIO DE INFRAESTRUCTURA Y TECNOLOGÍA
          </div>
        </div>

        <table className="om-tabla">
          <colgroup>
            {[16, 11, 11, 13, 31, 8, 10].map((ancho, i) => (
              <col key={i} style={{ width: `${ancho}%` }} />
            ))}
          </colgroup>
          <tbody>
            <tr className="om-baja">
              <th className="om-label">FECHA</th>
              <td colSpan={6}>{formatoFecha(orden.fecha)}</td>
            </tr>
            <tr className="om-media">
              <th className="om-label">VEHÍCULO No.</th>
              <td colSpan={2}>{orden.placa_vehiculo}</td>
              <th className="om-label">NOMBRE DEL CONDUCTOR</th>
              <td colSpan={3}>{nombreConductor}</td>
            </tr>
            <tr className="om-media">
              <th className="om-label">REGISTRO No.</th>
              <td colSpan={2}>{orden.registro_vehiculo}</td>
              <th className="om-label">NOMBRE DEL SOLICITANTE</th>
              <td colSpan={3}>{formatoSolicitante(orden)}</td>
            </tr>
            <tr className="om-sub">
              <th colSpan={2}>HORA</th>
              <th colSpan={2}>KILOMETRAJE</th>
              <th rowSpan={2}>DESTINO</th>
              <th rowSpan={2} colSpan={2} className="om-label">OBSERVACIONES</th>
            </tr>
            <tr className="om-sub">
              <th>SALIDA</th>
              <th>LLEGADA</th>
              <th>SALIDA</th>
              <th>LLEGADA</th>
            </tr>
            <tr className="om-datos">
              <td>{formatoHora(orden.hora_salida)}</td>
              <td>{orden.hora_llegada ? formatoHora(orden.hora_llegada) : ""}</td>
              <td>{orden.kilometraje_salida ?? ""}</td>
              <td>{orden.kilometraje_llegada ?? ""}</td>
              <td>{orden.destino}</td>
              <td colSpan={2}>{orden.observaciones || ""}</td>
            </tr>
          </tbody>
        </table>

        <div className="om-firmas">
          <div className="om-firma">
            SOLICITADO POR EL
            <br />
            CONDUCTOR
            <br />
            {nombreConductor}
          </div>
          <div className="om-firma">
            ADMINISTRATIVO RESPONSABLE
            <br />
            {nombreAdministrativo}
          </div>
        </div>
      </div>

      {esCopia && <div className="om-marca">COPIA</div>}
    </div>
  );
}
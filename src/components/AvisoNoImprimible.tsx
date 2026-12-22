// Lo que sale en el papel si alguien usa Ctrl+P en una orden que no está
// aprobada: solo este aviso, nunca el formato de la orden.
export default function AvisoNoImprimible({ estado }: { estado: string }) {
  return (
    <p style={{ paddingTop: "40mm", textAlign: "center", fontSize: "14pt" }}>
      Esta orden está <strong>{estado}</strong>. Solo se pueden imprimir las
      órdenes aprobadas.
    </p>
  );
}

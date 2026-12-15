// =====================================================
// CARGA AL CAMBIAR DE SECCIÓN
// =====================================================
// Se muestra dentro del menú mientras llega la pantalla nueva.

export default function Cargando() {
  return (
    <div
      className="flex min-h-[60vh] items-center justify-center"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-3">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-teal-600 border-t-transparent" />
        <p className="text-sm font-medium text-slate-500">Cargando...</p>
      </div>
    </div>
  );
}

"use client";

import { useEffect } from "react";

// =====================================================
// ERROR GRAVE (falla el diseño principal de la app)
// =====================================================
// Reemplaza toda la página, incluido el menú, así que no puede usar los
// estilos ni las fuentes de la app: lleva sus propios estilos en línea.

export default function ErrorGlobal({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("Error grave en la aplicación:", error);
  }, [error]);

  return (
    <html lang="es">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f8fafc",
          fontFamily: "system-ui, sans-serif",
          color: "#1e293b",
        }}
      >
        <div
          style={{
            maxWidth: 420,
            padding: 32,
            textAlign: "center",
            background: "#fff",
            border: "1px solid #e2e8f0",
            borderRadius: 16,
          }}
        >
          <h1 style={{ fontSize: 18, margin: 0 }}>
            La aplicación tuvo un problema
          </h1>
          <p style={{ fontSize: 14, color: "#64748b" }}>
            Ocurrió un error inesperado. Intenta de nuevo; si continúa, avisa
            al administrador.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              marginTop: 8,
              padding: "10px 18px",
              border: 0,
              borderRadius: 10,
              background: "#0d9488",
              color: "#fff",
              fontSize: 14,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Reintentar
          </button>
        </div>
      </body>
    </html>
  );
}

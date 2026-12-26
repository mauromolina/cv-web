// "JCV Awards" de la estética v2: JCV grueso y Awards fino (sin punto, pedido de Mauro); debajo, "2026" en Antonio.
export function TituloAwards({ tamano, anio = true, centrado = false, className = "" }: { tamano: string; anio?: boolean; centrado?: boolean; className?: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: centrado ? "center" : "flex-start", gap: "0.18em", fontSize: tamano }} className={className}>
      <h1 className="titulo-awards" style={{ fontSize: "1em", margin: 0 }}>
        <b>JCV</b> <span className="fino">Awards</span>
      </h1>
      {anio && (
        <span className="anio" style={{ fontSize: "0.26em", lineHeight: 1, marginRight: centrado ? "-0.5em" : 0 }}>
          2026
        </span>
      )}
    </div>
  );
}

// "JCV Awards." de la estética v2: JCV grueso, Awards fino, punto turquesa; debajo, "2027" en Antonio.
export function TituloAwards({ tamano, anio = true, className = "" }: { tamano: string; anio?: boolean; className?: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.18em", fontSize: tamano }} className={className}>
      <h1 className="titulo-awards" style={{ fontSize: "1em", margin: 0 }}>
        <b>JCV</b> <span className="fino">Awards</span>
        <span className="pt">.</span>
      </h1>
      {anio && (
        <span className="anio" style={{ fontSize: "0.26em", lineHeight: 1 }}>
          2027
        </span>
      )}
    </div>
  );
}

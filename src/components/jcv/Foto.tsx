"use client";
// Foto del nominado, o sus iniciales si todavía no hay foto (o si el archivo no está).
import { useState } from "react";
import { iniciales } from "@/lib/jcv/categorias";

export function Foto({ src, nombre, size, radio, fontSize, className = "", style }: { src?: string; nombre: string; size?: number | string; radio?: number | string; fontSize?: number | string; className?: string; style?: React.CSSProperties }) {
  const [fallo, setFallo] = useState<string | null>(null); // qué foto no cargó
  const mostrar = src && fallo !== src;
  return (
    <div className={`foto ${className}`} style={{ width: size, height: size, borderRadius: radio, fontSize, ...style }}>
      {mostrar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={nombre}
          onError={() => setFallo(src)}
          // Si la imagen falló antes de que la página se active, onError no llega: se revisa al montarla.
          ref={(i) => {
            if (i && i.complete && i.naturalWidth === 0) setFallo(src);
          }}
        />
      ) : (
        <span aria-hidden="true">{iniciales(nombre)}</span>
      )}
    </div>
  );
}

// Foto del nominado, o sus iniciales si todavía no hay foto.
import { iniciales } from "@/lib/jcv/ternas";

export function Foto({ src, nombre, size, radio, fontSize, className = "" }: { src?: string; nombre: string; size?: number | string; radio?: number | string; fontSize?: number | string; className?: string }) {
  return (
    <div className={`foto ${className}`} style={{ width: size, height: size, borderRadius: radio, fontSize }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt={nombre} /> : <span aria-hidden="true">{iniciales(nombre)}</span>}
    </div>
  );
}

// JCV Awards · íconos de línea (mismo trazo que el resto de la web).
type P = { className?: string; style?: React.CSSProperties };
const Svg = ({ children, className = "ic", style }: P & { children: React.ReactNode }) => (
  <svg className={className} style={style} viewBox="0 0 24 24" aria-hidden="true">{children}</svg>
);
export const Flecha = (p: P) => <Svg {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Svg>;
export const Volver = (p: P) => <Svg {...p}><path d="M19 12H5M11 6l-6 6 6 6" /></Svg>;
export const Candado = (p: P) => <Svg {...p}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></Svg>;
export const Check = (p: P) => <Svg {...p}><path d="M5 12l5 5 9-10" /></Svg>;
export const Info = (p: P) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5M12 16.5v.01" /></Svg>;
export const WhatsApp = (p: P) => <Svg {...p}><path d="M20 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-4.2A8.5 8.5 0 1 1 20 11.5z" /></Svg>;
export const Alerta = (p: P) => <Svg {...p}><path d="M12 3l9 16H3z" /><path d="M12 10v4M12 17v.01" /></Svg>;
export const Pantalla = (p: P) => <Svg {...p}><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></Svg>;
export const Buscar = (p: P) => <Svg {...p}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></Svg>;
export const Copiar = (p: P) => <Svg {...p}><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></Svg>;
export const Ojo = (p: P) => <Svg {...p}><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></Svg>;

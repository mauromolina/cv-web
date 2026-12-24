// JCV Awards · fondo de la estética v2: dos halos (azul abajo a la izquierda, violeta arriba a la derecha)
// que se desplazan lento, 8 partículas de vidrio (mitad esferas, mitad cubos; solo 2 violetas)
// y 2 chispas cálidas que aparecen un instante. Va detrás de todo, por los costados, lejos del texto.
// Los estilos están en src/styles/jcv.css ("Fondo vivo"). Sin JavaScript: todo es CSS.

type P = { forma: "esfera" | "cubo"; violeta?: boolean; t: number; left: string; top: string; x: number; y: number; g?: number; d: number; r: number };

const PARTICULAS: P[] = [
  { forma: "esfera", t: 16, left: "2%", top: "10%", x: 46, y: 70, d: 11, r: -3 },
  { forma: "cubo", t: 18, left: "90%", top: "7%", x: -54, y: 60, g: 140, d: 13, r: -8 },
  { forma: "esfera", violeta: true, t: 26, left: "-1%", top: "80%", x: 50, y: -80, d: 12, r: -6 },
  { forma: "cubo", violeta: true, t: 22, left: "92%", top: "88%", x: -60, y: -70, g: -120, d: 14, r: -5 },
  { forma: "esfera", t: 11, left: "95%", top: "36%", x: -40, y: 90, d: 10, r: -7 },
  { forma: "cubo", t: 13, left: "0.5%", top: "46%", x: 44, y: 76, g: 180, d: 15, r: -11 },
  { forma: "esfera", t: 9, left: "60%", top: "1.5%", x: -70, y: 36, d: 9, r: -2 },
  { forma: "cubo", t: 14, left: "95%", top: "62%", x: -36, y: -84, g: 150, d: 12, r: -9 },
];

const CHISPAS = [
  { left: "12%", top: "30%", d: 11, r: -4 },
  { left: "80%", top: "70%", d: 13, r: -9 },
];

export function FondoVivo({ fijo = true }: { fijo?: boolean }) {
  return (
    <div className={`fondo-vivo${fijo ? " fijo" : ""}`} aria-hidden="true">
      <div className="halo halo--azul" />
      <div className="halo halo--violeta" />
      {PARTICULAS.map((p, i) => (
        <span
          key={i}
          className={`particula particula--${p.forma}${p.violeta ? " particula--violeta" : ""}`}
          style={
            {
              left: p.left,
              top: p.top,
              "--t": `${p.t}px`,
              "--x": `${p.x}px`,
              "--y": `${p.y}px`,
              "--g": `${p.g ?? 0}deg`,
              "--d": `${p.d}s`,
              "--r": `${p.r}s`,
            } as React.CSSProperties
          }
        />
      ))}
      {CHISPAS.map((c, i) => (
        <span key={i} className="chispa" style={{ left: c.left, top: c.top, "--d": `${c.d}s`, "--r": `${c.r}s` } as React.CSSProperties} />
      ))}
    </div>
  );
}

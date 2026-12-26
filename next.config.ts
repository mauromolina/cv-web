import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Solo en desarrollo: deja abrir `npm run dev` desde un celular en la misma red WiFi.
  // Si la IP de la compu cambia, actualizarla acá (System Settings > Wi-Fi > Detalles).
  allowedDevOrigins: ["192.168.1.102"],
  // Miniaturas de la última reunión, que llegan directo de YouTube.
  images: {
    remotePatterns: [new URL("https://i.ytimg.com/vi/**")],
  },
  // JCV Awards: las fotos de los nominados quedan guardadas 1 hora en cada celular, así no se
  // vuelven a pedir al pasar de categoría ni al volver a entrar. Cada publicación nueva renueva las de Vercel.
  async headers() {
    return [
      {
        source: "/jcv-awards/nominados/:ruta*",
        headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" }],
      },
    ];
  },
};

export default nextConfig;

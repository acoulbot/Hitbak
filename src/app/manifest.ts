import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ТАБАКОТОП — Интернет-магазин табачной продукции",
    short_name: "ТАБАКОТОП",
    description: "Интернет-магазин табачной продукции: табак для кальяна, одноразки, сигареты, махорка",
    start_url: "/",
    display: "standalone",
    background_color: "#F5F0EB",
    theme_color: "#8B5E3C",
    icons: [
      {
        src: "/favicon-32x32.png",
        sizes: "32x32",
        type: "image/png",
      },
      {
        src: "/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}

import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Trocado",
    short_name: "Trocado",
    description: "Assista, visite sites, ganhe em dólar e saque no Pix.",
    lang: "pt-BR",
    start_url: "/app",
    display: "standalone",
    background_color: "#f4bfc8",
    theme_color: "#f4bfc8",
    icons: [
      { src: "/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icone-512-mask.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

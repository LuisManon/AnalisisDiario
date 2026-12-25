import type { Metadata, Viewport } from "next";
import "./styles.css";
import "./analysis-workspace.css";
import "./loto-top-five.css";
import "./loto-analysis-maps.css";
import "./dashboard-refinement.css";
import "./product-details.css";
import "./pwa.css";
import "./night.css";

export const metadata: Metadata = {
  title: "Análisis Diario",
  description: "Análisis de Super Kino TV, El Quinielón 2.0 y Loto Más",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "black", title: "Análisis Diario" },
  icons: { apple: [{ url: "/apple-icon.png?v=2", sizes: "180x180", type: "image/png" }], icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }, { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }] },
  other: {
    google: "notranslate",
    "apple-mobile-web-app-capable": "yes"
  }
};

export const viewport: Viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover",
  themeColor: "#243650",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html className="notranslate" lang="es" translate="no" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{__html: `(() => {
          const hour = Number(new Intl.DateTimeFormat("en-GB", {timeZone:"America/Santo_Domingo",hour:"2-digit",hourCycle:"h23"}).format(new Date()));
          document.documentElement.dataset.theme = hour >= 19 || hour < 7 ? "night" : "day";
        })()`}} />
      </head>
      <body>{children}</body>
    </html>
  );
}

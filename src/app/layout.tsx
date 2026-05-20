import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";
import ClientShell from "@/components/ClientShell";

const inter = Inter({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin", "cyrillic"],
  weight: ["600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://tabakotop.ru"),
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || "",
    yandex: process.env.NEXT_PUBLIC_YANDEX_VERIFICATION || "",
  },
  title: "ТАБАКОТОП — Табачная продукция оптом и в розницу",
  description: "Интернет-магазин ТАБАКОТОП — табак для кальяна, одноразки, сигареты, махорка. Широкий ассортимент табачной продукции по лучшим ценам. Доставка по Москве и всей России.",
  keywords: "интернет-магазин, ТАБАКОТОП, табак, кальян, одноразки, сигареты, махорка, табачная продукция, доставка",
  openGraph: {
    title: "ТАБАКОТОП — Табачная продукция оптом и в розницу",
    description: "Табак для кальяна, одноразки, сигареты, махорка — широкий выбор табачной продукции по лучшим ценам. Доставка по России.",
    locale: "ru_RU",
    type: "website",
    siteName: "ТАБАКОТОП",
    url: "https://tabakotop.ru",
  },
  alternates: {
    canonical: "https://tabakotop.ru",
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon.ico" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" className={`h-full antialiased ${inter.variable} ${manrope.variable}`}>
      <head />
      <body className="min-h-full flex flex-col overflow-x-hidden">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Organization",
              name: "ТАБАКОТОП",
              url: "https://tabakotop.ru",
              logo: "https://tabakotop.ru/logo.png",
              contactPoint: {
                "@type": "ContactPoint",
                telephone: "+7-XXX-XXX-XX-XX",
                contactType: "customer service",
                areaServed: "RU",
                availableLanguage: "Russian",
              },
              sameAs: [],
            }),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Store",
              name: "ТАБАКОТОП",
              image: "https://tabakotop.ru/logo.png",
              url: "https://tabakotop.ru",
              telephone: "+7-XXX-XXX-XX-XX",
              email: "info@tabakotop.ru",
              address: {
                "@type": "PostalAddress",
                addressLocality: "Москва",
                addressCountry: "RU",
              },
              openingHoursSpecification: {
                "@type": "OpeningHoursSpecification",
                dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
                opens: "10:00",
                closes: "20:00",
              },
              priceRange: "$$",
            }),
          }}
        />
        {children}
        <ClientShell />
      </body>
    </html>
  );
}

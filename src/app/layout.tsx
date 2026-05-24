import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";
import ClientShell from "@/components/ClientShell";
import MessengerButton from "@/components/MessengerButton";
import AgeGate from "@/components/AgeGate";
import CookieConsent from "@/components/CookieConsent";
import { getSiteSettings } from "@/lib/siteSettings";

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

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getSiteSettings();

  const sameAs = [settings.vk, settings.telegram, settings.instagram].filter(Boolean);

  return (
    <html lang="ru" className={`h-full antialiased ${inter.variable} ${manrope.variable}`}>
      <head>
        {/* Google Analytics */}
        <script async src="https://www.googletagmanager.com/gtag/js?id=G-WTGK2W1KHD" />
        <script
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-WTGK2W1KHD');`,
          }}
        />
        {/* Яндекс.Метрика */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r){return;}}k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})(window,document,"script","https://mc.yandex.ru/metrika/tag.js","ym");ym(109326305,"init",{clickmap:true,trackLinks:true,accurateTrackBounce:true,webvisor:true});`,
          }}
        />
        <noscript>
          <div>
            <img src="https://mc.yandex.ru/watch/109326305" style={{position:'absolute',left:'-9999px'}} alt="" />
          </div>
        </noscript>
      </head>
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
                telephone: settings.phone,
                contactType: "customer service",
                areaServed: "RU",
                availableLanguage: "Russian",
              },
              sameAs,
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
              telephone: settings.phone,
              email: settings.email,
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
        <AgeGate />
        <noscript>
          <style>{`body > *:not([class*="age-gate"]) { filter: blur(20px); pointer-events: none; } body::before { content: "Для доступа к сайту необходимо включить JavaScript и подтвердить возраст (18+)"; position: fixed; top: 0; left: 0; right: 0; bottom: 0; z-index: 9999; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,0.8); color: white; font-size: 18px; text-align: center; padding: 20px; }`}</style>
        </noscript>
        {children}
        <ClientShell />
        <CookieConsent />
        <MessengerButton whatsapp={settings.whatsapp} telegram={settings.telegram} />
      </body>
    </html>
  );
}

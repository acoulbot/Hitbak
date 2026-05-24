"use client";

import Link from "next/link";
import { useState, useEffect } from "react";

interface FooterSettings {
  phone: string;
  email: string;
  workHours: string;
  telegram: string;
  whatsapp: string;
  vk: string;
  instagram: string;
}

export default function Footer() {
  const [settings, setSettings] = useState<FooterSettings>({
    phone: "", email: "", workHours: "ПН-СБ 10:00\u201320:00",
    telegram: "", whatsapp: "", vk: "", instagram: "",
  });

  useEffect(() => {
    fetch("/api/site-settings").then(r => r.json()).then(d => {
      if (!d.error) setSettings(prev => ({ ...prev, ...d }));
    }).catch(() => {});
  }, []);

  return (
    <footer className="bg-text-dark text-white mt-auto">
      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-8 sm:py-10">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8">
          {/* Company info */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <img src="/logo-small.png" alt="ТАБАКОТОП" className="h-10 w-auto brightness-0 invert" />
            </div>
            <p className="text-white/75 text-sm">
              Широкий ассортимент табачной продукции: табак для кальяна, одноразки, сигареты, махорка и аксессуары для курения.
            </p>
            {(settings.telegram || settings.vk || settings.whatsapp || settings.instagram) && (
              <div className="flex items-center gap-3 mt-4">
                {settings.telegram && (
                  <a href={settings.telegram} target="_blank" rel="noopener noreferrer" className="w-8 h-8 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center transition-colors" aria-label="Telegram">
                    <svg className="w-4 h-4" fill="white" viewBox="0 0 24 24"><path d="M11.944 0A12 12 0 000 12a12 12 0 0012 12 12 12 0 0012-12A12 12 0 0012 0a12 12 0 00-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 01.171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" /></svg>
                  </a>
                )}
                {settings.whatsapp && (
                  <a href={settings.whatsapp} target="_blank" rel="noopener noreferrer" className="w-8 h-8 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center transition-colors" aria-label="WhatsApp">
                    <svg className="w-4 h-4" fill="white" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" /></svg>
                  </a>
                )}
                {settings.vk && (
                  <a href={settings.vk} target="_blank" rel="noopener noreferrer" className="w-8 h-8 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center transition-colors" aria-label="ВКонтакте">
                    <svg className="w-4 h-4" fill="white" viewBox="0 0 24 24"><path d="M15.684 0H8.316C1.592 0 0 1.592 0 8.316v7.368C0 22.408 1.592 24 8.316 24h7.368C22.408 24 24 22.408 24 15.684V8.316C24 1.592 22.391 0 15.684 0zm3.692 17.123h-1.744c-.66 0-.864-.525-2.05-1.727-1.033-1-1.49-1.135-1.744-1.135-.356 0-.458.102-.458.593v1.575c0 .424-.135.678-1.253.678-1.846 0-3.896-1.118-5.335-3.202C4.624 10.857 4.03 8.57 4.03 8.096c0-.254.102-.491.593-.491h1.744c.44 0 .61.203.78.678.847 2.456 2.27 4.606 2.862 4.606.22 0 .322-.102.322-.66V9.721c-.068-1.186-.695-1.287-.695-1.71 0-.203.17-.407.44-.407h2.744c.373 0 .508.203.508.643v3.473c0 .372.17.508.271.508.22 0 .407-.136.813-.542 1.253-1.406 2.151-3.574 2.151-3.574.119-.254.322-.491.763-.491h1.744c.525 0 .644.27.525.643-.22 1.017-2.354 4.031-2.354 4.031-.186.305-.254.44 0 .78.186.254.796.78 1.203 1.253.745.847 1.32 1.558 1.473 2.05.17.49-.085.744-.576.744z" /></svg>
                  </a>
                )}
                {settings.instagram && (
                  <a href={settings.instagram} target="_blank" rel="noopener noreferrer" className="w-8 h-8 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center transition-colors" aria-label="Instagram">
                    <svg className="w-4 h-4" fill="white" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" /></svg>
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Catalog */}
          <div>
            <h3 className="font-bold mb-3 sm:mb-4 text-sm sm:text-base">Каталог</h3>
            <ul className="space-y-1.5 sm:space-y-2 text-xs sm:text-sm text-white/75">
              <li><Link href="/catalog" className="hover:text-white transition-colors">Все категории</Link></li>
              <li><Link href="/catalog/tabak-dlya-kalyana" className="hover:text-white transition-colors">Табак для кальяна</Link></li>
              <li><Link href="/catalog/odnorazki" className="hover:text-white transition-colors">Одноразки</Link></li>
              <li><Link href="/catalog/sigarety" className="hover:text-white transition-colors">Сигареты</Link></li>
              <li><Link href="/catalog/mahorka" className="hover:text-white transition-colors">Махорка</Link></li>
              <li><Link href="/catalog/aksessuary" className="hover:text-white transition-colors">Аксессуары</Link></li>
            </ul>
          </div>

          {/* Info */}
          <div>
            <h3 className="font-bold mb-3 sm:mb-4 text-sm sm:text-base">Информация</h3>
            <ul className="space-y-1.5 sm:space-y-2 text-xs sm:text-sm text-white/75">
              <li><Link href="/about" className="hover:text-white transition-colors">О компании</Link></li>
              <li><Link href="/wholesale" className="hover:text-white transition-colors">Оптовым клиентам</Link></li>
              <li><Link href="/news" className="hover:text-white transition-colors">Новости</Link></li>
              <li><Link href="/returns" className="hover:text-white transition-colors">Возврат и обмен</Link></li>
              <li><Link href="/privacy" className="hover:text-white transition-colors">Политика конфиденциальности</Link></li>
            </ul>
          </div>

          {/* Contacts */}
          <div className="col-span-2 md:col-span-1">
            <h3 className="font-bold mb-3 sm:mb-4 text-sm sm:text-base">Контакты</h3>
            <div className="space-y-1.5 sm:space-y-2 text-xs sm:text-sm text-white/75">
              {settings.phone && (
                <p><a href={`tel:${settings.phone.replace(/[^+\d]/g, "")}`} className="hover:text-white transition-colors">{settings.phone}</a></p>
              )}
              {settings.email && (
                <p><a href={`mailto:${settings.email}`} className="hover:text-white transition-colors break-all">{settings.email}</a></p>
              )}
              <p>{settings.workHours}</p>
            </div>
          </div>
        </div>

        {/* Tobacco warning */}
        <div className="border-t border-white/10 mt-8 pt-6">
          <div className="bg-danger/10 border border-danger/30 rounded-lg p-3 text-center mb-4">
            <p className="text-xs sm:text-sm text-danger font-medium">
              Курение вредит вашему здоровью. Минздрав РФ предупреждает. Продажа табачной продукции лицам младше 18 лет запрещена.
            </p>
          </div>
        </div>

        {/* Legal info */}
        <div className="text-xs text-white/55 space-y-2">
          <p>&copy; {new Date().getFullYear()} ТАБАКОТОП. Все права защищены.</p>
          <p className="text-white/45">
            Информация на сайте не является публичной офертой. Изображения товаров могут отличаться от фактического вида.
            Все цены указаны в рублях.
          </p>
        </div>
      </div>
    </footer>
  );
}

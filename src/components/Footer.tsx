import Link from "next/link";

export default function Footer() {
  return (
    <footer className="bg-text-dark text-white mt-auto">
      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-8 sm:py-10">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8">
          {/* Company info */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center text-white font-extrabold text-sm">TT</div>
              <span className="text-lg font-bold">ТАБАКОТОП</span>
            </div>
            <p className="text-white/75 text-sm">
              Широкий ассортимент табачной продукции: табак для кальяна, одноразки, сигареты, махорка и аксессуары для курения.
            </p>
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
              <p><a href="tel:+7XXXXXXXXXX" className="hover:text-white transition-colors">+7 (XXX) XXX-XX-XX</a></p>
              <p><a href="mailto:info@tabakotop.ru" className="hover:text-white transition-colors break-all">info@tabakotop.ru</a></p>
              <p>ПН-СБ с 10:00 до 20:00</p>
            </div>
          </div>
        </div>

        {/* Legal info */}
        <div className="border-t border-white/10 mt-8 pt-6 text-xs text-white/55 space-y-2">
          <p>&copy; {new Date().getFullYear()} ТАБАКОТОП. Все права защищены.</p>
          <p className="text-white/45">
            Информация на сайте не является публичной офертой. Изображения товаров могут отличаться от фактического вида.
            Все цены указаны в рублях. Продажа табачной продукции лицам младше 18 лет запрещена.
          </p>
        </div>
      </div>
    </footer>
  );
}

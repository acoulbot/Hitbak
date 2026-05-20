import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import bcrypt from "bcryptjs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, "..", "dev.db");
const adapter = new PrismaBetterSqlite3({ url: `file:${dbPath}` });
const prisma = new PrismaClient({ adapter });

function slug(name: string): string {
  const map: Record<string, string> = {
    а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "zh",
    з: "z", и: "i", й: "j", к: "k", л: "l", м: "m", н: "n", о: "o",
    п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "c",
    ч: "ch", ш: "sh", щ: "shch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
  };
  return name.toLowerCase().split("").map(c => map[c] || c).join("")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function main() {
  const existingAdmins = await prisma.admin.count();
  if (existingAdmins === 0) {
    const hashedPassword = await bcrypt.hash("acoulbot1000", 10);
    await prisma.admin.create({
      data: { username: "acoulbot", password: hashedPassword },
    });
    console.log("Default admin created (login: acoulbot). Change password after first login!");
  } else {
    console.log(`Skipping admin seed — ${existingAdmins} admin(s) already exist.`);
  }

  // Top-level categories
  const cats = [
    { name: "Табак для кальяна", icon: "\u{1F32C}\uFE0F", order: 1 },
    { name: "Одноразки", icon: "\u{1F4A8}", order: 2 },
    { name: "Сигареты", icon: "\u{1F6AC}", order: 3 },
    { name: "Махорка", icon: "\u{1F33F}", order: 4 },
    { name: "Аксессуары", icon: "\u{1F527}", order: 5 },
  ];

  const topCats: Record<string, string> = {};
  for (const c of cats) {
    const s = slug(c.name);
    const cat = await prisma.category.upsert({
      where: { slug: s },
      update: {},
      create: { name: c.name, slug: s, icon: c.icon, order: c.order },
    });
    topCats[c.name] = cat.id;
  }

  // Subcategories
  const subCats: Record<string, { name: string; parent: string }[]> = {
    "Табак для кальяна": [
      { name: "Крепкий табак", parent: "Табак для кальяна" },
      { name: "Средний табак", parent: "Табак для кальяна" },
      { name: "Лёгкий табак", parent: "Табак для кальяна" },
      { name: "Безникотиновые смеси", parent: "Табак для кальяна" },
    ],
    "Одноразки": [
      { name: "До 800 затяжек", parent: "Одноразки" },
      { name: "800-3000 затяжек", parent: "Одноразки" },
      { name: "3000+ затяжек", parent: "Одноразки" },
      { name: "POD-системы", parent: "Одноразки" },
    ],
    "Сигареты": [
      { name: "Классические", parent: "Сигареты" },
      { name: "Тонкие (Slim)", parent: "Сигареты" },
      { name: "Ментоловые", parent: "Сигареты" },
      { name: "Сигариллы", parent: "Сигареты" },
    ],
    "Махорка": [
      { name: "Трубочный табак", parent: "Махорка" },
      { name: "Самокруточный табак", parent: "Махорка" },
      { name: "Нюхательный табак", parent: "Махорка" },
      { name: "Жевательный табак", parent: "Махорка" },
    ],
    "Аксессуары": [
      { name: "Кальяны", parent: "Аксессуары" },
      { name: "Угли для кальяна", parent: "Аксессуары" },
      { name: "Зажигалки", parent: "Аксессуары" },
      { name: "Бумага и фильтры", parent: "Аксессуары" },
      { name: "Трубки", parent: "Аксессуары" },
    ],
  };

  const allCats: Record<string, string> = { ...topCats };
  for (const [parentName, subs] of Object.entries(subCats)) {
    let order = 1;
    for (const sub of subs) {
      const s = slug(sub.name);
      const cat = await prisma.category.upsert({
        where: { slug: s },
        update: {},
        create: { name: sub.name, slug: s, order: order++, parentId: topCats[parentName] },
      });
      allCats[sub.name] = cat.id;
    }
  }

  // Products
  const products = [
    // Табак для кальяна — Крепкий
    { name: "Darkside Base 100г Grape Core", price: 850, inStock: 50, brand: "Darkside", cat: "Крепкий табак", type: "крепкий" },
    { name: "Musthave 125г Space Flavour", price: 950, oldPrice: 1100, inStock: 30, brand: "Musthave", cat: "Крепкий табак", type: "крепкий" },
    { name: "BlackBurn 100г Sundaysicle", price: 780, inStock: 40, brand: "BlackBurn", cat: "Крепкий табак", type: "крепкий" },
    // Табак для кальяна — Средний
    { name: "Tangiers Noir 250г Cane Mint", price: 2200, inStock: 20, brand: "Tangiers", cat: "Средний табак", type: "средний" },
    { name: "Element Water 100г Pina Colada", price: 700, oldPrice: 850, inStock: 60, brand: "Element", cat: "Средний табак", type: "средний" },
    // Табак для кальяна — Лёгкий
    { name: "Fumari 100г White Gummy Bear", price: 650, inStock: 45, brand: "Fumari", cat: "Лёгкий табак", type: "лёгкий" },
    { name: "Adalya 50г Love 66", price: 350, oldPrice: 400, inStock: 100, brand: "Adalya", cat: "Лёгкий табак", type: "лёгкий" },
    // Безникотиновые
    { name: "Chabacco Mix 50г Medium", price: 450, inStock: 70, brand: "Chabacco", cat: "Безникотиновые смеси", type: "безникотиновый" },
    // Одноразки
    { name: "HQD Cuvie Plus 1200 Манго", price: 550, oldPrice: 650, inStock: 80, brand: "HQD", cat: "800-3000 затяжек", type: "одноразка" },
    { name: "Elf Bar BC5000 Strawberry Ice", price: 1200, inStock: 40, brand: "Elf Bar", cat: "3000+ затяжек", type: "одноразка" },
    { name: "ISOK Air 800 Виноград", price: 350, inStock: 120, brand: "ISOK", cat: "До 800 затяжек", type: "одноразка" },
    { name: "Brusko Minican 3 POD", price: 1800, oldPrice: 2200, inStock: 25, brand: "Brusko", cat: "POD-системы", type: "pod" },
    // Сигареты
    { name: "Parliament Night Blue", price: 280, inStock: 200, brand: "Parliament", cat: "Классические", type: "сигареты" },
    { name: "Winston XS Blue", price: 220, oldPrice: 250, inStock: 150, brand: "Winston", cat: "Тонкие (Slim)", type: "slim" },
    { name: "Camel Blue", price: 260, inStock: 180, brand: "Camel", cat: "Классические", type: "сигареты" },
    { name: "Captain Black Dark Crema", price: 450, inStock: 60, brand: "Captain Black", cat: "Сигариллы", type: "сигариллы" },
    // Махорка
    { name: "Mac Baren Original Choice 40г", price: 680, inStock: 35, brand: "Mac Baren", cat: "Трубочный табак", type: "трубочный" },
    { name: "Drum Original 30г", price: 520, oldPrice: 600, inStock: 50, brand: "Drum", cat: "Самокруточный табак", type: "самокруточный" },
    { name: "Odens Cold Dry Slim", price: 380, inStock: 90, brand: "Odens", cat: "Жевательный табак", type: "жевательный" },
    // Аксессуары
    { name: "Кальян Khalil Mamoon Classic", price: 8500, oldPrice: 10000, inStock: 10, brand: "Khalil Mamoon", cat: "Кальяны", type: "кальян" },
    { name: "Угли Cocobrico 72шт", price: 450, inStock: 100, brand: "Cocobrico", cat: "Угли для кальяна", type: "угли" },
    { name: "Зажигалка Zippo Classic", price: 3500, inStock: 30, brand: "Zippo", cat: "Зажигалки", type: "зажигалка" },
    { name: "Бумага OCB Slim Premium", price: 120, oldPrice: 150, inStock: 200, brand: "OCB", cat: "Бумага и фильтры", type: "бумага" },
    { name: "Трубка Peterson Aran 69", price: 12000, inStock: 5, brand: "Peterson", cat: "Трубки", type: "трубка" },
  ];

  for (const p of products) {
    const s = slug(p.name);
    const catId = allCats[p.cat];
    if (!catId) { console.log(`Category not found: ${p.cat}`); continue; }
    await prisma.product.upsert({
      where: { slug: s },
      update: {},
      create: {
        name: p.name, slug: s, price: p.price, oldPrice: p.oldPrice ?? null,
        inStock: p.inStock, brand: p.brand, categoryId: catId,
        productType: p.type, description: `${p.name} — ${p.brand}`,
      },
    });
  }

  // Slider images
  const existingSlides = await prisma.sliderImage.findMany();
  if (existingSlides.length === 0) {
    const slidesData = [
      { title: "Табак для кальяна", subtitle: "Более 200 вкусов от топовых брендов", imageUrl: "/slider/slide1.svg", link: "/catalog/tabak-dlya-kalyana", order: 1 },
      { title: "Одноразки и POD-системы", subtitle: "HQD, Elf Bar, Brusko и другие", imageUrl: "/slider/slide2.svg", link: "/catalog/odnorazki", order: 2 },
      { title: "Оптовые цены", subtitle: "Скидки от 10% при покупке от 5000 руб.", imageUrl: "/slider/slide3.svg", link: "/wholesale", order: 3 },
    ];
    for (const slide of slidesData) {
      await prisma.sliderImage.create({ data: slide });
    }
  }

  // Sample news
  const newsItems = [
    {
      title: "Открытие магазина ТАБАКОТОП",
      content: "<p>Рады сообщить об открытии интернет-магазина <strong>ТАБАКОТОП</strong>!</p><p>В нашем ассортименте — табак для кальяна, одноразки, сигареты, махорка и аксессуары. В честь открытия — скидки до <strong>15%</strong> на весь ассортимент.</p><p><a href='/catalog'>Перейти в каталог</a></p>",
      published: true,
    },
    {
      title: "Новые вкусы Darkside в наличии",
      content: "<p>Поступление новых вкусов <strong>Darkside Base</strong> и <strong>Darkside Core</strong>.</p><p>Успейте попробовать лимитированные миксы!</p><p><a href='/catalog/tabak-dlya-kalyana'>Смотреть табак для кальяна →</a></p>",
      published: true,
    },
  ];

  for (const item of newsItems) {
    const s = slug(item.title);
    await prisma.news.upsert({
      where: { slug: s },
      update: {},
      create: { title: item.title, slug: s, content: item.content, published: item.published, excerpt: item.content.replace(/<[^>]+>/g, "").slice(0, 150) },
    });
  }

  console.log("Seed completed!");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());

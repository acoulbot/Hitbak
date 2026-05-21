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
    { name: "Одноразки", icon: "💨", order: 1 },
    { name: "Жидкости и конструкторы", icon: "🧪", order: 2 },
    { name: "Стики для IQOS", icon: "🔥", order: 3 },
    { name: "Табак для трубок и самокруток", icon: "🍂", order: 4 },
    { name: "Для кальянов", icon: "🌬️", order: 5 },
    { name: "Сигареты", icon: "🚬", order: 6 },
    { name: "Сигариллы", icon: "✨", order: 7 },
    { name: "Жевательный табак", icon: "🌿", order: 8 },
    { name: "Вейп-устройства", icon: "⚡", order: 9 },
    { name: "Аксессуары", icon: "🔧", order: 10 },
    { name: "Энергетики", icon: "⚡", order: 11 },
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
  const subCats: Record<string, { name: string }[]> = {
    "Для кальянов": [
      { name: "Табак для кальяна" },
      { name: "Угли для кальянов" },
      { name: "Кальяны" },
    ],
    "Вейп-устройства": [
      { name: "Картриджи и испарители" },
      { name: "Вата" },
      { name: "Атомайзеры (бачки)" },
      { name: "Аккумуляторы" },
      { name: "Зарядные блоки" },
    ],
    "Аксессуары": [
      { name: "Зажигалки" },
      { name: "Презервативы" },
    ],
    "Энергетики": [
      { name: "Swonq" },
      { name: "HQD" },
      { name: "Cataclism" },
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
    // Одноразки
    { name: "HQD Cuvie Plus 1200 Манго", price: 550, oldPrice: 650, inStock: 80, brand: "HQD", cat: "Одноразки", type: "одноразка" },
    { name: "Elf Bar BC5000 Strawberry Ice", price: 1200, inStock: 40, brand: "Elf Bar", cat: "Одноразки", type: "одноразка" },
    { name: "ISOK Air 800 Виноград", price: 350, inStock: 120, brand: "ISOK", cat: "Одноразки", type: "одноразка" },
    // Жидкости и конструкторы
    { name: "Brusko Salt 30ml Дыня", price: 350, inStock: 60, brand: "Brusko", cat: "Жидкости и конструкторы", type: "жидкость" },
    { name: "Monster Drops 30ml Ягодный микс", price: 400, oldPrice: 450, inStock: 45, brand: "Monster Drops", cat: "Жидкости и конструкторы", type: "жидкость" },
    // Стики для IQOS
    { name: "HEETS Bronze Selection", price: 200, inStock: 150, brand: "HEETS", cat: "Стики для IQOS", type: "стики" },
    { name: "HEETS Turquoise Selection", price: 200, inStock: 130, brand: "HEETS", cat: "Стики для IQOS", type: "стики" },
    // Табак для трубок и самокруток
    { name: "Mac Baren Original Choice 40г", price: 680, inStock: 35, brand: "Mac Baren", cat: "Табак для трубок и самокруток", type: "трубочный" },
    { name: "Drum Original 30г", price: 520, oldPrice: 600, inStock: 50, brand: "Drum", cat: "Табак для трубок и самокруток", type: "самокруточный" },
    // Табак для кальяна
    { name: "Darkside Base 100г Grape Core", price: 850, inStock: 50, brand: "Darkside", cat: "Табак для кальяна", type: "кальянный" },
    { name: "Musthave 125г Space Flavour", price: 950, oldPrice: 1100, inStock: 30, brand: "Musthave", cat: "Табак для кальяна", type: "кальянный" },
    { name: "Adalya 50г Love 66", price: 350, oldPrice: 400, inStock: 100, brand: "Adalya", cat: "Табак для кальяна", type: "кальянный" },
    // Угли для кальянов
    { name: "Cocobrico 72шт", price: 450, inStock: 100, brand: "Cocobrico", cat: "Угли для кальянов", type: "угли" },
    { name: "Crown 96шт", price: 550, inStock: 80, brand: "Crown", cat: "Угли для кальянов", type: "угли" },
    // Кальяны
    { name: "Кальян Khalil Mamoon Classic", price: 8500, oldPrice: 10000, inStock: 10, brand: "Khalil Mamoon", cat: "Кальяны", type: "кальян" },
    // Сигареты
    { name: "Parliament Night Blue", price: 280, inStock: 200, brand: "Parliament", cat: "Сигареты", type: "сигареты" },
    { name: "Camel Blue", price: 260, inStock: 180, brand: "Camel", cat: "Сигареты", type: "сигареты" },
    { name: "Winston XS Blue", price: 220, oldPrice: 250, inStock: 150, brand: "Winston", cat: "Сигареты", type: "сигареты" },
    // Сигариллы
    { name: "Captain Black Dark Crema", price: 450, inStock: 60, brand: "Captain Black", cat: "Сигариллы", type: "сигариллы" },
    { name: "Handelsgold Chocolate", price: 320, inStock: 40, brand: "Handelsgold", cat: "Сигариллы", type: "сигариллы" },
    // Жевательный табак
    { name: "Odens Cold Dry Slim", price: 380, inStock: 90, brand: "Odens", cat: "Жевательный табак", type: "жевательный" },
    { name: "Siberia -80 Degrees", price: 450, inStock: 70, brand: "Siberia", cat: "Жевательный табак", type: "жевательный" },
    // Вейп-устройства
    { name: "Brusko Minican 3 POD", price: 1800, oldPrice: 2200, inStock: 25, brand: "Brusko", cat: "Вейп-устройства", type: "pod" },
    // Картриджи и испарители
    { name: "Brusko Minican картридж 1.0 Ом", price: 250, inStock: 100, brand: "Brusko", cat: "Картриджи и испарители", type: "картридж" },
    // Зажигалки
    { name: "Зажигалка Zippo Classic", price: 3500, inStock: 30, brand: "Zippo", cat: "Зажигалки", type: "зажигалка" },
    { name: "Зажигалка Cricket Original", price: 120, inStock: 200, brand: "Cricket", cat: "Зажигалки", type: "зажигалка" },
    // Энергетики
    { name: "Swonq Energy 500ml Original", price: 180, inStock: 100, brand: "Swonq", cat: "Swonq", type: "энергетик" },
    { name: "HQD Energy Mango 473ml", price: 200, inStock: 80, brand: "HQD", cat: "HQD", type: "энергетик" },
    { name: "Cataclism Berry Blast 500ml", price: 220, oldPrice: 260, inStock: 60, brand: "Cataclism", cat: "Cataclism", type: "энергетик" },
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
      { title: "Табак для кальяна", subtitle: "Более 200 вкусов от топовых брендов", imageUrl: "/slider/slide1.svg", link: "/catalog/dlya-kalyanov", order: 1 },
      { title: "Одноразки и вейпы", subtitle: "HQD, Elf Bar, Brusko и другие", imageUrl: "/slider/slide2.svg", link: "/catalog/odnorazki", order: 2 },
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
      content: "<p>Рады сообщить об открытии интернет-магазина <strong>ТАБАКОТОП</strong>!</p><p>В нашем ассортименте — табак для кальяна, одноразки, сигареты, вейпы, энергетики и аксессуары. В честь открытия — скидки до <strong>15%</strong> на весь ассортимент.</p><p><a href='/catalog'>Перейти в каталог</a></p>",
      published: true,
    },
    {
      title: "Новые вкусы Darkside в наличии",
      content: "<p>Поступление новых вкусов <strong>Darkside Base</strong> и <strong>Darkside Core</strong>.</p><p>Успейте попробовать лимитированные миксы!</p><p><a href='/catalog/dlya-kalyanov'>Смотреть табак для кальяна →</a></p>",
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

  // Default site settings
  const defaultSettings: Record<string, string> = {
    phone: "+7 (XXX) XXX-XX-XX",
    email: "info@tabakotop.ru",
    workHours: "ПН-СБ 10:00–20:00",
    workHoursWeekend: "ВС: Выходной",
    whatsapp: "",
    telegram: "",
    vk: "",
    instagram: "",
    address: "",
  };

  for (const [key, value] of Object.entries(defaultSettings)) {
    await prisma.siteSetting.upsert({
      where: { key },
      update: {},
      create: { key, value },
    });
  }

  console.log("Seed completed!");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());

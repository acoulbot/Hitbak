/**
 * Auto-categorization: keyword-based matching of product names to categories.
 * Used in admin panel and import flow to automatically assign products to correct categories.
 */

export interface CategoryKeywords {
  name: string;
  keywords: string[];
}

export const CATEGORY_KEYWORDS: CategoryKeywords[] = [
  {
    name: "Одноразки",
    keywords: ["одноразк", "одноразовая", "одноразовый", "disposable", "elf bar", "elfbar", "hqd cuvie", "isok", "waka", "lost mary", "geek bar"],
  },
  {
    name: "Жидкости и конструкторы",
    keywords: ["жидкость", "жидкости", "liquid", "конструктор", "salt", "солевая", "солевой", "самозамес", "ароматизатор", "никотин бустер", "основа для", "e-liquid"],
  },
  {
    name: "Стики для IQOS",
    keywords: ["стик", "iqos", "айкос", "heets", "terea", "fiit", "нагревание табак"],
  },
  {
    name: "Табак для трубок и самокруток",
    keywords: ["трубочный табак", "самокруточный", "самокрутк", "трубка табак", "трубочный", "mac baren", "drum", "pueblo", "курительн"],
  },
  {
    name: "Табак для кальяна",
    keywords: ["кальянный табак", "табак для кальян", "darkside", "musthave", "adalya", "tangiers", "element", "fumari", "duft", "chabacco", "daily hookah", "sebero", "крепкий табак", "hookah"],
  },
  {
    name: "Угли для кальянов",
    keywords: ["уголь", "угли", "cocobrico", "crown coal", "кокосовый уголь", "charcoal"],
  },
  {
    name: "Кальяны",
    keywords: ["кальян", "hookah", "khalil mamoon", "amy deluxe", "mattpear", "hoob", "шланг для кальян", "чаша для кальян", "колба"],
  },
  {
    name: "Сигареты",
    keywords: ["сигарет", "parliament", "winston", "camel", "marlboro", "bond", "rothmans", "ld ", "kent", "lucky strike", "cigarett"],
  },
  {
    name: "Сигариллы",
    keywords: ["сигарилл", "cigarillo", "captain black", "handelsgold", "cafe creme", "swisher", "al capone", "clubmaster"],
  },
  {
    name: "Жевательный табак",
    keywords: ["жевательн", "снюс", "snus", "odens", "siberia", "lyft", "velo", "zyn", "никотиновый пакетик", "никотиновые подушечк", "nicopod"],
  },
  {
    name: "Вейп-устройства",
    keywords: ["вейп", "vape", "мод ", "бокс мод", "pod систем", "под систем", "pod-систем", "стартовый набор", "электронная сигарет", "brusko minican", "smok", "voopoo", "drag"],
  },
  {
    name: "Картриджи и испарители",
    keywords: ["картридж", "испаритель", "coil", "сменный", "evaporator", "ом ", "ohm", "сопротивлени"],
  },
  {
    name: "Вата",
    keywords: ["вата", "хлопок", "cotton", "muji", "cotton bacon"],
  },
  {
    name: "Атомайзеры (бачки)",
    keywords: ["атомайзер", "бачок", "бак ", "rta", "rda", "rdta", "atomizer", "tank", "дрипка"],
  },
  {
    name: "Аккумуляторы",
    keywords: ["аккумулятор", "18650", "21700", "battery", "батарея", "батарейк"],
  },
  {
    name: "Зарядные блоки",
    keywords: ["зарядн", "charger", "зарядка", "зарядное устройств", "блок питан"],
  },
  {
    name: "Зажигалки",
    keywords: ["зажигалк", "lighter", "zippo", "cricket", "bic", "газовая зажигалк", "кремний", "бензин для зажигалк"],
  },
  {
    name: "Презервативы",
    keywords: ["презерватив", "condom", "durex", "contex", "luxe"],
  },
  {
    name: "Swonq",
    keywords: ["swonq"],
  },
  {
    name: "HQD",
    keywords: ["hqd energy", "hqd энергетик"],
  },
  {
    name: "Cataclism",
    keywords: ["cataclism", "катаклизм"],
  },
];

/**
 * Find the best matching category name for a product name.
 * Returns the category name or null if no match found.
 */
export function autoDetectCategory(productName: string): string | null {
  const lower = productName.toLowerCase();
  let bestMatch: { name: string; score: number } | null = null;

  for (const cat of CATEGORY_KEYWORDS) {
    for (const keyword of cat.keywords) {
      if (lower.includes(keyword.toLowerCase())) {
        const score = keyword.length;
        if (!bestMatch || score > bestMatch.score) {
          bestMatch = { name: cat.name, score };
        }
      }
    }
  }

  return bestMatch?.name ?? null;
}

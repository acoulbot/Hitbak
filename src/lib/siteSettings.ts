import { prisma } from "@/lib/prisma";

export interface SiteSettings {
  phone: string;
  email: string;
  address: string;
  workHours: string;
  workHoursWeekend: string;
  whatsapp: string;
  telegram: string;
  vk: string;
  instagram: string;
}

const DEFAULTS: SiteSettings = {
  phone: "+7 (XXX) XXX-XX-XX",
  email: "info@tabakotop.ru",
  address: "",
  workHours: "ПН-СБ 10:00–20:00",
  workHoursWeekend: "ВС: Выходной",
  whatsapp: "",
  telegram: "",
  vk: "",
  instagram: "",
};

export async function getSiteSettings(): Promise<SiteSettings> {
  const rows = await prisma.siteSetting.findMany();
  const map: Record<string, string> = {};
  for (const r of rows) map[r.key] = r.value;
  return {
    phone: map.phone || DEFAULTS.phone,
    email: map.email || DEFAULTS.email,
    address: map.address || DEFAULTS.address,
    workHours: map.workHours || DEFAULTS.workHours,
    workHoursWeekend: map.workHoursWeekend || DEFAULTS.workHoursWeekend,
    whatsapp: map.whatsapp || DEFAULTS.whatsapp,
    telegram: map.telegram || DEFAULTS.telegram,
    vk: map.vk || DEFAULTS.vk,
    instagram: map.instagram || DEFAULTS.instagram,
  };
}

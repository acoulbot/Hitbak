import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Возврат и обмен — ТАБАКОТОП",
  description: "Условия возврата и обмена товаров в интернет-магазине ТАБАКОТОП. Возврат в течение 14 дней без лишних вопросов.",
  alternates: { canonical: "https://tabakotop.ru/returns" },
};

export default function ReturnsLayout({ children }: { children: React.ReactNode }) {
  return children;
}

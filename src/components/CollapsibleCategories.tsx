"use client";

import { useState } from "react";
import Link from "next/link";

interface SubCategory {
  id: string;
  slug: string;
  name: string;
  _count: { products: number };
}

interface CategoryWithChildren {
  id: string;
  slug: string;
  name: string;
  icon: string | null;
  _count: { products: number };
  children: SubCategory[];
}

export default function CollapsibleCategories({ categories }: { categories: CategoryWithChildren[] }) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const toggle = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="bg-bg-white rounded-xl border border-border p-5">
      <h3 className="font-bold text-text-dark mb-3">Категории</h3>
      <ul className="space-y-1">
        {categories.map((cat) => {
          const totalProducts = cat._count.products + (cat.children?.reduce((sum, c) => sum + c._count.products, 0) || 0);
          const hasChildren = cat.children && cat.children.length > 0;
          const isOpen = expanded[cat.id] ?? false;

          return (
            <li key={cat.id}>
              <div className="flex items-center gap-1">
                {hasChildren && (
                  <button
                    onClick={() => toggle(cat.id)}
                    className="p-0.5 text-text-gray hover:text-primary transition-colors flex-shrink-0"
                    aria-label={isOpen ? "Свернуть" : "Развернуть"}
                  >
                    <svg
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? "rotate-90" : ""}`}
                      fill="none" stroke="currentColor" viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                )}
                {!hasChildren && <span className="w-4.5" />}
                <Link
                  href={`/catalog/${cat.slug}`}
                  className="text-sm font-medium text-text-dark hover:text-primary transition-colors flex justify-between py-1 flex-1 min-w-0"
                >
                  <span className="truncate">
                    {cat.icon && <span className="mr-1">{cat.icon}</span>}
                    {cat.name}
                  </span>
                  <span className="text-text-light text-xs ml-1 flex-shrink-0">({totalProducts})</span>
                </Link>
              </div>
              {hasChildren && (
                <div
                  className={`transition-all duration-300 ease-in-out overflow-hidden ${
                    isOpen ? "max-h-96 opacity-100" : "max-h-0 opacity-0"
                  }`}
                >
                  <ul className="ml-6 mt-1 mb-2 space-y-0.5 border-l-2 border-border pl-3">
                    {cat.children.map((sub) => (
                      <li key={sub.id}>
                        <Link
                          href={`/catalog/${cat.slug}/${sub.slug}`}
                          className="text-xs text-text-gray hover:text-primary transition-colors flex justify-between py-0.5"
                        >
                          <span className="truncate">{sub.name}</span>
                          <span className="text-text-light ml-1 flex-shrink-0">({sub._count.products})</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

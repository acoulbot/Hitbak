"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import { showToast } from "@/components/Toast";

interface ProductCardProps {
  id: string;
  name: string;
  slug: string;
  price: number;
  oldPrice?: number | null;
  image: string;
  inStock: number;
  categorySlug: string;
  rating?: number;
  reviewCount?: number;
  isNew?: boolean;
  isFeatured?: boolean;
}

export default function ProductCard({
  id,
  name,
  slug,
  price,
  oldPrice,
  image,
  inStock,
  rating,
  reviewCount,
  isNew,
  isFeatured,
}: ProductCardProps) {
  const [added, setAdded] = useState(false);
  const [blurred, setBlurred] = useState(true);
  const cartBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (localStorage.getItem("age_verified") === "true") setBlurred(false);
    const handler = () => setBlurred(false);
    window.addEventListener("age-verified", handler);
    return () => window.removeEventListener("age-verified", handler);
  }, []);

  const addToCart = () => {
    const cart = JSON.parse(localStorage.getItem("guest_cart") || "[]");
    const idx = cart.findIndex((i: { productId: string }) => i.productId === id);
    if (idx >= 0) {
      cart[idx].quantity += 1;
    } else {
      cart.push({ productId: id, name, price, quantity: 1, image });
    }
    localStorage.setItem("guest_cart", JSON.stringify(cart));

    if (cartBtnRef.current) {
      const cartIcon = document.getElementById("cart-icon");
      if (cartIcon) {
        const btnRect = cartBtnRef.current.getBoundingClientRect();
        const cartRect = cartIcon.getBoundingClientRect();
        const ghost = document.createElement("div");
        ghost.className = "animate-fly-to-cart";
        ghost.style.cssText = `left:${btnRect.left + btnRect.width / 2 - 20}px;top:${btnRect.top}px;width:40px;height:40px;border-radius:50%;background:var(--color-primary);display:flex;align-items:center;justify-content:center;`;
        ghost.style.setProperty("--fly-x", `${cartRect.left - btnRect.left}px`);
        ghost.style.setProperty("--fly-y", `${cartRect.top - btnRect.top}px`);
        ghost.innerHTML = `<svg width="20" height="20" fill="white" viewBox="0 0 24 24"><path d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 100 4 2 2 0 000-4z"/></svg>`;
        document.body.appendChild(ghost);
        setTimeout(() => ghost.remove(), 700);
      }
    }
    window.dispatchEvent(new Event("cart-updated"));
    setAdded(true);
    showToast(`${name.slice(0, 30)}${name.length > 30 ? "..." : ""} добавлен в корзину`);
    setTimeout(() => setAdded(false), 2000);
  };

  const stars = rating ?? 0;

  return (
    <div className="bg-bg-white rounded-xl border border-border hover:shadow-lg transition-all duration-300 p-3 sm:p-4 flex flex-col group">
      <div className="relative">
        <Link href={`/product/${slug}`} className="block">
          <div className="relative aspect-square mb-2 sm:mb-3 bg-bg-light rounded-lg flex items-center justify-center overflow-hidden">
            {image ? (
              <Image src={image} alt={name} fill className={`object-contain p-2 transition-all duration-400 group-hover:scale-110 ${blurred ? "blur-lg" : ""}`} />
            ) : (
              <div className="flex flex-col items-center justify-center text-text-light">
                <svg className="w-10 h-10 sm:w-12 sm:h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span className="text-xs mt-1">Нет фото</span>
              </div>
            )}
          </div>
        </Link>

        {/* Badges */}
        <div className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 flex flex-col gap-1">
          {oldPrice && (
            <span className="bg-danger text-white text-[10px] sm:text-xs font-bold px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-md">
              -{Math.round(((oldPrice - price) / oldPrice) * 100)}%
            </span>
          )}
          {isNew && (
            <span className="bg-accent text-white text-[10px] sm:text-xs font-bold px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-md">
              NEW
            </span>
          )}
          {isFeatured && !isNew && (
            <span className="bg-primary text-white text-[10px] sm:text-xs font-bold px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-md">
              HIT
            </span>
          )}
        </div>
      </div>

      <Link href={`/product/${slug}`} className="block">
        <h3 className="text-xs sm:text-sm font-medium text-text-dark leading-tight mb-1 sm:mb-1.5 line-clamp-2 min-h-[2rem] sm:min-h-[2.5rem] hover:text-primary transition-colors overflow-hidden">{name}</h3>
      </Link>

      {/* Star rating */}
      {stars > 0 && (
        <div className="flex items-center gap-1 mb-1">
          <div className="flex">
            {[1, 2, 3, 4, 5].map((s) => (
              <svg key={s} className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${s <= stars ? "text-accent fill-accent" : "text-gray-200 fill-gray-200"}`} viewBox="0 0 20 20">
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
              </svg>
            ))}
          </div>
          {reviewCount !== undefined && reviewCount > 0 && (
            <span className="text-[10px] text-text-light">({reviewCount})</span>
          )}
        </div>
      )}

      <div className="flex items-center gap-1 mb-1.5 sm:mb-2">
        {inStock > 0 ? (
          <>
            <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-success" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
            <span className="text-xs text-success">В наличии</span>
          </>
        ) : (
          <span className="text-xs text-danger">Нет в наличии</span>
        )}
      </div>

      <div className="mt-auto">
        <div className="flex items-baseline gap-1 sm:gap-2">
          <span className="text-base sm:text-lg font-bold text-text-dark">{price.toLocaleString("ru-RU")} &#8381;</span>
        </div>
        {oldPrice && (
          <span className="text-xs sm:text-sm text-text-light line-through">{oldPrice.toLocaleString("ru-RU")} &#8381;</span>
        )}
      </div>

      {/* Action buttons */}
      <div className="mt-2 sm:mt-3">
        <button ref={cartBtnRef} onClick={addToCart} disabled={inStock === 0}
          className={`w-full text-xs sm:text-sm font-medium py-2 sm:py-2.5 rounded-lg transition-all duration-200 ${
            added ? "bg-success text-white animate-bounce-in" : inStock === 0 ? "bg-gray-200 text-text-gray cursor-not-allowed" : "bg-primary hover:bg-primary-dark text-white active:scale-95"
          }`}>
          {added ? "Добавлено!" : inStock === 0 ? "Нет в наличии" : "В корзину"}
        </button>
      </div>
    </div>
  );
}

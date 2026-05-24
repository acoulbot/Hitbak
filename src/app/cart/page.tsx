"use client";

import Header from "@/components/Header";
import Footer from "@/components/Footer";
import TobaccoWarning from "@/components/TobaccoWarning";
import Link from "next/link";
import { useState, useEffect, startTransition } from "react";

interface CartItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  image?: string;
}

export default function CartPage() {
  const [items, setItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const cart = JSON.parse(localStorage.getItem("guest_cart") || "[]");
    startTransition(() => { setItems(cart); setLoading(false); });
  }, []);

  const saveCart = (newItems: CartItem[]) => {
    setItems(newItems);
    localStorage.setItem("guest_cart", JSON.stringify(newItems));
    window.dispatchEvent(new Event("cart-updated"));
  };

  const updateQty = (productId: string, quantity: number) => {
    if (quantity < 1) {
      saveCart(items.filter(i => i.productId !== productId));
    } else {
      saveCart(items.map(i => i.productId === productId ? { ...i, quantity } : i));
    }
  };

  const removeItem = (productId: string) => {
    saveCart(items.filter(i => i.productId !== productId));
  };

  const clearCart = () => {
    saveCart([]);
  };

  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <>
      <Header />
      <main className="flex-1 bg-bg-light">
        <div className="max-w-4xl mx-auto px-3 sm:px-4 py-6 sm:py-8">
          <h1 className="text-xl sm:text-2xl font-bold text-text-dark mb-4 sm:mb-6">Корзина</h1>

          {loading && <p className="text-text-gray text-center py-8">Загрузка...</p>}

          {!loading && items.length === 0 && (
            <div className="bg-bg-white rounded-xl border border-border p-8 text-center">
              <div className="w-16 h-16 mx-auto mb-4 bg-primary/10 rounded-full flex items-center justify-center">
                <svg className="w-8 h-8 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                </svg>
              </div>
              <p className="text-text-gray mb-4">Корзина пуста</p>
              <Link href="/catalog" className="inline-block bg-primary text-white px-6 py-2.5 rounded-lg hover:bg-primary-dark transition-colors font-medium">
                Перейти в каталог
              </Link>
            </div>
          )}

          {!loading && items.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
              <div className="md:col-span-2 space-y-3">
                {items.map((item) => (
                  <div key={item.productId} className="bg-bg-white rounded-xl border border-border p-3 sm:p-4">
                    <div className="flex items-center gap-3 sm:gap-4">
                      <div className="w-12 h-12 sm:w-16 sm:h-16 bg-bg-light rounded-lg flex items-center justify-center text-xl sm:text-2xl flex-shrink-0">
                        {"\u{1F6AC}"}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium text-text-dark text-sm sm:text-base truncate">{item.name}</h3>
                        <p className="text-xs sm:text-sm text-text-gray">{item.price.toLocaleString("ru-RU")} &#8381; за шт.</p>
                      </div>
                      <button onClick={() => removeItem(item.productId)} className="text-text-gray hover:text-danger transition-colors flex-shrink-0">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                    <div className="flex items-center justify-between mt-3 pl-[3.75rem] sm:pl-[5rem]">
                      <div className="flex items-center gap-2">
                        <button onClick={() => updateQty(item.productId, item.quantity - 1)}
                          className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-border flex items-center justify-center hover:bg-bg-light text-sm">&minus;</button>
                        <span className="w-6 sm:w-8 text-center font-medium text-sm">{item.quantity}</span>
                        <button onClick={() => updateQty(item.productId, item.quantity + 1)}
                          className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-border flex items-center justify-center hover:bg-bg-light text-sm">+</button>
                      </div>
                      <span className="font-bold text-text-dark text-sm sm:text-base">{(item.price * item.quantity).toLocaleString("ru-RU")} &#8381;</span>
                    </div>
                  </div>
                ))}
                <button onClick={clearCart} className="text-sm text-text-gray hover:text-danger transition-colors">
                  Очистить корзину
                </button>
              </div>

              {/* Summary */}
              <div>
                <div className="bg-bg-white rounded-xl border border-border p-4 sm:p-6 sticky top-4">
                  <h3 className="font-bold text-text-dark mb-3">Итого</h3>
                  <div className="space-y-2 text-sm mb-4">
                    <div className="flex justify-between text-text-gray">
                      <span>Товаров: {items.reduce((s, i) => s + i.quantity, 0)} шт.</span>
                    </div>
                  </div>
                  <div className="border-t border-border pt-3 mb-4">
                    <div className="flex justify-between text-lg font-bold text-text-dark">
                      <span>К оплате:</span>
                      <span>{total.toLocaleString("ru-RU")} &#8381;</span>
                    </div>
                  </div>
                  <Link href="/checkout"
                    className="block w-full text-center bg-primary text-white py-3 rounded-lg hover:bg-primary-dark transition-colors font-medium">
                    Оформить заказ
                  </Link>
                </div>
              </div>
            </div>
          )}
          <div className="mt-6">
            <TobaccoWarning />
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

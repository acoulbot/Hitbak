"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

const COOKIE_KEY = "cookie_consent";

export default function CookieConsent() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem(COOKIE_KEY)) {
      const timer = setTimeout(() => setShow(true), 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  const accept = () => {
    localStorage.setItem(COOKIE_KEY, "true");
    setShow(false);
  };

  if (!show) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-[100] p-3 sm:p-4">
      <div className="max-w-4xl mx-auto bg-text-dark text-white rounded-xl shadow-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
        <p className="text-sm flex-1">
          Мы используем файлы cookies для улучшения работы сайта и анализа трафика.
          Продолжая использовать сайт, вы соглашаетесь с{" "}
          <Link href="/privacy" className="text-primary underline hover:text-primary-light">
            Политикой конфиденциальности
          </Link>.
        </p>
        <button
          onClick={accept}
          className="bg-primary hover:bg-primary-dark text-white font-medium px-6 py-2 rounded-lg transition-colors text-sm whitespace-nowrap"
        >
          Принять
        </button>
      </div>
    </div>
  );
}

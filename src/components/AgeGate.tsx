"use client";

import { useState, useEffect } from "react";

const AGE_KEY = "age_verified";

export default function AgeGate() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (localStorage.getItem(AGE_KEY) !== "true") {
      setShow(true);
      document.body.style.overflow = "hidden";
    }
  }, []);

  const confirm = () => {
    localStorage.setItem(AGE_KEY, "true");
    document.body.style.overflow = "";
    setShow(false);
    window.dispatchEvent(new Event("age-verified"));
  };

  const deny = () => {
    window.location.href = "https://yandex.ru";
  };

  if (!show) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm"
      onKeyDown={(e) => { if (e.key === "Escape") e.preventDefault(); }}
    >
      <div className="bg-bg-white rounded-2xl shadow-2xl p-6 sm:p-8 max-w-sm mx-4 text-center">
        <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
          <span className="text-3xl font-extrabold text-primary">18+</span>
        </div>
        <h2 className="text-xl font-bold text-text-dark mb-2">Подтвердите возраст</h2>
        <p className="text-text-gray text-sm mb-6">
          Данный сайт содержит информацию о табачной продукции. Для доступа необходимо подтвердить, что вам исполнилось 18 лет.
        </p>
        <div className="flex gap-3">
          <button
            onClick={deny}
            className="flex-1 border-2 border-border text-text-gray font-medium py-3 rounded-xl hover:bg-bg-light transition-colors"
          >
            Мне нет 18
          </button>
          <button
            onClick={confirm}
            className="flex-1 bg-primary text-white font-bold py-3 rounded-xl hover:bg-primary-dark transition-colors"
          >
            Мне есть 18
          </button>
        </div>
        <p className="text-xs text-text-gray mt-4">
          Курение вредит вашему здоровью
        </p>
      </div>
    </div>
  );
}

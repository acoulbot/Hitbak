"use client";

import Header from "@/components/Header";
import Footer from "@/components/Footer";
import TobaccoWarning from "@/components/TobaccoWarning";
import Link from "next/link";
import { useState, useEffect, startTransition } from "react";

interface CartItem { productId: string; name: string; price: number; quantity: number; image?: string; }

function validateName(value: string): string | null {
  if (!value.trim()) return "Обязательное поле";
  if (/\d/.test(value)) return "Имя не может содержать цифры";
  if (value.trim().length < 2) return "Минимум 2 символа";
  if (!/^[а-яА-ЯёЁa-zA-Z\s\-]+$/.test(value.trim())) return "Только буквы, пробелы и дефис";
  return null;
}

function validatePhone(value: string): string | null {
  if (!value.trim()) return "Обязательное поле";
  const digits = value.replace(/\D/g, "");
  if (digits.length < 10) return "Минимум 10 цифр";
  if (digits.length > 12) return "Максимум 12 цифр";
  return null;
}

function validateEmail(value: string): string | null {
  if (!value.trim()) return "Обязательное поле";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) return "Введите корректный email";
  return null;
}

function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 0) return "";
  let formatted = "+7";
  if (digits.length > 1) formatted += " (" + digits.slice(1, 4);
  if (digits.length > 4) formatted += ") " + digits.slice(4, 7);
  if (digits.length > 7) formatted += "-" + digits.slice(7, 9);
  if (digits.length > 9) formatted += "-" + digits.slice(9, 11);
  return formatted;
}

export default function CheckoutPage() {
  const [items, setItems] = useState<CartItem[]>([]);
  const [form, setForm] = useState({ lastName: "", firstName: "", middleName: "", phone: "", email: "", comment: "" });
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [orderId, setOrderId] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [consent, setConsent] = useState(false);

  useEffect(() => {
    const cart = JSON.parse(localStorage.getItem("guest_cart") || "[]");
    startTransition(() => setItems(cart));

    // Auto-fill from user profile if logged in
    const token = localStorage.getItem("user_token");
    if (token) {
      fetch("/api/user/profile", { headers: { Authorization: `Bearer ${token}` } })
        .then(r => r.ok ? r.json() : null)
        .then(user => {
          if (user) {
            setForm(f => ({
              ...f,
              firstName: user.name || f.firstName,
              lastName: user.lastName || f.lastName,
              phone: user.phone || f.phone,
              email: user.email || f.email,
            }));
          }
        }).catch(() => {});
    }
  }, []);

  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const handleBlur = (field: string) => {
    setTouched(t => ({ ...t, [field]: true }));
    validateField(field);
  };

  const validateField = (field: string) => {
    let error: string | null = null;
    if (field === "lastName") error = validateName(form.lastName);
    if (field === "firstName") error = validateName(form.firstName);
    if (field === "middleName" && form.middleName.trim()) error = validateName(form.middleName);
    if (field === "phone") error = validatePhone(form.phone);
    if (field === "email") error = validateEmail(form.email);
    setErrors(e => ({ ...e, [field]: error }));
    return error;
  };

  const handlePhoneChange = (value: string) => {
    const digits = value.replace(/\D/g, "");
    let normalized = digits;
    if (digits.startsWith("8") && digits.length > 1) normalized = "7" + digits.slice(1);
    if (!normalized.startsWith("7") && normalized.length > 0) normalized = "7" + normalized;
    setForm(f => ({ ...f, phone: formatPhone(normalized) }));
  };

  const handleSubmit = async () => {
    setSubmitError("");
    const allTouched = { lastName: true, firstName: true, phone: true, email: true };
    setTouched(t => ({ ...t, ...allTouched }));

    const errs = {
      lastName: validateName(form.lastName),
      firstName: validateName(form.firstName),
      middleName: form.middleName.trim() ? validateName(form.middleName) : null,
      phone: validatePhone(form.phone),
      email: validateEmail(form.email),
    };
    setErrors(errs);

    if (Object.values(errs).some(e => e !== null)) {
      setSubmitError("Исправьте ошибки в форме");
      return;
    }

    if (items.length === 0) {
      setSubmitError("Корзина пуста");
      return;
    }

    setLoading(true);
    try {
      const userToken = localStorage.getItem("user_token");
      const fetchHeaders: Record<string, string> = { "Content-Type": "application/json" };
      if (userToken) fetchHeaders["Authorization"] = `Bearer ${userToken}`;
      const res = await fetch("/api/quick-order", {
        method: "POST",
        headers: fetchHeaders,
        body: JSON.stringify({
          name: `${form.lastName} ${form.firstName} ${form.middleName}`.trim(),
          phone: form.phone,
          email: form.email,
          comment: form.comment,
          items: items.map(i => ({ productId: i.productId, quantity: i.quantity, name: i.name, price: i.price })),
          total,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setSubmitError(data.error || "Ошибка оформления заказа"); setLoading(false); return; }
      localStorage.removeItem("guest_cart");
      window.dispatchEvent(new Event("cart-updated"));
      setOrderId(data.id || "ok");
    } catch {
      setSubmitError("Ошибка сети, попробуйте позже");
    }
    setLoading(false);
  };

  if (orderId) {
    return (
      <>
        <Header />
        <main className="flex-1 bg-bg-light">
          <div className="max-w-md mx-auto px-4 py-10 text-center">
            <div className="bg-bg-white rounded-xl border border-border p-8">
              <div className="w-16 h-16 bg-success/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h1 className="text-2xl font-bold text-text-dark mb-2">Заявка отправлена!</h1>
              <p className="text-text-gray mb-4">Мы свяжемся с вами для подтверждения заказа</p>
              <p className="text-sm text-text-gray mb-6">Проверьте почту {form.email}</p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Link href="/account" className="inline-block bg-primary text-white px-6 py-2.5 rounded-lg hover:bg-primary-dark font-medium">
                  Мои заказы
                </Link>
                <Link href="/catalog" className="inline-block border border-primary text-primary px-6 py-2.5 rounded-lg hover:bg-primary/5 font-medium">
                  Продолжить покупки
                </Link>
              </div>
            </div>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Header />
      <main className="flex-1 bg-bg-light">
        <div className="max-w-4xl mx-auto px-3 sm:px-4 py-6 sm:py-8">
          <h1 className="text-xl sm:text-2xl font-bold text-text-dark mb-4 sm:mb-6">Оформление заказа</h1>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            <div className="md:col-span-2">
              <div className="bg-bg-white rounded-xl border border-border p-4 sm:p-6">
                <h2 className="text-base sm:text-lg font-bold text-text-dark mb-3 sm:mb-4">Данные для заказа</h2>
                {submitError && <p className="text-danger text-sm mb-4 bg-danger/5 p-3 rounded-lg">{submitError}</p>}

                <div className="space-y-3">
                  {/* Last name */}
                  <div>
                    <label className="text-sm text-text-gray mb-1 block">Фамилия *</label>
                    <input type="text" value={form.lastName}
                      onChange={(e) => setForm({ ...form, lastName: e.target.value.replace(/[0-9]/g, "") })}
                      onBlur={() => handleBlur("lastName")}
                      className={`w-full border rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 transition-all ${touched.lastName && errors.lastName ? "border-danger focus:border-danger focus:ring-danger/20" : "border-border focus:border-primary focus:ring-primary/20"}`}
                      placeholder="Иванов" />
                    {touched.lastName && errors.lastName && <p className="text-danger text-xs mt-1">{errors.lastName}</p>}
                  </div>

                  {/* First name */}
                  <div>
                    <label className="text-sm text-text-gray mb-1 block">Имя *</label>
                    <input type="text" value={form.firstName}
                      onChange={(e) => setForm({ ...form, firstName: e.target.value.replace(/[0-9]/g, "") })}
                      onBlur={() => handleBlur("firstName")}
                      className={`w-full border rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 transition-all ${touched.firstName && errors.firstName ? "border-danger focus:border-danger focus:ring-danger/20" : "border-border focus:border-primary focus:ring-primary/20"}`}
                      placeholder="Иван" />
                    {touched.firstName && errors.firstName && <p className="text-danger text-xs mt-1">{errors.firstName}</p>}
                  </div>

                  {/* Middle name */}
                  <div>
                    <label className="text-sm text-text-gray mb-1 block">Отчество</label>
                    <input type="text" value={form.middleName}
                      onChange={(e) => setForm({ ...form, middleName: e.target.value.replace(/[0-9]/g, "") })}
                      onBlur={() => handleBlur("middleName")}
                      className={`w-full border rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 transition-all ${touched.middleName && errors.middleName ? "border-danger focus:border-danger focus:ring-danger/20" : "border-border focus:border-primary focus:ring-primary/20"}`}
                      placeholder="Иванович" />
                    {touched.middleName && errors.middleName && <p className="text-danger text-xs mt-1">{errors.middleName}</p>}
                  </div>

                  {/* Phone */}
                  <div>
                    <label className="text-sm text-text-gray mb-1 block">Телефон *</label>
                    <input type="tel" value={form.phone}
                      onChange={(e) => handlePhoneChange(e.target.value)}
                      onBlur={() => handleBlur("phone")}
                      className={`w-full border rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 transition-all ${touched.phone && errors.phone ? "border-danger focus:border-danger focus:ring-danger/20" : "border-border focus:border-primary focus:ring-primary/20"}`}
                      placeholder="+7 (999) 123-45-67" />
                    {touched.phone && errors.phone && <p className="text-danger text-xs mt-1">{errors.phone}</p>}
                  </div>

                  {/* Email */}
                  <div>
                    <label className="text-sm text-text-gray mb-1 block">Email *</label>
                    <input type="email" value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      onBlur={() => handleBlur("email")}
                      className={`w-full border rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 transition-all ${touched.email && errors.email ? "border-danger focus:border-danger focus:ring-danger/20" : "border-border focus:border-primary focus:ring-primary/20"}`}
                      placeholder="email@example.com" />
                    {touched.email && errors.email && <p className="text-danger text-xs mt-1">{errors.email}</p>}
                  </div>

                  {/* Comment */}
                  <div>
                    <label className="text-sm text-text-gray mb-1 block">Комментарий к заказу</label>
                    <textarea value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })}
                      className="w-full border border-border rounded-lg px-4 py-2.5 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" rows={2}
                      placeholder="Дополнительная информация..." />
                  </div>
                </div>

                <label className="flex items-start gap-2 mt-4 cursor-pointer">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)}
                    className="mt-1 w-4 h-4 accent-primary rounded" />
                  <span className="text-xs text-text-gray leading-tight">
                    Я даю согласие на обработку моих персональных данных в соответствии с{" "}
                    <Link href="/privacy" target="_blank" className="text-primary underline hover:text-primary-dark">
                      Политикой конфиденциальности
                    </Link>
                  </span>
                </label>

                <button onClick={handleSubmit} disabled={loading || items.length === 0 || !consent}
                  className="w-full mt-3 bg-primary text-white py-3 rounded-lg hover:bg-primary-dark transition-colors font-medium disabled:opacity-50">
                  {loading ? "Отправка..." : "Оформить заказ"}
                </button>

                <div className="mt-4">
                  <TobaccoWarning />
                </div>
              </div>
            </div>

            {/* Order summary */}
            <div>
              <div className="bg-bg-white rounded-xl border border-border p-4 sm:p-6 sticky top-4">
                <h3 className="font-bold text-text-dark mb-3">Ваш заказ</h3>
                {items.length === 0 ? (
                  <p className="text-text-gray text-sm">Корзина пуста</p>
                ) : (
                  <>
                    <div className="space-y-2 mb-4">
                      {items.map((item) => (
                        <div key={item.productId} className="flex justify-between text-sm">
                          <span className="text-text-gray truncate mr-2">{item.name} x{item.quantity}</span>
                          <span className="text-text-dark font-medium flex-shrink-0">{(item.price * item.quantity).toLocaleString("ru-RU")} &#8381;</span>
                        </div>
                      ))}
                    </div>
                    <div className="border-t border-border pt-3">
                      <div className="flex justify-between text-lg font-bold text-text-dark">
                        <span>Итого:</span>
                        <span>{total.toLocaleString("ru-RU")} &#8381;</span>
                      </div>
                    </div>
                  </>
                )}
                <Link href="/cart" className="block text-center text-sm text-primary hover:underline mt-3">
                  Вернуться в корзину
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

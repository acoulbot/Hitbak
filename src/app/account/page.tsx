"use client";

import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Link from "next/link";
import { useState, useEffect, useCallback } from "react";

interface OrderItem {
  id: string;
  quantity: number;
  price: number;
  product: { name: string; slug: string; image: string };
}

interface Order {
  id: string;
  status: string;
  total: number;
  name: string;
  phone: string;
  address: string;
  comment: string;
  trackNumber: string;
  trackUrl: string;
  items: OrderItem[];
  createdAt: string;
}

interface UserProfile {
  id: string;
  email: string;
  name: string;
  lastName: string;
  phone: string;
  city: string;
  address: string;
}

const statusLabels: Record<string, string> = {
  new: "Новый",
  confirmed: "Подтверждён",
  assembling: "Собирается",
  shipping: "Доставляется",
  delivered: "Выполнен",
  cancelled: "Отменён",
};

const statusColors: Record<string, string> = {
  new: "bg-blue-100 text-blue-700",
  confirmed: "bg-indigo-100 text-indigo-700",
  assembling: "bg-yellow-100 text-yellow-700",
  shipping: "bg-purple-100 text-purple-700",
  delivered: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
};

const statusSteps = ["new", "confirmed", "assembling", "shipping", "delivered"];

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${statusColors[status] || "bg-gray-100 text-gray-700"}`}>
      {statusLabels[status] || status}
    </span>
  );
}

function StatusTimeline({ status }: { status: string }) {
  if (status === "cancelled") {
    return <p className="text-sm text-red-600 font-medium mt-2">Заказ отменён</p>;
  }
  const currentIdx = statusSteps.indexOf(status);
  return (
    <div className="flex items-center gap-1 mt-3">
      {statusSteps.map((step, i) => (
        <div key={step} className="flex items-center">
          <div className={`w-3 h-3 rounded-full ${i <= currentIdx ? "bg-primary" : "bg-gray-200"}`} />
          {i < statusSteps.length - 1 && (
            <div className={`w-6 sm:w-10 h-0.5 ${i < currentIdx ? "bg-primary" : "bg-gray-200"}`} />
          )}
        </div>
      ))}
      <span className="text-xs text-text-gray ml-2">{statusLabels[status]}</span>
    </div>
  );
}

export default function AccountPage() {
  const [token, setToken] = useState("");
  const [tab, setTab] = useState<"orders" | "profile">("orders");

  // Login state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [countdown, setCountdown] = useState(0);
  const [loginMode, setLoginMode] = useState<"check" | "password" | "code">("check");
  const [hasPassword, setHasPassword] = useState(false);

  // Profile state
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileForm, setProfileForm] = useState({ name: "", lastName: "", phone: "", city: "", address: "" });
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [passwordMsg, setPasswordMsg] = useState("");
  const [profileHasPassword, setProfileHasPassword] = useState(false);
  const [profileMsg, setProfileMsg] = useState("");

  // Orders state
  const [orders, setOrders] = useState<Order[]>([]);
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("user_token");
    if (saved) setToken(saved);
  }, []);

  useEffect(() => {
    if (countdown > 0) {
      const t = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [countdown]);

  const hdrs = useCallback(() => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  }), [token]);

  const loadProfile = useCallback(async () => {
    const res = await fetch("/api/user/profile", { headers: hdrs() });
    if (res.ok) {
      const data = await res.json();
      setProfile(data);
      setProfileHasPassword(data.hasPassword || false);
      setProfileForm({
        name: data.name || "",
        lastName: data.lastName || "",
        phone: data.phone || "",
        city: data.city || "",
        address: data.address || "",
      });
    }
  }, [hdrs]);

  const loadOrders = useCallback(async () => {
    const res = await fetch("/api/user/orders", { headers: hdrs() });
    if (res.ok) {
      const data = await res.json();
      setOrders(data);
    }
  }, [hdrs]);

  useEffect(() => {
    if (token) {
      loadProfile();
      loadOrders();
    }
  }, [token, loadProfile, loadOrders]);

  const checkEmail = async () => {
    setLoginError("");
    if (!email.includes("@")) return;
    setLoginLoading(true);
    try {
      const res = await fetch(`/api/user/auth?email=${encodeURIComponent(email)}`);
      const data = await res.json();
      setHasPassword(data.hasPassword);
      setLoginMode(data.hasPassword ? "password" : "code");
      if (!data.hasPassword) {
        await doSendCode();
      }
    } catch {
      setLoginMode("code");
      await doSendCode();
    }
    setLoginLoading(false);
  };

  const doSendCode = async () => {
    try {
      const res = await fetch("/api/user/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send-code", email }),
      });
      const data = await res.json();
      if (res.ok) {
        setCodeSent(true);
        setCountdown(60);
        setLoginMode("code");
      } else {
        setLoginError(data.error);
      }
    } catch {
      setLoginError("Ошибка сети");
    }
  };

  const sendCode = async () => {
    setLoginError("");
    setLoginLoading(true);
    await doSendCode();
    setLoginLoading(false);
  };

  const loginWithPassword = async () => {
    setLoginError("");
    setLoginLoading(true);
    try {
      const res = await fetch("/api/user/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (res.ok) {
        setToken(data.token);
        localStorage.setItem("user_token", data.token);
        window.dispatchEvent(new Event("auth-changed"));
      } else {
        setLoginError(data.error);
      }
    } catch {
      setLoginError("Ошибка сети");
    }
    setLoginLoading(false);
  };

  const verifyAndLogin = async () => {
    setLoginError("");
    setLoginLoading(true);
    try {
      const verifyRes = await fetch("/api/user/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify-code", email, code }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok) {
        setLoginError(verifyData.error);
        setLoginLoading(false);
        return;
      }

      const authRes = await fetch("/api/user/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, verified: true }),
      });
      const authData = await authRes.json();
      if (authRes.ok) {
        setToken(authData.token);
        localStorage.setItem("user_token", authData.token);
        window.dispatchEvent(new Event("auth-changed"));
      } else {
        setLoginError(authData.error);
      }
    } catch {
      setLoginError("Ошибка сети");
    }
    setLoginLoading(false);
  };

  const logout = () => {
    setToken("");
    localStorage.removeItem("user_token");
    window.dispatchEvent(new Event("auth-changed"));
    setProfile(null);
    setOrders([]);
    setCodeSent(false);
    setCode("");
  };

  const savePassword = async () => {
    setPasswordMsg("");
    if (passwordForm.newPassword.length < 6) {
      setPasswordMsg("Пароль должен быть минимум 6 символов");
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordMsg("Пароли не совпадают");
      return;
    }
    const res = await fetch("/api/user/profile", {
      method: "PUT",
      headers: hdrs(),
      body: JSON.stringify({
        currentPassword: passwordForm.currentPassword || undefined,
        newPassword: passwordForm.newPassword,
      }),
    });
    if (res.ok) {
      setPasswordMsg("Пароль сохранён");
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setProfileHasPassword(true);
      setTimeout(() => setPasswordMsg(""), 3000);
    } else {
      const data = await res.json();
      setPasswordMsg(data.error || "Ошибка");
    }
  };

  const saveProfile = async () => {
    setProfileMsg("");
    const res = await fetch("/api/user/profile", {
      method: "PUT",
      headers: hdrs(),
      body: JSON.stringify(profileForm),
    });
    if (res.ok) {
      setProfileMsg("Данные сохранены");
      setTimeout(() => setProfileMsg(""), 3000);
      loadProfile();
    } else {
      const data = await res.json();
      setProfileMsg(data.error || "Ошибка");
    }
  };

  // Login form
  if (!token) {
    return (
      <>
        <Header />
        <main className="flex-1 bg-bg-light">
          <div className="max-w-md mx-auto px-4 py-10">
            <div className="bg-bg-white rounded-xl border border-border p-6">
              <h1 className="text-xl font-bold text-text-dark mb-2 text-center">Вход в личный кабинет</h1>
              <p className="text-sm text-text-gray mb-6 text-center">
                {loginMode === "check" ? "Введите ваш email" : loginMode === "password" ? "Введите пароль" : "Введите код из письма"}
              </p>

              {loginError && (
                <p className="text-sm text-danger mb-4 text-center">{loginError}</p>
              )}

              {/* Step 1: Enter email */}
              {loginMode === "check" && (
                <div className="space-y-4">
                  <input
                    type="email"
                    placeholder="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && checkEmail()}
                    className="w-full border border-border rounded-lg px-4 py-3 focus:outline-none focus:border-primary"
                  />
                  <button
                    onClick={checkEmail}
                    disabled={loginLoading || !email.includes("@")}
                    className="w-full bg-primary hover:bg-primary-dark text-white font-medium py-3 rounded-lg transition-colors disabled:opacity-50"
                  >
                    {loginLoading ? "Проверка..." : "Продолжить"}
                  </button>
                </div>
              )}

              {/* Step 2a: Password login */}
              {loginMode === "password" && (
                <div className="space-y-4">
                  <p className="text-sm text-text-gray text-center">{email}</p>
                  <input
                    type="password"
                    placeholder="Пароль"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && loginWithPassword()}
                    className="w-full border border-border rounded-lg px-4 py-3 focus:outline-none focus:border-primary"
                  />
                  <button
                    onClick={loginWithPassword}
                    disabled={loginLoading || !password}
                    className="w-full bg-primary hover:bg-primary-dark text-white font-medium py-3 rounded-lg transition-colors disabled:opacity-50"
                  >
                    {loginLoading ? "Вход..." : "Войти"}
                  </button>
                  <div className="flex justify-between items-center">
                    <button
                      onClick={() => { setLoginMode("check"); setPassword(""); setLoginError(""); }}
                      className="text-sm text-text-gray hover:text-primary transition-colors"
                    >
                      ← Другой email
                    </button>
                    <button
                      onClick={() => { setLoginError(""); sendCode(); }}
                      disabled={loginLoading}
                      className="text-sm text-primary hover:underline disabled:text-text-light"
                    >
                      Войти по коду
                    </button>
                  </div>
                </div>
              )}

              {/* Step 2b: Code login */}
              {loginMode === "code" && (
                <div className="space-y-4">
                  <p className="text-sm text-text-gray text-center">
                    Код отправлен на <strong>{email}</strong>
                  </p>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Введите 6-значный код"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    onKeyDown={(e) => e.key === "Enter" && code.length === 6 && verifyAndLogin()}
                    className="w-full border border-border rounded-lg px-4 py-3 text-center text-2xl tracking-[0.3em] focus:outline-none focus:border-primary"
                  />
                  <button
                    onClick={verifyAndLogin}
                    disabled={loginLoading || code.length !== 6}
                    className="w-full bg-primary hover:bg-primary-dark text-white font-medium py-3 rounded-lg transition-colors disabled:opacity-50"
                  >
                    {loginLoading ? "Проверка..." : "Войти"}
                  </button>
                  <div className="flex justify-between items-center">
                    <button
                      onClick={() => { setLoginMode(hasPassword ? "password" : "check"); setCode(""); setCodeSent(false); setLoginError(""); }}
                      className="text-sm text-text-gray hover:text-primary transition-colors"
                    >
                      {hasPassword ? "← Войти по паролю" : "← Другой email"}
                    </button>
                    <button
                      onClick={sendCode}
                      disabled={countdown > 0 || loginLoading}
                      className="text-sm text-primary hover:underline disabled:text-text-light disabled:no-underline"
                    >
                      {countdown > 0 ? `Повторить через ${countdown}с` : "Отправить ещё раз"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  // Logged in
  return (
    <>
      <Header />
      <main className="flex-1 bg-bg-light">
        <div className="max-w-4xl mx-auto px-4 py-6 sm:py-10">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-xl sm:text-2xl font-bold text-text-dark">Личный кабинет</h1>
            <button onClick={logout} className="text-sm text-text-gray hover:text-danger transition-colors">
              Выйти
            </button>
          </div>

          {/* Tabs */}
          <div className="flex gap-2 mb-6 border-b border-border">
            <button
              onClick={() => setTab("orders")}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                tab === "orders" ? "border-primary text-primary" : "border-transparent text-text-gray hover:text-text-dark"
              }`}
            >
              Мои заказы ({orders.length})
            </button>
            <button
              onClick={() => setTab("profile")}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                tab === "profile" ? "border-primary text-primary" : "border-transparent text-text-gray hover:text-text-dark"
              }`}
            >
              Профиль
            </button>
          </div>

          {/* Orders */}
          {tab === "orders" && (
            <div className="space-y-4">
              {orders.length === 0 ? (
                <div className="bg-bg-white rounded-xl border border-border p-8 text-center">
                  <p className="text-text-gray mb-4">У вас пока нет заказов</p>
                  <Link href="/catalog" className="text-primary hover:underline">Перейти в каталог →</Link>
                </div>
              ) : (
                orders.map((order) => (
                  <div key={order.id} className="bg-bg-white rounded-xl border border-border overflow-hidden">
                    <button
                      onClick={() => setExpandedOrder(expandedOrder === order.id ? null : order.id)}
                      className="w-full px-5 py-4 flex items-center justify-between hover:bg-bg-light/50 transition-colors"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-left">
                        <span className="text-sm font-medium text-text-dark">
                          #{order.id.slice(0, 8)}
                        </span>
                        <span className="text-xs text-text-gray">
                          {new Date(order.createdAt).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" })}
                        </span>
                        <StatusBadge status={order.status} />
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-text-dark">{order.total.toLocaleString("ru-RU")} ₽</span>
                        <svg
                          className={`w-5 h-5 text-text-gray transition-transform ${expandedOrder === order.id ? "rotate-180" : ""}`}
                          fill="none" stroke="currentColor" viewBox="0 0 24 24"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                    </button>

                    {expandedOrder === order.id && (
                      <div className="px-5 pb-5 border-t border-border pt-4">
                        <StatusTimeline status={order.status} />

                        {order.trackNumber && (
                          <div className="mt-3 p-3 bg-bg-light rounded-lg">
                            <span className="text-sm text-text-gray">Трек-номер: </span>
                            {order.trackUrl ? (
                              <a href={order.trackUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline font-medium">
                                {order.trackNumber}
                              </a>
                            ) : (
                              <span className="text-sm font-medium text-text-dark">{order.trackNumber}</span>
                            )}
                          </div>
                        )}

                        <div className="mt-4 space-y-2">
                          {order.items.map((item) => (
                            <div key={item.id} className="flex items-center justify-between text-sm">
                              <div className="flex items-center gap-3">
                                {item.product.image && (
                                  <img src={item.product.image} alt="" className="w-10 h-10 object-contain rounded" />
                                )}
                                <Link href={`/product/${item.product.slug}`} className="text-text-dark hover:text-primary transition-colors">
                                  {item.product.name}
                                </Link>
                              </div>
                              <span className="text-text-gray whitespace-nowrap">
                                {item.quantity} × {item.price.toLocaleString("ru-RU")} ₽
                              </span>
                            </div>
                          ))}
                        </div>

                        {(order.address || order.comment) && (
                          <div className="mt-4 pt-3 border-t border-border text-sm text-text-gray space-y-1">
                            {order.address && <p>Адрес: {order.address}</p>}
                            {order.comment && <p>Комментарий: {order.comment}</p>}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* Profile */}
          {tab === "profile" && profile && (
            <div className="bg-bg-white rounded-xl border border-border p-5 max-w-lg">
              <h2 className="font-bold text-text-dark mb-4">Личные данные</h2>
              <p className="text-sm text-text-gray mb-4">Email: <strong>{profile.email}</strong></p>
              {profileMsg && (
                <p className={`text-sm mb-4 ${profileMsg.includes("Ошибка") ? "text-danger" : "text-success"}`}>{profileMsg}</p>
              )}
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-sm text-text-gray mb-1 block">Имя</label>
                    <input type="text" value={profileForm.name}
                      onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                      className="w-full border border-border rounded-lg px-4 py-2.5 focus:outline-none focus:border-primary" />
                  </div>
                  <div>
                    <label className="text-sm text-text-gray mb-1 block">Фамилия</label>
                    <input type="text" value={profileForm.lastName}
                      onChange={(e) => setProfileForm({ ...profileForm, lastName: e.target.value })}
                      className="w-full border border-border rounded-lg px-4 py-2.5 focus:outline-none focus:border-primary" />
                  </div>
                </div>
                <div>
                  <label className="text-sm text-text-gray mb-1 block">Телефон</label>
                  <input type="tel" value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                    className="w-full border border-border rounded-lg px-4 py-2.5 focus:outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="text-sm text-text-gray mb-1 block">Город</label>
                  <input type="text" value={profileForm.city}
                    onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                    className="w-full border border-border rounded-lg px-4 py-2.5 focus:outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="text-sm text-text-gray mb-1 block">Адрес доставки</label>
                  <input type="text" value={profileForm.address}
                    onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                    className="w-full border border-border rounded-lg px-4 py-2.5 focus:outline-none focus:border-primary" />
                </div>
                <button onClick={saveProfile} className="bg-primary hover:bg-primary-dark text-white px-6 py-2.5 rounded-lg transition-colors font-medium">
                  Сохранить
                </button>
              </div>

              {/* Password section */}
              <div className="mt-6 pt-6 border-t border-border">
                <h3 className="font-bold text-text-dark mb-3">{profileHasPassword ? "Изменить пароль" : "Установить пароль"}</h3>
                <p className="text-sm text-text-gray mb-4">
                  {profileHasPassword
                    ? "Вы можете изменить пароль для быстрого входа"
                    : "Установите пароль, чтобы входить без кода подтверждения"}
                </p>
                {passwordMsg && (
                  <p className={`text-sm mb-3 ${passwordMsg.includes("сохранён") ? "text-success" : "text-danger"}`}>{passwordMsg}</p>
                )}
                <div className="space-y-3">
                  {profileHasPassword && (
                    <div>
                      <label className="text-sm text-text-gray mb-1 block">Текущий пароль</label>
                      <input type="password" value={passwordForm.currentPassword}
                        onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                        className="w-full border border-border rounded-lg px-4 py-2.5 focus:outline-none focus:border-primary" />
                    </div>
                  )}
                  <div>
                    <label className="text-sm text-text-gray mb-1 block">Новый пароль</label>
                    <input type="password" value={passwordForm.newPassword}
                      onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                      placeholder="Минимум 6 символов"
                      className="w-full border border-border rounded-lg px-4 py-2.5 focus:outline-none focus:border-primary" />
                  </div>
                  <div>
                    <label className="text-sm text-text-gray mb-1 block">Подтвердите пароль</label>
                    <input type="password" value={passwordForm.confirmPassword}
                      onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                      className="w-full border border-border rounded-lg px-4 py-2.5 focus:outline-none focus:border-primary" />
                  </div>
                  <button onClick={savePassword}
                    disabled={!passwordForm.newPassword || !passwordForm.confirmPassword}
                    className="bg-primary hover:bg-primary-dark text-white px-6 py-2.5 rounded-lg transition-colors font-medium disabled:opacity-50">
                    {profileHasPassword ? "Изменить пароль" : "Установить пароль"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}

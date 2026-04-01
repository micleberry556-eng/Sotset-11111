"use client";
import { useState } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { useAuth } from "@/hooks/useAuth";
import { api, ApiError } from "@/lib/api";

export default function SettingsPage() {
  const { user, token, loading: authLoading, fetchUser } = useAuth();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [bio, setBio] = useState("");
  const [locale, setLocale] = useState("ru");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [initialized, setInitialized] = useState(false);

  // Populate form once user data is available
  if (user && !initialized) {
    setFirstName(user.first_name);
    setLastName(user.last_name);
    setBio(user.bio ?? "");
    setLocale(user.locale);
    setInitialized(true);
  }

  const handleSave = async () => {
    if (!token) return;
    setSaving(true);
    setMessage("");
    try {
      await api.patch("/users/me", { first_name: firstName, last_name: lastName, bio, locale }, token);
      await fetchUser(token);
      setMessage("Сохранено");
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : "Ошибка сохранения");
    } finally {
      setSaving(false);
    }
  };

  if (authLoading) {
    return (
      <AppLayout>
        <p className="text-center text-[var(--color-text-secondary)] py-12">Загрузка...</p>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <h1 className="text-2xl font-bold mb-6">Настройки</h1>
      <div className="card mb-4">
        <h2 className="text-lg font-semibold mb-4">Профиль</h2>
        {message && (
          <div className="bg-blue-50 text-blue-700 px-4 py-2 rounded-xl text-sm mb-4">
            {message}
          </div>
        )}
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1.5">Имя</label>
            <input
              type="text"
              className="input-field"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">Фамилия</label>
            <input
              type="text"
              className="input-field"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">О себе</label>
            <textarea
              className="input-field"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </div>
          <button className="btn-primary text-sm" onClick={handleSave} disabled={saving}>
            {saving ? "Сохранение..." : "Сохранить"}
          </button>
        </div>
      </div>
      <div className="card mb-4">
        <h2 className="text-lg font-semibold mb-4">Безопасность</h2>
        <div className="space-y-3">
          <button className="btn-secondary w-full text-sm text-left px-4">Изменить пароль</button>
          <button className="btn-secondary w-full text-sm text-left px-4">Настроить 2FA</button>
        </div>
      </div>
      <div className="card">
        <h2 className="text-lg font-semibold mb-4">Язык</h2>
        <select
          className="input-field text-sm"
          value={locale}
          onChange={(e) => setLocale(e.target.value)}
        >
          <option value="ru">Русский</option>
          <option value="en">English</option>
        </select>
      </div>
    </AppLayout>
  );
}

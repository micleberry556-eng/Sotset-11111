"use client";
import { useEffect, useState } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import type { PlatformStats } from "@/types";

const STAT_META: { key: keyof PlatformStats; label: string; color: string }[] = [
  { key: "total_users", label: "Всего пользователей", color: "text-blue-500" },
  { key: "active_users_today", label: "Активных сегодня", color: "text-green-500" },
  { key: "active_users_month", label: "Активных за месяц", color: "text-purple-500" },
  { key: "total_posts", label: "Всего публикаций", color: "text-orange-500" },
  { key: "total_groups", label: "Всего групп", color: "text-pink-500" },
  { key: "pending_moderation", label: "На модерации", color: "text-red-500" },
];

export default function AdminPage() {
  const { token, user, loading: authLoading } = useAuth();
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading || !token) return;
    api
      .get<PlatformStats>("/admin/stats", token)
      .then(setStats)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [authLoading, token]);

  if (authLoading || loading) {
    return (
      <AppLayout>
        <p className="text-center text-[var(--color-text-secondary)] py-12">Загрузка...</p>
      </AppLayout>
    );
  }

  if (!user?.is_admin) {
    return (
      <AppLayout>
        <p className="text-center text-red-500 py-12">Доступ запрещён</p>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <h1 className="text-2xl font-bold mb-6">Админ-панель</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {STAT_META.map((s) => (
          <div key={s.key} className="card">
            <p className="text-sm text-[var(--color-text-secondary)]">{s.label}</p>
            <p className={`text-3xl font-bold mt-1 ${s.color}`}>
              {stats ? stats[s.key].toLocaleString("ru-RU") : "—"}
            </p>
          </div>
        ))}
      </div>
    </AppLayout>
  );
}

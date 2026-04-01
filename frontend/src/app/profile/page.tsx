"use client";
import AppLayout from "@/components/layout/AppLayout";
import { useAuth } from "@/hooks/useAuth";

export default function ProfilePage() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <AppLayout>
        <p className="text-center text-[var(--color-text-secondary)] py-12">Загрузка...</p>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="relative rounded-2xl overflow-hidden mb-4">
        <div className="h-48 bg-gradient-to-r from-blue-500 to-purple-600" />
        <div className="absolute -bottom-12 left-6">
          <div className="w-24 h-24 rounded-full bg-[var(--color-primary)] bg-opacity-20 flex items-center justify-center text-[var(--color-primary)] font-bold text-3xl border-4 border-[var(--color-bg)]">
            {user?.first_name?.[0] || user?.username?.[0] || "U"}
          </div>
        </div>
      </div>
      <div className="card mt-8">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold">
              {user ? `${user.first_name} ${user.last_name}`.trim() || user.username : "Пользователь"}
            </h1>
            <p className="text-[var(--color-text-secondary)]">@{user?.username ?? "username"}</p>
            <p className="mt-2 text-sm">{user?.bio || "Добро пожаловать в СотСеть!"}</p>
          </div>
          <button className="btn-secondary text-sm">Редактировать</button>
        </div>
      </div>
    </AppLayout>
  );
}

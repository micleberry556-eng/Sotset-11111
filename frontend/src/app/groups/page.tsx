"use client";
import { useEffect, useState } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import type { Group } from "@/types";

export default function GroupsPage() {
  const { token, loading: authLoading } = useAuth();
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading || !token) return;
    api
      .get<Group[]>("/groups/", token)
      .then(setGroups)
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

  return (
    <AppLayout>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Группы</h1>
        <button className="btn-primary text-sm">Создать группу</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {groups.length === 0 && (
          <p className="text-[var(--color-text-secondary)] col-span-2 text-center py-8">
            Нет доступных групп
          </p>
        )}
        {groups.map((g) => (
          <div key={g.id} className="card">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-12 h-12 rounded-xl bg-[var(--color-primary)] bg-opacity-10 flex items-center justify-center text-2xl">
                {g.name[0]}
              </div>
              <div>
                <p className="font-semibold">{g.name}</p>
                <p className="text-xs text-[var(--color-text-secondary)]">
                  {g.member_count.toLocaleString("ru-RU")} участников
                </p>
              </div>
            </div>
            <p className="text-sm text-[var(--color-text-secondary)] mb-3">
              {g.description ?? ""}
            </p>
            <button className="btn-primary w-full text-sm">Открыть</button>
          </div>
        ))}
      </div>
    </AppLayout>
  );
}

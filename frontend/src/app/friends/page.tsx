"use client";
import { useEffect, useState } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import type { UserPublic } from "@/types";

export default function FriendsPage() {
  const { token, loading: authLoading } = useAuth();
  const [friends, setFriends] = useState<UserPublic[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading || !token) return;
    api
      .get<UserPublic[]>("/users/me/friends", token)
      .then(setFriends)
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
      <h1 className="text-2xl font-bold mb-6">Друзья</h1>
      <div className="space-y-2">
        {friends.length === 0 && (
          <p className="text-center text-[var(--color-text-secondary)] py-8">
            У вас пока нет друзей
          </p>
        )}
        {friends.map((f) => (
          <div key={f.id} className="card flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-[var(--color-primary)] bg-opacity-20 flex items-center justify-center text-[var(--color-primary)] font-bold">
              {f.first_name?.[0] || f.username[0]}
            </div>
            <div className="flex-1">
              <p className="font-semibold">
                {f.first_name} {f.last_name}
              </p>
              <p className="text-sm text-[var(--color-text-secondary)]">@{f.username}</p>
            </div>
            <button className="btn-secondary text-sm px-3 py-1.5">Написать</button>
          </div>
        ))}
      </div>
    </AppLayout>
  );
}

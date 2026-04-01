"use client";
import { useEffect, useState } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import type { Chat } from "@/types";

export default function MessagesPage() {
  const { token, loading: authLoading } = useAuth();
  const [chats, setChats] = useState<Chat[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading || !token) return;
    api
      .get<Chat[]>("/messages/chats", token)
      .then(setChats)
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
      <h1 className="text-2xl font-bold mb-6">Сообщения</h1>
      <div className="space-y-2">
        {chats.length === 0 && (
          <p className="text-center text-[var(--color-text-secondary)] py-8">Нет чатов</p>
        )}
        {chats.map((chat) => (
          <div
            key={chat.id}
            className="card flex items-center gap-3 cursor-pointer hover:shadow-md transition-shadow"
          >
            <div className="w-12 h-12 rounded-full bg-[var(--color-primary)] bg-opacity-20 flex items-center justify-center text-[var(--color-primary)] font-bold">
              {(chat.name ?? "Ч")[0]}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm">{chat.name ?? "Личный чат"}</p>
              <p className="text-sm text-[var(--color-text-secondary)] truncate">
                {chat.last_message?.content ?? "Нет сообщений"}
              </p>
            </div>
          </div>
        ))}
      </div>
    </AppLayout>
  );
}

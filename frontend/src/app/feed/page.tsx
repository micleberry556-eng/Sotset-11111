"use client";
import { useCallback, useEffect, useState } from "react";
import AppLayout from "@/components/layout/AppLayout";
import { useAuth } from "@/hooks/useAuth";
import { api, ApiError } from "@/lib/api";
import type { PaginatedPosts, Post } from "@/types";
import { formatDistanceToNow } from "date-fns";
import { ru } from "date-fns/locale";

export default function FeedPage() {
  const { token, loading: authLoading } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [newPost, setNewPost] = useState("");
  const [publishing, setPublishing] = useState(false);

  const fetchFeed = useCallback(async () => {
    if (!token) return;
    try {
      const data = await api.get<PaginatedPosts>("/posts/feed", token);
      setPosts(data.items);
    } catch (e) {
      if (e instanceof ApiError) console.error("Feed error:", e.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!authLoading) fetchFeed();
  }, [authLoading, fetchFeed]);

  const handlePublish = async () => {
    if (!token || !newPost.trim()) return;
    setPublishing(true);
    try {
      const post = await api.post<Post>("/posts/", { content: newPost }, token);
      setPosts((prev) => [post, ...prev]);
      setNewPost("");
    } catch (e) {
      if (e instanceof ApiError) console.error("Publish error:", e.message);
    } finally {
      setPublishing(false);
    }
  };

  const handleLike = async (postId: string) => {
    if (!token) return;
    try {
      await api.post("/posts/" + postId + "/like", undefined, token);
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, like_count: p.like_count + 1 } : p))
      );
    } catch {
      /* already liked or error */
    }
  };

  const timeAgo = (date: string) =>
    formatDistanceToNow(new Date(date), { addSuffix: true, locale: ru });

  if (authLoading || loading) {
    return (
      <AppLayout>
        <p className="text-center text-[var(--color-text-secondary)] py-12">Загрузка...</p>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      {/* New post form */}
      <div className="card mb-6">
        <div className="flex gap-3">
          <div className="w-10 h-10 rounded-full bg-[var(--color-primary)] bg-opacity-20 flex items-center justify-center text-[var(--color-primary)] font-bold text-sm shrink-0">
            U
          </div>
          <div className="flex-1">
            <textarea
              placeholder="Что нового?"
              className="w-full resize-none border-0 bg-transparent focus:outline-none min-h-[60px]"
              rows={2}
              value={newPost}
              onChange={(e) => setNewPost(e.target.value)}
            />
            <div className="flex items-center justify-between pt-3 border-t border-[var(--color-border)]">
              <div className="flex gap-2">
                <button className="p-2 rounded-lg hover:bg-[var(--color-surface)]">📷</button>
                <button className="p-2 rounded-lg hover:bg-[var(--color-surface)]">🎥</button>
              </div>
              <button
                className="btn-primary text-sm px-4 py-2"
                onClick={handlePublish}
                disabled={publishing || !newPost.trim()}
              >
                {publishing ? "Публикация..." : "Опубликовать"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Posts */}
      <div className="space-y-4">
        {posts.length === 0 && (
          <p className="text-center text-[var(--color-text-secondary)] py-8">
            Лента пуста. Добавьте друзей или напишите первый пост!
          </p>
        )}
        {posts.map((post) => (
          <article key={post.id} className="card">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-[var(--color-primary)] bg-opacity-20 flex items-center justify-center text-[var(--color-primary)] font-bold text-sm">
                {post.author.first_name?.[0] || post.author.username[0]}
              </div>
              <div>
                <p className="font-semibold text-sm">
                  {post.author.first_name} {post.author.last_name}
                </p>
                <p className="text-xs text-[var(--color-text-secondary)]">
                  {timeAgo(post.created_at)}
                </p>
              </div>
            </div>
            <p className="mb-4 leading-relaxed">{post.content}</p>
            <div className="flex items-center gap-6 pt-3 border-t border-[var(--color-border)]">
              <button
                onClick={() => handleLike(post.id)}
                className="flex items-center gap-1.5 text-sm font-medium text-[var(--color-text-secondary)]"
              >
                ❤️ {post.like_count}
              </button>
              <button className="flex items-center gap-1.5 text-sm font-medium text-[var(--color-text-secondary)]">
                💬 {post.comment_count}
              </button>
              <button className="flex items-center gap-1.5 text-sm font-medium text-[var(--color-text-secondary)]">
                🔄 {post.repost_count}
              </button>
            </div>
          </article>
        ))}
      </div>
    </AppLayout>
  );
}

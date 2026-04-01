"use client";
import Link from "next/link";
import { useI18n } from "@/hooks/useI18n";

export default function Header() {
  const { t } = useI18n();
  return (
    <header className="sticky top-0 z-50 bg-[var(--color-bg)] bg-opacity-80 backdrop-blur-lg border-b border-[var(--color-border)]">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link href="/feed" className="lg:hidden flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[var(--color-primary)] flex items-center justify-center text-white font-bold text-sm">
            С
          </div>
          <span className="font-bold text-lg">{t("common.appName")}</span>
        </Link>
        <div className="hidden sm:flex flex-1 max-w-md mx-4">
          <input
            type="text"
            placeholder={`${t("common.search")}...`}
            className="input-field text-sm py-2"
          />
        </div>
        <div className="flex items-center gap-3">
          <button className="relative p-2 rounded-xl hover:bg-[var(--color-surface)] transition-colors">
            <span className="text-xl">🔔</span>
            <span className="badge absolute -top-1 -right-1">3</span>
          </button>
          <div className="w-9 h-9 rounded-full bg-[var(--color-primary)] bg-opacity-20 flex items-center justify-center text-[var(--color-primary)] font-bold text-sm">
            U
          </div>
        </div>
      </div>
    </header>
  );
}

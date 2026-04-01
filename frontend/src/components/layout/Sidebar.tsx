"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { useI18n } from "@/hooks/useI18n";

const navItems = [
  { href: "/feed", i18nKey: "nav.feed", icon: "📰" },
  { href: "/messages", i18nKey: "nav.messages", icon: "💬" },
  { href: "/friends", i18nKey: "nav.friends", icon: "👥" },
  { href: "/groups", i18nKey: "nav.groups", icon: "🏘️" },
  { href: "/profile", i18nKey: "nav.profile", icon: "👤" },
  { href: "/settings", i18nKey: "nav.settings", icon: "⚙️" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { t } = useI18n();
  return (
    <aside className="hidden lg:flex flex-col w-64 h-screen sticky top-0 border-r border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <Link href="/feed" className="flex items-center gap-3 px-4 py-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-[var(--color-primary)] flex items-center justify-center text-white font-bold text-lg">
          С
        </div>
        <span className="text-xl font-bold">{t("common.appName")}</span>
      </Link>
      <nav className="flex-1 space-y-1">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={clsx("nav-link", pathname.startsWith(item.href) && "nav-link-active")}
          >
            <span className="text-xl">{item.icon}</span>
            <span>{t(item.i18nKey)}</span>
          </Link>
        ))}
      </nav>
      <button className="btn-primary w-full mt-4">{t("feed.newPost")}</button>
    </aside>
  );
}

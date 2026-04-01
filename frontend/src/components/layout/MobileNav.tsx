"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { useI18n } from "@/hooks/useI18n";

const items = [
  { href: "/feed", i18nKey: "nav.feed", icon: "📰" },
  { href: "/messages", i18nKey: "nav.messages", icon: "💬" },
  { href: "/friends", i18nKey: "nav.friends", icon: "👥" },
  { href: "/groups", i18nKey: "nav.groups", icon: "🏘️" },
  { href: "/profile", i18nKey: "nav.profile", icon: "👤" },
];

export default function MobileNav() {
  const pathname = usePathname();
  const { t } = useI18n();
  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-[var(--color-bg)] border-t border-[var(--color-border)]">
      <div className="flex items-center justify-around h-16">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={clsx(
              "flex flex-col items-center gap-0.5 px-3 py-2 rounded-xl transition-colors",
              pathname.startsWith(item.href)
                ? "text-[var(--color-primary)]"
                : "text-[var(--color-text-secondary)]",
            )}
          >
            <span className="text-xl">{item.icon}</span>
            <span className="text-[10px] font-medium">{t(item.i18nKey)}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

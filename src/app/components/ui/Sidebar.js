"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { X } from "lucide-react";
import { navGroups } from "./admin-navigation";
import { useAuth } from "@/context/AuthProvider";
import { hasNavigationPermission } from "./admin-navigation";

export default function Sidebar({ open, onClose, collapsed = false }) {
  const pathname = usePathname();
  const { user } = useAuth();

  function handleNavigation() {
    onClose?.();
  }

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
        />
      )}

      <aside
        className={`
          fixed inset-y-0 left-0 z-50
          flex w-72 flex-col
          border-r border-border
          bg-card text-foreground
          shadow-xl shadow-slate-900/10
          transition-transform duration-300 ease-in-out
          lg:static lg:z-auto lg:translate-x-0
          ${collapsed ? "lg:w-[4.5rem]" : "lg:w-64"}
          ${open ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        <div className={`flex h-16 shrink-0 items-center justify-between gap-2 border-b border-border px-5 ${collapsed ? "lg:justify-center lg:px-2" : ""}`}>
          <Link
            href="/admin/dashboard"
            onClick={handleNavigation}
            aria-label="Shakti Tools admin dashboard"
            className={`flex min-w-0 items-center justify-center gap-2 ${collapsed ? "lg:flex-none" : ""}`}
          >
            <span className={`hidden h-9 w-9 items-center justify-center rounded-xl bg-primary text-xs font-bold text-primary-foreground ${collapsed ? "lg:flex" : ""}`}>
                ST
            </span>
            <Image
              src="/shaktit&h.webp"
              alt="Shakti Tools and Hardware"
              width={180}
              height={60}
              priority
              className={`h-8 w-auto shrink-0 object-contain ${collapsed ? "lg:hidden" : ""}`}
            />
            <span className={`w-[104px] text-left text-[11px] font-bold leading-tight text-black ${collapsed ? "lg:hidden" : ""}`}>
              Shakti tools and
              <br />
              hardware store®
            </span>
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="
              rounded-lg
              p-2
              text-muted-foreground
              transition-colors
              hover:bg-accent
              hover:text-foreground
              lg:hidden
            "
          >
            <X size={19} />
          </button>
        </div>

        <nav aria-label="Admin navigation" className={`flex-1 overflow-y-auto py-5 ${collapsed ? "px-2 lg:px-2" : "px-3"}`}>
          {navGroups.map((group, groupIndex) => (
            <div
              key={group.label}
              className={groupIndex > 0 ? (collapsed ? "mt-5 lg:mt-4" : "mt-7") : ""}
            >
              <p className={`mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-black ${collapsed ? "lg:sr-only" : ""}`}>
                {group.label}
              </p>

              <div className={`space-y-1 ${collapsed ? "lg:space-y-2" : ""}`}>
                {group.items.filter((item) => hasNavigationPermission(user, item.permission)).map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={handleNavigation}
                      aria-current={isActive ? "page" : undefined}
                      aria-label={collapsed ? item.label : undefined}
                      title={collapsed ? item.label : undefined}
                      className={`
                        group relative flex items-center gap-3
                        rounded-[var(--radius-control)] px-3 py-2.5
                        text-base font-medium
                        transition-colors duration-150
                        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring
                        ${collapsed ? "lg:justify-center lg:px-0" : ""}
                        ${
                          isActive
                            ? "bg-primary/10 text-black"
                            : "text-black hover:bg-accent hover:text-black"
                        }
                      `}
                    >
                      {isActive && (
                        <span className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-primary" />
                      )}

                      <Icon
                        size={18}
                        strokeWidth={isActive ? 2.2 : 1.8}
                        className="shrink-0 text-black transition-colors"
                      />

                      <span className={`truncate ${collapsed ? "lg:hidden" : ""}`}>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-border p-3">
          <div className={`flex items-center gap-3 rounded-lg bg-muted px-3 py-3 ${collapsed ? "lg:justify-center lg:px-0" : ""}`}>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
              A
            </div>

            <div className={`min-w-0 ${collapsed ? "lg:hidden" : ""}`}>
              <p className="truncate text-sm font-semibold text-black">
                {user?.name || "Admin"}
              </p>

              <p className="truncate text-xs text-black">
                {user?.role === "SUPER_ADMIN" ? "Super Admin" : "Sub Admin"}
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
"use client";

import { useAuth } from "@/context/AuthProvider";
import PaymentLiveFeed from "@/app/components/ui/PaymentLiveFeed";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import {
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  X,
  User,
  Settings,
} from "lucide-react";

import { hasNavigationPermission, navGroups } from "./admin-navigation";

export default function Topbar({
  onMenuClick,
  onSidebarToggle,
  sidebarCollapsed = false,
}) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const initial =
    user?.name?.charAt(0)?.toUpperCase() || "A";
  const accessibleItems = navGroups
    .flatMap((group) => group.items)
    .filter((item) => hasNavigationPermission(user, item.permission));
  const currentPage = accessibleItems
    .find((item) => item.href === pathname);
  const pageTitle =
    currentPage?.label ||
    (pathname === "/admin/ecommerce/OrderDetailModal"
      ? "Order Details"
      : "Admin");

  const searchResults = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return [];

    return accessibleItems
      .filter((item) => item.label.toLowerCase().includes(query))
      .slice(0, 6);
  }, [accessibleItems, search]);

  function navigateToPage(href) {
    router.push(href);
    setSearch("");
    setMobileSearchOpen(false);
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-[var(--space-2)] border-b border-border bg-card px-[var(--space-3)] sm:px-5 lg:px-6">
      <div className="flex min-w-0 items-center gap-[var(--space-2)] sm:gap-[var(--space-3)]">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open sidebar"
          className="
            rounded-[var(--radius-control)] p-2
            text-muted-foreground
            hover:bg-accent hover:text-foreground
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring
            lg:hidden
          "
        >
          <Menu size={22} />
        </button>

        <button
          type="button"
          onClick={onSidebarToggle}
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-pressed={sidebarCollapsed}
          className="hidden rounded-[var(--radius-control)] p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:inline-flex"
        >
          {sidebarCollapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
        </button>

        <div className="min-w-0">
          <p className="truncate text-[11px] font-medium text-muted-foreground sm:text-xs">
            Shakti Tools &amp; Hardware
          </p>
          <p className="truncate text-body font-semibold leading-tight text-foreground">
            {pageTitle}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1 sm:gap-[var(--space-2)]">
        <div className="relative hidden sm:block">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && searchResults[0]) {
                navigateToPage(searchResults[0].href);
              }
              if (event.key === "Escape") setSearch("");
            }}
            placeholder="Search pages..."
            aria-label="Search admin pages"
            className="h-9 w-48 rounded-lg border border-input bg-background pl-9 pr-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 md:w-60"
          />
          {search && (
            <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-64 overflow-hidden rounded-xl border border-border bg-popover p-1.5 shadow-popover md:w-72">
              {searchResults.length ? (
                searchResults.map((item) => (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => navigateToPage(item.href)}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <item.icon size={16} className="shrink-0 text-muted-foreground" />
                    {item.label}
                  </button>
                ))
              ) : (
                <p className="px-3 py-2 text-sm text-muted-foreground">No matching pages.</p>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileSearchOpen((open) => !open)}
          aria-label={mobileSearchOpen ? "Close page search" : "Open page search"}
          className="rounded-[var(--radius-control)] p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:hidden"
        >
          {mobileSearchOpen ? <X size={19} /> : <Search size={19} />}
        </button>

        <PaymentLiveFeed />
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Open profile menu"
            className="flex items-center gap-2 rounded-[var(--radius-control)] p-1 outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring sm:px-2"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-medium text-primary-foreground sm:h-10 sm:w-10">
              {initial}
            </div>

            <div className="hidden max-w-[180px] text-left sm:block">
              <p className="truncate text-sm font-medium">
                {user?.name || "Admin"}
              </p>

              <p className="truncate text-xs text-muted-foreground">
                {user?.email || ""}
              </p>
            </div>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuGroup>
              <DropdownMenuLabel>My Account</DropdownMenuLabel>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            <DropdownMenuItem>
              <User className="mr-2 h-4 w-4" />
              Profile
            </DropdownMenuItem>

            <DropdownMenuItem>
              <Settings className="mr-2 h-4 w-4" />
              Settings
            </DropdownMenuItem>

            <DropdownMenuSeparator />

            <DropdownMenuItem onClick={logout}>
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {mobileSearchOpen && (
        <div className="absolute inset-x-0 top-full border-b border-border bg-card p-3 shadow-popover sm:hidden">
          <div className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              autoFocus
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && searchResults[0]) {
                  navigateToPage(searchResults[0].href);
                }
                if (event.key === "Escape") setMobileSearchOpen(false);
              }}
              placeholder="Search admin pages..."
              aria-label="Search admin pages"
              className="h-10 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
            />
          </div>
          {search.trim() && (
            <div className="mt-2 max-h-56 overflow-y-auto">
              {searchResults.length ? (
                searchResults.map((item) => (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => navigateToPage(item.href)}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <item.icon size={16} className="shrink-0 text-muted-foreground" />
                    {item.label}
                  </button>
                ))
              ) : (
                <p className="px-3 py-2 text-sm text-muted-foreground">No matching pages.</p>
              )}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
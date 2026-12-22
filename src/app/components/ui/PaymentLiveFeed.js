"use client";

// PayU payment success / failure admin ko live dikhata hai.
// Backend Vercel serverless par hai (SSE/WebSocket nahi chalta), isliye har POLL_MS
// par /api/payment/admin/events poll karte hain. Naya event aaye to toast + bell list,
// aur "payment-update" window event — orders page usse list refresh karta hai.

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Bell, CheckCircle2, XCircle } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const BASE_URL = (process.env.NEXT_PUBLIC_BASE_URL || "").replace(/\/+$/, "");
const POLL_MS = 10000;
const MAX_EVENTS = 20;

export const PAYMENT_UPDATE_EVENT = "payment-update";

const rupee = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

function timeAgo(iso) {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(iso).toLocaleDateString("en-IN");
}

export default function PaymentLiveFeed() {
  const router = useRouter();
  const [events, setEvents] = useState([]);
  const [unread, setUnread] = useState(0);
  const sinceRef = useRef(null);
  const seenRef = useRef(new Set());

  const poll = useCallback(async () => {
    const token = sessionStorage.getItem("shaktitools_admin_token");
    if (!token || !BASE_URL) return;

    const params = sinceRef.current ? `?since=${encodeURIComponent(sinceRef.current)}` : "";
    const res = await fetch(`${BASE_URL}/api/payment/admin/events${params}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = await res.json();
    if (!data?.success) return;

    sinceRef.current = data.now;

    const fresh = (data.events || []).filter((e) => {
      const key = `${e.orderId}:${e.paymentStatus}:${e.at}`;
      if (seenRef.current.has(key)) return false;
      seenRef.current.add(key);
      return true;
    });
    if (!fresh.length) return;

    for (const e of fresh) {
      const who = e.customer ? ` · ${e.customer}` : "";
      if (e.status === "success") {
        toast.success(`Payment received ${rupee(e.amount)}`, {
          description: `Order ${e.orderNumber}${who}${e.paymentStatus === "partial_paid" ? " (COD advance)" : ""}`,
          duration: 8000,
        });
      } else {
        toast.error(`Payment failed ${rupee(e.amount)}`, {
          description: `Order ${e.orderNumber}${who}`,
          duration: 8000,
        });
      }
    }

    setEvents((prev) => [...fresh.reverse(), ...prev].slice(0, MAX_EVENTS));
    setUnread((n) => n + fresh.length);
    window.dispatchEvent(new CustomEvent(PAYMENT_UPDATE_EVENT, { detail: fresh }));
  }, []);

  useEffect(() => {
    let stopped = false;
    let timer;

    const tick = async () => {
      try {
        // Tab chhupa ho to network bachao; wapas aate hi turant check
        if (document.visibilityState === "visible") await poll();
      } catch (err) {
        console.error("payment events poll:", err);
      }
      if (!stopped) timer = setTimeout(tick, POLL_MS);
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        clearTimeout(timer);
        tick();
      }
    };

    tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [poll]);

  return (
    <DropdownMenu onOpenChange={(open) => open && setUnread(0)}>
      <DropdownMenuTrigger
        aria-label="Live payments"
        className="relative rounded-md p-2 text-muted-foreground outline-none hover:bg-accent hover:text-foreground"
      >
        <Bell size={20} />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-500 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
            </span>
            Live payments
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />

        {events.length === 0 ? (
          <p className="px-3 py-4 text-center text-sm text-muted-foreground">
            No payment activity since this page was opened.
          </p>
        ) : (
          <div className="max-h-96 overflow-y-auto">
            {events.map((e) => (
              <DropdownMenuItem
                key={`${e.orderId}:${e.paymentStatus}:${e.at}`}
                onClick={() => router.push("/admin/ecommerce/orders")}
                className="flex items-start gap-2 py-2"
              >
                {e.status === "success" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">
                    {e.status === "success" ? "Paid" : "Failed"} {rupee(e.amount)}
                    {e.paymentStatus === "partial_paid" && (
                      <span className="ml-1 text-xs font-normal text-muted-foreground">(COD advance)</span>
                    )}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {e.orderNumber}
                    {e.customer ? ` · ${e.customer}` : ""}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(e.at)}</span>
              </DropdownMenuItem>
            ))}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

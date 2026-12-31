"use client";

import { useEffect, useRef, useState } from "react";
import OrderTable from "@/app/components/ui/OrderTable";
import OrderEditForm from "@/app/components/ui/OrderEditForm";
import TableSkeleton from "@/app/components/ui/TableSkeleton";
import { Skeleton } from "@/components/ui/skeleton";
import OrderDetailModal from "../OrderDetailModal/page";
import {
  RefreshCw,
  X,
  Search,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import axios from "axios";
import { toast } from "sonner";
import { PAYMENT_UPDATE_EVENT } from "@/app/components/ui/PaymentLiveFeed";
import { useAuth } from "@/context/AuthProvider";

// Kuch env files mein trailing slash hota hai; "//api" na bane isliye hatao
const BASE_URL = (process.env.NEXT_PUBLIC_BASE_URL || "").replace(/\/+$/, "");

export default function OrdersPage() {
  const { hasPermission } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState(null);

  const [paymentFilter, setPaymentFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [totalOrders, setTotalOrders] = useState(0);

  const [detailOpen, setDetailOpen] = useState(false);
  const [viewingOrder, setViewingOrder] = useState(null);

  const [syncStatus, setSyncStatus] = useState(false);
  const [awbcode, setawbCode] = useState("");
  const [orderId, setOrderId] = useState("");
  const [syncLoading, setSyncLoading] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(null); // "payment" | "shipping"

  // Live payment (Topbar bell) aane par list chupchaap refresh — skeleton nahi
  const [reloadKey, setReloadKey] = useState(0);
  const silentReload = useRef(false);
  useEffect(() => {
    const onPayment = () => {
      silentReload.current = true;
      setReloadKey((k) => k + 1);
    };
    window.addEventListener(PAYMENT_UPDATE_EVENT, onPayment);
    return () => window.removeEventListener(PAYMENT_UPDATE_EVENT, onPayment);
  }, []);

  function Token() {
    return sessionStorage.getItem("shaktitools_admin_token");
  }

  function handleOrderClick(order) {
    setViewingOrder(order);
    setDetailOpen(true);
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 500);

    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    async function fetchOrders() {
      const silent = silentReload.current;
      silentReload.current = false;
      try {
        if (!silent) setLoading(true);

        const baseUrl = BASE_URL;

        let url;

        if (debouncedSearch) {
          const params = new URLSearchParams({
            q: debouncedSearch,
            page: page.toString(),
            limit: limit.toString(),
          });

          url = `${baseUrl}/api/orders/dashboard/search?${params.toString()}`;
        } else {
          const params = new URLSearchParams({
            page: page.toString(),
            limit: limit.toString(),
          });

          url = `${baseUrl}/api/orders/dashboard/all?${params.toString()}`;
        }

        const res = await fetch(url, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${Token()}`,
          },
        });

        if (!res.ok) {
          throw new Error(`Failed to fetch orders: ${res.status}`);
        }

        const data = await res.json();

        setOrders(data.orders || []);
        setTotalPages(data.totalPages || 1);
        setTotalOrders(data.totalOrders || 0);

        if (data.page) {
          setPage(data.page);
        }
      } catch (err) {
        console.error("Failed to fetch orders:", err);
        if (silent) return; // live refresh fail ho to purani list rehne do
        setOrders([]);
        setTotalPages(1);
        setTotalOrders(0);
      } finally {
        setLoading(false);
      }
    }

    fetchOrders();
  }, [page, limit, debouncedSearch, reloadKey]);

  function handleEditClick(order) {
    setEditingOrder(order);
    setFormOpen(true);
  }

  function handleDelete(id) {
    setOrders((prev) => prev.filter((order) => order.id !== id));
  }

  function handleSave(updatedOrder) {
    setOrders((prev) =>
      prev.map((order) =>
        order.id === updatedOrder.id ? updatedOrder : order
      )
    );
  }

  function handlePageChange(newPage) {
    if (newPage < 1 || newPage > totalPages) return;
    setPage(newPage);
  }

  function getPageNumbers() {
    const pages = [];

    for (let i = 1; i <= totalPages; i++) {
      pages.push(i);
    }

    return pages;
  }

  function handleClearFilters() {
    setSearch("");
    setDebouncedSearch("");
    setPaymentFilter("all");
    setStatusFilter("all");
    setPage(1);
  }

  const filteredOrders = orders.filter((order) => {
    const paymentMatches =
      paymentFilter === "all" ||
      order.paymentStatus?.toLowerCase() === paymentFilter;

    const statusMatches =
      statusFilter === "all" ||
      order.displayStage?.toLowerCase() === statusFilter;

    return paymentMatches && statusMatches;
  });

  const handleSyncStatus = () => {
    setSyncStatus(true);
  };

  const closeSyncModal = () => {
    if (syncLoading) return;

    setSyncStatus(false);
    setOrderId("");
    setawbCode("");
  };

  const adminPost = (path, body = {}) =>
    axios.post(`${BASE_URL}${path}`, body, {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${Token()}`,
      },
    });

  const errMsg = (err, fallback) =>
    err?.response?.data?.message || err?.message || fallback;

  // Shiprocket panel mein bana shipment is order se jodo (AWB se)
  const handleSync = async (e) => {
    e.preventDefault();

    const input = orderId.trim().replace(/^#/, "");
    const awb = awbcode.trim();
    if (!input || !awb) return;

    // Table mein order number dikhta hai; backend ko DB id chahiye
    const match = orders.find(
      (o) => String(o.orderNumber).toLowerCase() === input.toLowerCase()
    );
    const id = match?.id ?? (/^\d+$/.test(input) ? Number(input) : null);

    if (!id) {
      toast.error("Order not found on this page. Enter the order ID or a visible order number.");
      return;
    }

    try {
      setSyncLoading(true);
      const { data } = await adminPost(`/api/shipping/sync-awb/${id}`, { awbCode: awb });

      toast.success(data.message || "Order synced from Shiprocket");
      setSyncStatus(false);
      setOrderId("");
      setawbCode("");
      setTimeout(() => window.location.reload(), 900);
    } catch (err) {
      toast.error(errMsg(err, "Could not sync AWB"));
    } finally {
      setSyncLoading(false);
    }
  };

  // Saare chalte Shiprocket shipments ka status refresh
  const handleSyncAll = async (e) => {
    e.preventDefault();
    if (bulkLoading) return;

    try {
      setBulkLoading("shipping");
      const { data } = await adminPost("/api/shipping/sync-all");
      const updated = data.updated?.length || 0;
      const failed = data.failed?.length || 0;

      if (failed) {
        toast.warning(`Shiprocket sync: ${updated} updated, ${failed} failed`);
      } else {
        toast.success(`Shiprocket sync: ${updated} shipment(s) updated`);
      }
      if (updated) setTimeout(() => window.location.reload(), 1200);
    } catch (err) {
      toast.error(errMsg(err, "Could not sync shipments"));
    } finally {
      setBulkLoading(null);
    }
  };

  // Saare pending PayU orders ka payment status PayU se check
  const handleSyncPayment = async (e) => {
    e.preventDefault();
    if (bulkLoading) return;

    try {
      setBulkLoading("payment");
      const { data } = await adminPost("/api/payment/sync-all-pending");
      const r = data.results || {};
      const paid = r.updated?.length || 0;
      const failed = r.failed?.length || 0;
      const pending = r.stillPending?.length || 0;
      const errors = r.errors?.length || 0;

      if (!r.total) {
        toast.info("No pending PayU orders to check");
      } else {
        const msg = `PayU: ${paid} paid, ${failed} failed, ${pending} still pending${errors ? `, ${errors} error(s)` : ""}`;
        errors ? toast.warning(msg) : toast.success(msg);
      }
      if (paid || failed) setTimeout(() => window.location.reload(), 1200);
    } catch (err) {
      toast.error(errMsg(err, "Could not sync payments"));
    } finally {
      setBulkLoading(null);
    }
  };

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0">
          <h1 className="text-page-title font-semibold tracking-tight text-foreground">
            Orders
          </h1>

          <p className="mt-1 text-body text-muted-foreground">
            Manage orders, payments and order status.
          </p>
        </div>

        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:flex-wrap xl:w-auto xl:justify-end">
          {hasPermission("orders.process") && <button
            type="button"
            onClick={handleSyncPayment}
            disabled={!!bulkLoading}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-primary px-3 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:px-4 sm:text-sm"
          >
            <RefreshCw size={17} className={bulkLoading === "payment" ? "animate-spin" : ""} />
            Sync PayU Payments
          </button>}

          {hasPermission("orders.process") && <button
            type="button"
            onClick={handleSyncStatus}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-[var(--radius-control)] border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:px-4 sm:text-sm"
          >
            <RefreshCw size={17} />
            Sync AWB
          </button>}

          {hasPermission("orders.process") && <button
            type="button"
            onClick={handleSyncAll}
            disabled={!!bulkLoading}
            className="col-span-2 inline-flex min-h-10 items-center justify-center gap-2 rounded-[var(--radius-control)] border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:col-span-1 sm:px-4 sm:text-sm"
          >
            <RefreshCw size={17} className={bulkLoading === "shipping" ? "animate-spin" : ""} />
            Sync Shiprocket
          </button>}
        </div>
      </div>

      <div className="rounded-[var(--radius-card)] border border-border bg-card p-3 shadow-card sm:p-4">
        <div className="flex flex-col gap-4">
          <div className="relative w-full">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search orders..."
              className="h-10 w-full rounded-[var(--radius-control)] border border-input bg-background pl-10 pr-10 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
              aria-label="Search orders"
            />

            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setDebouncedSearch("");
                  setPage(1);
                }}
                aria-label="Clear order search"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X size={17} />
              </button>
            )}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <label
                htmlFor="payment-filter"
                className="shrink-0 text-sm font-medium text-foreground"
              >
                Payment:
              </label>

              <select
                id="payment-filter"
                value={paymentFilter}
                onChange={(e) => {
                  setPaymentFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 min-w-0 flex-1 rounded-[var(--radius-control)] border border-input bg-card px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 sm:w-[140px] sm:flex-none"
              >
                <option value="all">All</option>
                <option value="partial_paid">Partial Paid</option>
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed</option>
                <option value="refunded">Refunded</option>
              </select>
            </div>

            <div className="flex w-full items-center gap-2 sm:w-auto">
              <label
                htmlFor="status-filter"
                className="shrink-0 text-sm font-medium text-foreground"
              >
                Status:
              </label>

              <select
                id="status-filter"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 min-w-0 flex-1 rounded-[var(--radius-control)] border border-input bg-card px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 sm:w-[155px] sm:flex-none"
              >
                <option value="all">All</option>
                <option value="pending">Pending</option>
                <option value="placed">Placed</option>
                <option value="confirmed">Confirmed</option>
                <option value="ready_to_ship">Ready To Ship</option>
                <option value="on_the_way">On the Way</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
                <option value="refunded">Refunded</option>
              </select>
            </div>

            {(paymentFilter !== "all" ||
              statusFilter !== "all" ||
              search) && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="text-left text-sm font-medium text-muted-foreground transition hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Clear filters
                </button>
              )}

            <div className="text-xs text-muted-foreground sm:ml-auto sm:text-sm">
              Showing{" "}
              <span className="font-medium text-foreground">
                {filteredOrders.length}
              </span>{" "}
              of{" "}
              <span className="font-medium text-foreground">
                {totalOrders}
              </span>{" "}
              orders
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <>
          <div className="hidden xl:block">
            <TableSkeleton rows={8} columns={9} />
          </div>
          <div className="space-y-3 xl:hidden" aria-label="Loading orders">
            {Array.from({ length: 5 }, (_, index) => (
              <div
                key={index}
                className="space-y-4 rounded-[var(--radius-card)] border border-border bg-card p-4 shadow-card"
              >
                <div className="flex items-center justify-between gap-4">
                  <Skeleton className="h-5 w-36" />
                  <Skeleton className="h-9 w-24" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </div>
                <Skeleton className="h-20 w-full" />
                <div className="grid grid-cols-3 gap-3">
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <OrderTable
            orders={filteredOrders}
            onEdit={handleEditClick}
            onDelete={handleDelete}
            onOrderClick={handleOrderClick}
          />

          {totalPages > 1 && (
            <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-card p-3 shadow-card sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm text-muted-foreground">
                Page{" "}
                <span className="font-medium text-foreground">{page}</span>{" "}
                of{" "}
                <span className="font-medium text-foreground">
                  {totalPages}
                </span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => handlePageChange(page - 1)}
                  className="inline-flex h-9 items-center gap-1 rounded-[var(--radius-control)] border border-border px-3 text-sm font-medium text-foreground transition hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={16} />
                  Previous
                </button>

                <div className="hidden items-center gap-1 sm:flex">
                  {getPageNumbers().map((pageNumber) => (
                    <button
                      key={pageNumber}
                      type="button"
                      onClick={() => handlePageChange(pageNumber)}
                      className={`h-9 min-w-9 rounded-lg border px-3 text-sm font-medium transition ${page === pageNumber
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground hover:bg-accent"
                        }`}
                    >
                      {pageNumber}
                    </button>
                  ))}
                </div>

                <span className="px-2 text-sm font-medium text-foreground sm:hidden">
                  {page}
                </span>

                <button
                  type="button"
                  disabled={page === totalPages}
                  onClick={() => handlePageChange(page + 1)}
                  className="inline-flex h-9 items-center gap-1 rounded-[var(--radius-control)] border border-border px-3 text-sm font-medium text-foreground transition hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <OrderEditForm
        open={formOpen}
        onOpenChange={setFormOpen}
        order={editingOrder}
        onSave={handleSave}
      />

      <OrderDetailModal
        open={detailOpen}
        onOpenChange={setDetailOpen}
        order={viewingOrder}
      />

      {syncStatus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Sync AWB
                </h2>

                <p className="mt-0.5 text-sm text-slate-500">
                  Link a shipment created on the Shiprocket panel to this order.
                </p>
              </div>

              <button
                type="button"
                onClick={closeSyncModal}
                disabled={syncLoading}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleSync} className="p-5">
              <div className="space-y-5">
                <div>
                  <label
                    htmlFor="sync-order-id"
                    className="mb-2 block text-sm font-medium text-slate-700"
                  >
                    Order number or ID
                  </label>

                  <input
                    id="sync-order-id"
                    type="text"
                    value={orderId}
                    onChange={(e) => setOrderId(e.target.value)}
                    placeholder="e.g. ORD-1234 or 57"
                    disabled={syncLoading}
                    className="h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sync-awb"
                    className="mb-2 block text-sm font-medium text-slate-700"
                  >
                    AWB Code
                  </label>

                  <input
                    id="sync-awb"
                    type="text"
                    value={awbcode}
                    onChange={(e) => setawbCode(e.target.value)}
                    placeholder="Shiprocket AWB code"
                    disabled={syncLoading}
                    className="h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                </div>
              </div>

              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeSyncModal}
                  disabled={syncLoading}
                  className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    syncLoading ||
                    !orderId.trim() ||
                    !awbcode.trim()
                  }
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {syncLoading ? (
                    <>
                      <RefreshCw
                        size={16}
                        className="animate-spin"
                      />
                      Syncing...
                    </>
                  ) : (
                    <>
                      <RefreshCw size={16} />
                      Sync AWB
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  Inbox,
  MessageCircle,
  PhoneCall,
  RefreshCw,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import TableSkeleton from "@/app/components/ui/TableSkeleton";
import DeleteConfirmDialog from "@/app/components/ui/DeleteConfirmDialog";
import { useAuth } from "@/context/AuthProvider";

import QuoteStatusBadge from "@/app/components/ui/business-quote/QuoteStatusBadge";
import QuoteDetailDialog from "@/app/components/ui/business-quote/QuoteDetailDialog";
import {
  formatDateTime,
  formatRelative,
  getInitials,
  getWhatsAppLink,
  quoteRef,
} from "@/app/components/ui/business-quote/quoteHelpers";

import {
  deleteBusinessQuote,
  getBusinessQuotes,
} from "@/apiService/businessQuoteApi";

const STATUS_TABS = [
  { value: "", label: "All Requests", icon: Inbox, accent: "text-slate-600 bg-slate-100" },
  { value: "new", label: "New", icon: FileText, accent: "text-blue-600 bg-blue-50" },
  { value: "contacted", label: "Contacted", icon: PhoneCall, accent: "text-amber-600 bg-amber-50" },
  { value: "quoted", label: "Quoted", icon: Send, accent: "text-violet-600 bg-violet-50" },
  { value: "closed", label: "Closed", icon: CheckCircle2, accent: "text-emerald-600 bg-emerald-50" },
];

const PAGE_SIZES = [10, 20, 50];

export default function BusinessQuotesPage() {
  const { hasPermission, user } = useAuth();
  const [status, setStatus] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [reloadKey, setReloadKey] = useState(0);
  const [countsKey, setCountsKey] = useState(0);

  // Each fetch result is tagged with the query it answered; while the current
  // query has no result yet, we're loading.
  const queryKey = JSON.stringify({ page, limit, status, search, reloadKey });
  const [result, setResult] = useState({ key: null, quotes: [], total: 0, totalPages: 1, error: null });
  const [counts, setCounts] = useState({});

  const loading = result.key !== queryKey;
  const quotes = result.quotes;
  const meta = { total: result.total, totalPages: result.totalPages };
  const error = loading ? null : result.error;

  const [selected, setSelected] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Debounce search so we don't hit the API on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  // Table data
  useEffect(() => {
    let cancelled = false;

    getBusinessQuotes({ page, limit, status, search }).then((res) => {
      if (cancelled) return;

      setResult(
        res?.success
          ? {
              key: queryKey,
              quotes: Array.isArray(res.quotes) ? res.quotes : [],
              total: res.total || 0,
              totalPages: Math.max(1, res.totalPages || 1),
              error: null,
            }
          : {
              key: queryKey,
              quotes: [],
              total: 0,
              totalPages: 1,
              error: res?.message || "Failed to load quote requests",
            }
      );
    });

    return () => {
      cancelled = true;
    };
  }, [queryKey, page, limit, status, search]);

  // Pipeline counts per status (limit=1 calls only read the `total`).
  useEffect(() => {
    let cancelled = false;

    Promise.all(
      STATUS_TABS.map((tab) => getBusinessQuotes({ page: 1, limit: 1, status: tab.value }))
    ).then((results) => {
      if (cancelled) return;

      const next = {};
      STATUS_TABS.forEach((tab, i) => {
        next[tab.value] = results[i]?.success ? results[i].total ?? 0 : null;
      });
      setCounts(next);
    });

    return () => {
      cancelled = true;
    };
  }, [reloadKey, countsKey]);

  const refresh = () => setReloadKey((k) => k + 1);

  const changeStatusFilter = (value) => {
    setStatus(value);
    setPage(1);
  };

  const handleUpdated = (updated) => {
    setResult((prev) => ({
      ...prev,
      quotes: prev.quotes.map((q) => (q.id === updated.id ? { ...q, ...updated } : q)),
    }));
    setSelected(updated);
    setCountsKey((k) => k + 1);
  };

  const handleDelete = async () => {
    if (!toDelete) return;

    setDeleting(true);
    const res = await deleteBusinessQuote(toDelete.id);
    setDeleting(false);

    if (!res?.success) {
      toast.error(res?.message || "Failed to delete quote request");
      return;
    }

    toast.success("Quote request deleted");
    if (selected?.id === toDelete.id) setSelected(null);
    setToDelete(null);

    // Step back a page if we just removed the last row on this one.
    if (quotes.length === 1 && page > 1) {
      setPage((p) => p - 1);
      setCountsKey((k) => k + 1);
    } else {
      refresh();
    }
  };

  const from = meta.total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, meta.total);
  const activeTab = STATUS_TABS.find((t) => t.value === status);

  return (
    <div className="w-full space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold sm:text-2xl">Business Quotes</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Bulk and GST quote requests submitted by businesses from the website.
          </p>
        </div>

        <Button variant="outline" onClick={refresh} disabled={loading} className="h-9 self-start sm:self-auto">
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          Refresh
        </Button>
      </div>

      {/* Pipeline cards — click to filter */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {STATUS_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = status === tab.value;
          const count = counts[tab.value];

          return (
            <button
              key={tab.value || "all"}
              type="button"
              onClick={() => changeStatusFilter(tab.value)}
              aria-pressed={active}
              className={`flex items-center gap-3 rounded-xl border bg-white p-3.5 text-left transition-all hover:border-slate-300 hover:shadow-sm ${
                active ? "border-blue-600 ring-2 ring-blue-600/15" : ""
              } ${tab.value === "" ? "col-span-2 sm:col-span-1" : ""}`}
            >
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${tab.accent}`}>
                <Icon size={18} />
              </div>

              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-slate-500">{tab.label}</p>
                <p className="text-xl font-semibold leading-tight text-slate-900">
                  {count === undefined ? (
                    <span className="inline-block h-5 w-8 animate-pulse rounded bg-slate-100 align-middle" />
                  ) : count === null ? (
                    "–"
                  ) : (
                    count
                  )}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Table card */}
      <div className="w-full overflow-hidden rounded-xl border bg-white">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-semibold text-slate-800">{activeTab?.label}</span>
            {!loading && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                {meta.total}
              </span>
            )}
          </div>

          <div className="relative w-full sm:w-80">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, company, email, phone, GSTIN..."
              className="h-9 pl-9 pr-8"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        {loading ? (
          <div className="p-3">
            <TableSkeleton rows={Math.min(limit, 8)} columns={6} />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 p-10 text-center">
            <p className="text-sm text-red-600">{error}</p>
            <Button variant="outline" onClick={refresh} className="h-9">
              <RefreshCw size={15} />
              Try again
            </Button>
          </div>
        ) : quotes.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <Inbox size={22} />
            </div>
            <p className="text-sm font-medium text-slate-700">
              {search || status ? "No matching quote requests" : "No quote requests yet"}
            </p>
            <p className="max-w-sm text-xs text-slate-500">
              {search || status
                ? "Try a different search term or status filter."
                : "Requests submitted from the business quote form on the website will appear here."}
            </p>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[980px]">
              <thead className="border-b bg-slate-50">
                <tr className="text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">Request</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Requirement</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Received</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>

              <tbody>
                {quotes.map((quote) => {
                  const wa = getWhatsAppLink(quote.phone);
                  const relative = formatRelative(quote.createdAt);

                  return (
                    <tr
                      key={quote.id}
                      onClick={() => setSelected(quote)}
                      className={`cursor-pointer border-b text-sm last:border-b-0 hover:bg-slate-50 ${
                        quote.status === "new" ? "bg-blue-50/30" : ""
                      }`}
                    >
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="font-mono text-xs font-medium text-slate-600">
                          {quoteRef(quote.id)}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                            {getInitials(quote.name)}
                          </div>
                          <div className="min-w-0 max-w-[200px]">
                            <p className="truncate font-medium text-slate-800">{quote.name}</p>
                            <p className="truncate text-xs text-slate-500">
                              {quote.company || "Individual"}
                              {quote.gstin && (
                                <span className="ml-1.5 rounded bg-slate-100 px-1 py-px font-mono text-[10px] text-slate-600">
                                  GST
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="min-w-0 max-w-[220px] space-y-0.5">
                          {wa ? (
                            <a
                              href={wa}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1.5 whitespace-nowrap text-slate-700 hover:text-emerald-700"
                            >
                              <MessageCircle size={13} className="text-emerald-600" />
                              {quote.phone}
                            </a>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                          <a
                            href={`mailto:${quote.email}`}
                            onClick={(e) => e.stopPropagation()}
                            className="block truncate text-xs text-blue-600 hover:underline"
                          >
                            {quote.email}
                          </a>
                        </div>
                      </td>

                      <td className="max-w-[300px] px-4 py-3">
                        <p className="line-clamp-2 text-slate-600">{quote.need}</p>
                      </td>

                      <td className="px-4 py-3">
                        <QuoteStatusBadge status={quote.status} />
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        <p className="text-slate-700">{formatDateTime(quote.createdAt)}</p>
                        {relative && <p className="text-xs text-slate-400">{relative}</p>}
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {user?.role === "SUPER_ADMIN" && <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label="View details"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelected(quote);
                            }}
                          >
                            <Eye size={15} />
                          </Button>}
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Delete request"
                            className="text-red-500 hover:bg-red-50 hover:text-red-600"
                            onClick={(e) => {
                              e.stopPropagation();
                              setToDelete(quote);
                            }}
                          >
                            <Trash2 size={15} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {!error && meta.total > 0 && (
          <div className="flex flex-col gap-3 border-t px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3 text-slate-500">
              <span>
                Showing <span className="font-medium text-slate-700">{from}</span>–
                <span className="font-medium text-slate-700">{to}</span> of{" "}
                <span className="font-medium text-slate-700">{meta.total}</span>
              </span>

              <label className="flex items-center gap-1.5">
                <span className="hidden sm:inline">Rows</span>
                <select
                  value={limit}
                  onChange={(e) => {
                    setLimit(Number(e.target.value));
                    setPage(1);
                  }}
                  className="h-8 rounded-md border bg-white px-2 text-sm text-slate-700 outline-none focus:ring-2 focus:ring-blue-600/20"
                >
                  {PAGE_SIZES.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => p - 1)}
                className="h-8"
              >
                <ChevronLeft size={15} />
                Prev
              </Button>
              <span className="px-1 text-slate-600">
                Page <span className="font-medium text-slate-800">{page}</span> of {meta.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= meta.totalPages || loading}
                onClick={() => setPage((p) => p + 1)}
                className="h-8"
              >
                Next
                <ChevronRight size={15} />
              </Button>
            </div>
          </div>
        )}
      </div>

      <QuoteDetailDialog
        quote={selected}
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}
        onUpdated={handleUpdated}
        onDeleteRequest={(quote) => setToDelete(quote)}
        canEdit={hasPermission("quotes.edit")}
        canDelete={user?.role === "SUPER_ADMIN"}
      />

      <DeleteConfirmDialog
        open={!!toDelete}
        onOpenChange={(open) => !open && !deleting && setToDelete(null)}
        title="Delete quote request?"
        description={
          toDelete
            ? `${quoteRef(toDelete.id)} from ${toDelete.name}${
                toDelete.company ? ` (${toDelete.company})` : ""
              } will be permanently removed. This cannot be undone.`
            : ""
        }
        onConfirm={handleDelete}
        loading={deleting}
      />
    </div>
  );
}

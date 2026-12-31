"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Building2,
  Check,
  Copy,
  FileText,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  Receipt,
  Trash2,
  User,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

import {
  QUOTE_STATUSES,
  getBusinessQuoteById,
  updateBusinessQuoteStatus,
} from "@/apiService/businessQuoteApi";

import QuoteStatusBadge from "./QuoteStatusBadge";
import {
  STATUS_META,
  formatDateTime,
  getInitials,
  getWhatsAppLink,
  quoteRef,
} from "./quoteHelpers";

function CopyButton({ value, label }) {
  const [copied, setCopied] = useState(false);

  if (!value) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Copy ${label}`}
      className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
    >
      {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
    </button>
  );
}

function InfoRow({ icon: Icon, label, value, href, copy = true, mono = false }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
        <Icon size={15} />
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</p>

        {value ? (
          href ? (
            <a
              href={href}
              target={href.startsWith("http") ? "_blank" : undefined}
              rel="noopener noreferrer"
              className={`break-all text-sm font-medium text-blue-600 hover:underline ${mono ? "font-mono" : ""}`}
            >
              {value}
            </a>
          ) : (
            <p className={`break-all text-sm font-medium text-slate-800 ${mono ? "font-mono" : ""}`}>
              {value}
            </p>
          )
        ) : (
          <p className="text-sm text-slate-400">Not provided</p>
        )}
      </div>

      {copy && <CopyButton value={value} label={label} />}
    </div>
  );
}

export default function QuoteDetailDialog({
  quote: initialQuote,
  open,
  onOpenChange,
  onUpdated,
  onDeleteRequest,
  canEdit = false,
  canDelete = false,
}) {
  // Latest copy from GET /:id, tagged with the id it belongs to. Until it
  // arrives we show the row data passed in, so the dialog opens instantly.
  const [fetched, setFetched] = useState(null);
  const [updatingTo, setUpdatingTo] = useState(null);

  const currentId = initialQuote?.id;
  // currentId is undefined while the dialog is closed; without the null check
  // `undefined === undefined` would pass and we'd read `.quote` off null.
  const hasFresh = currentId != null && fetched?.id === currentId;
  const quote = hasFresh ? fetched.quote : initialQuote;
  const loading = open && !!currentId && !hasFresh;
  const setQuote = (next) => setFetched({ id: next.id, quote: next });

  useEffect(() => {
    if (!open || !currentId) return;

    let cancelled = false;

    getBusinessQuoteById(currentId).then((res) => {
      if (cancelled) return;

      if (res?.success && res.quote) {
        setFetched({ id: currentId, quote: res.quote });
      } else {
        if (res?.message) toast.error(res.message);
        // Stop the spinner; keep showing the row data we already have.
        setFetched({ id: currentId, quote: initialQuote });
      }
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, currentId]);

  const handleStatusChange = async (status) => {
    if (!quote || status === quote.status || updatingTo) return;

    setUpdatingTo(status);
    const res = await updateBusinessQuoteStatus(quote.id, status);
    setUpdatingTo(null);

    if (!res?.success) {
      toast.error(res?.message || "Failed to update status");
      return;
    }

    const updated = res.quote || { ...quote, status };
    setQuote(updated);
    onUpdated?.(updated);
    toast.success(`Marked as ${STATUS_META[status]?.label || status}`);
  };

  if (!quote) return null;

  const greeting = `Hi ${quote.name}, thank you for your business quote request (${quoteRef(quote.id)}) with Shakti Tools & Hardware Store.`;
  const whatsappLink = getWhatsAppLink(quote.phone, greeting);
  const mailLink = `mailto:${quote.email}?subject=${encodeURIComponent(
    `Your quote request ${quoteRef(quote.id)} — Shakti Tools & Hardware Store`
  )}&body=${encodeURIComponent(`${greeting}\n\n`)}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] gap-0 overflow-y-auto p-0 sm:max-w-2xl">
        {/* Header */}
        <DialogHeader className="border-b bg-slate-50/70 px-5 py-4 pr-12 sm:px-6">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold text-white">
              {getInitials(quote.name)}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="truncate text-base font-semibold sm:text-lg">
                  {quote.name}
                </DialogTitle>
                <QuoteStatusBadge status={quote.status} />
                {loading && <Loader2 size={14} className="animate-spin text-slate-400" />}
              </div>

              <DialogDescription className="mt-0.5 text-xs text-slate-500">
                <span className="font-mono">{quoteRef(quote.id)}</span>
                {quote.company ? ` · ${quote.company}` : ""}
                {" · "}Received {formatDateTime(quote.createdAt)}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-6 px-5 py-5 sm:px-6">
          {/* Quick actions */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {whatsappLink && (
              <a
                href={whatsappLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-3 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
              >
                <MessageCircle size={16} />
                WhatsApp
              </a>
            )}

            <a
              href={mailLink}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Mail size={16} />
              Send Email
            </a>

            <a
              href={`tel:${quote.phone}`}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Phone size={16} />
              Call
            </a>
          </div>

          {/* Requirement */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <FileText size={15} className="text-slate-400" />
                Requirement
              </h3>
              <CopyButton value={quote.need} label="requirement" />
            </div>

            <p className="max-h-64 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border bg-slate-50 p-4 text-sm leading-6 text-slate-700">
              {quote.need || "-"}
            </p>
          </section>

          {/* Customer details */}
          <section>
            <h3 className="mb-1 text-sm font-semibold text-slate-800">Customer Details</h3>

            <div className="grid grid-cols-1 divide-y rounded-lg border px-4 sm:grid-cols-2 sm:divide-y-0">
              <div className="divide-y sm:pr-4">
                <InfoRow icon={User} label="Contact Person" value={quote.name} />
                <InfoRow icon={Building2} label="Company" value={quote.company} />
                <InfoRow icon={Receipt} label="GSTIN" value={quote.gstin} mono />
              </div>

              <div className="divide-y sm:border-l sm:pl-4">
                <InfoRow
                  icon={MessageCircle}
                  label="WhatsApp Number"
                  value={quote.phone}
                  href={getWhatsAppLink(quote.phone)}
                />
                <InfoRow
                  icon={Mail}
                  label="Email"
                  value={quote.email}
                  href={`mailto:${quote.email}`}
                />
                <InfoRow
                  icon={FileText}
                  label="Last Updated"
                  value={formatDateTime(quote.updatedAt || quote.createdAt)}
                  copy={false}
                />
              </div>
            </div>
          </section>

          {/* Status */}
          <section>
            <h3 className="mb-1 text-sm font-semibold text-slate-800">Update Status</h3>
            <p className="mb-3 text-xs text-slate-500">
              Track where this request is in your sales pipeline.
            </p>

            {canEdit && <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {QUOTE_STATUSES.map((status) => {
                const meta = STATUS_META[status];
                const active = quote.status === status;
                const busy = updatingTo === status;

                return (
                  <button
                    key={status}
                    type="button"
                    disabled={!!updatingTo}
                    onClick={() => handleStatusChange(status)}
                    aria-pressed={active}
                    className={`flex h-10 items-center justify-center gap-2 rounded-lg border text-sm font-medium transition-all disabled:cursor-not-allowed ${
                      active
                        ? "border-blue-600 bg-blue-50 text-blue-700 ring-2 ring-blue-600/15"
                        : "bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60"
                    }`}
                  >
                    {busy ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
                    )}
                    {meta.label}
                  </button>
                );
              })}
            </div>}
          </section>
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse gap-2 border-t bg-slate-50/70 px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          {canDelete && <Button
            variant="destructive"
            onClick={() => onDeleteRequest?.(quote)}
            className="h-9"
          >
            <Trash2 size={15} />
            Delete Request
          </Button>}

          <Button variant="outline" onClick={() => onOpenChange(false)} className="h-9">
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

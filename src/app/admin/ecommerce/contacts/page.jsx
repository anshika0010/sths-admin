"use client";

import { useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Search } from "lucide-react";

import TableSkeleton from "@/app/components/ui/TableSkeleton";
import { Skeleton } from "@/components/ui/skeleton";

import { getContacts } from "@/apiService/contactApi";

// Response shape isn't fixed yet, so accept the common variants.
const extractContacts = (res) => {
  const list =
    res?.messages ||
    res?.contacts ||
    res?.data?.contacts ||
    res?.data ||
    res?.contact ||
    (Array.isArray(res) ? res : []);

  return Array.isArray(list) ? list : [];
};

const getPhone = (contact) =>
  contact.phone ||
  contact.mobile ||
  contact.phoneNumber ||
  contact.number ||
  "";

const formatDate = (value) => {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function ContactsPage() {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    let cancelled = false;

    getContacts()
      .then((res) => {
        if (!res || res.success === false) {
          throw new Error(
            res?.message || "Failed to load contacts"
          );
        }

        if (!cancelled) setContacts(extractContacts(res));
      })
      .catch((err) => {
        console.error("Failed to fetch contacts:", err);

        if (!cancelled) {
          setError(
            err?.message || "Failed to load contacts"
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const filteredContacts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return contacts;

    return contacts.filter((contact) =>
      [
        contact.name,
        contact.email,
        getPhone(contact),
        contact.subject,
        contact.message,
      ]
        .filter(Boolean)
        .some((value) =>
          String(value).toLowerCase().includes(q)
        )
    );
  }, [contacts, query]);

  if (loading) {
    return (
      <div className="w-full space-y-4 sm:space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Skeleton className="h-8 w-44" />

          <Skeleton className="h-10 w-full rounded-md sm:w-64" />
        </div>

        <div className="w-full overflow-hidden rounded-lg border bg-white">
          <div className="w-full overflow-x-auto">
            <TableSkeleton
              rows={6}
              columns={6}
            />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-600">
        Failed to load contacts: {error}
      </div>
    );
  }

  return (
    <div className="w-full space-y-4 sm:space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold sm:text-2xl">
            Contact Enquiries
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            {contacts.length} message
            {contacts.length === 1 ? "" : "s"} from
            the contact form.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />

          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search contacts..."
            className="pl-9"
          />
        </div>
      </div>

      {filteredContacts.length === 0 ? (
        <div className="w-full rounded-lg border bg-white p-10 text-center text-sm text-muted-foreground">
          {contacts.length === 0
            ? "No contact form submissions yet."
            : "No contacts match your search."}
        </div>
      ) : (
        <div className="w-full overflow-hidden rounded-lg border bg-white">
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <thead className="border-b bg-slate-50">
                <tr className="text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Message</th>
                  <th className="px-4 py-3">Date</th>
                </tr>
              </thead>

              <tbody>
                {filteredContacts.map((contact, index) => (
                  <tr
                    key={contact.id || contact._id || index}
                    onClick={() => setSelected(contact)}
                    className="cursor-pointer border-b text-sm last:border-b-0 hover:bg-slate-50"
                  >
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {contact.name || "-"}
                    </td>

                    <td className="px-4 py-3">
                      {contact.email ? (
                        <a
                          href={`mailto:${contact.email}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-blue-600 hover:underline"
                        >
                          {contact.email}
                        </a>
                      ) : (
                        "-"
                      )}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      {getPhone(contact) ? (
                        <a
                          href={`tel:${getPhone(contact)}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-blue-600 hover:underline"
                        >
                          {getPhone(contact)}
                        </a>
                      ) : (
                        "-"
                      )}
                    </td>

                    <td className="max-w-[180px] truncate px-4 py-3">
                      {contact.subject || "-"}
                    </td>

                    <td className="max-w-[280px] truncate px-4 py-3 text-slate-600">
                      {contact.message || "-"}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                      {formatDate(contact.createdAt || contact.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Dialog
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {selected?.subject || "Contact Message"}
            </DialogTitle>
          </DialogHeader>

          {selected && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-[90px_1fr] gap-y-2">
                <span className="text-muted-foreground">Name</span>
                <span className="font-medium">{selected.name || "-"}</span>

                <span className="text-muted-foreground">Email</span>
                <span className="break-all">{selected.email || "-"}</span>

                <span className="text-muted-foreground">Phone</span>
                <span>{getPhone(selected) || "-"}</span>

                <span className="text-muted-foreground">Date</span>
                <span>
                  {formatDate(selected.createdAt || selected.created_at)}
                </span>
              </div>

              <div>
                <p className="mb-1 text-muted-foreground">Message</p>
                <p className="whitespace-pre-wrap rounded-md border bg-slate-50 p-3">
                  {selected.message || "-"}
                </p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { adminApi } from "@/services/admin";

function displayValue(value) {
  if (value === null || value === undefined) return "—";
  return JSON.stringify(value);
}

export default function ActivityLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi("/activity-logs")
      .then((data) => setLogs(data.logs))
      .catch((error) => toast.error(error.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <header>
        <h1 className="text-2xl font-bold text-foreground">Activity Log</h1>
        <p className="mt-1 text-sm text-muted-foreground">Read-only record of admin changes. Secrets and credentials are redacted.</p>
      </header>
      <section className="overflow-x-auto rounded-xl border border-border bg-card">
        {loading ? <p className="p-5 text-sm text-muted-foreground">Loading activity…</p> : (
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground"><tr><th className="p-3">Time</th><th className="p-3">Admin</th><th className="p-3">Action</th><th className="p-3">Record</th><th className="p-3">Old value</th><th className="p-3">New value</th></tr></thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} className="border-t border-border align-top">
                  <td className="whitespace-nowrap p-3">{new Date(log.createdAt).toLocaleString("en-IN")}</td>
                  <td className="p-3">{log.admin?.name}<br /><span className="text-xs text-muted-foreground">{log.admin?.email}</span></td>
                  <td className="p-3">{log.action}</td>
                  <td className="p-3">{log.record}</td>
                  <td className="max-w-xs break-words p-3 text-xs">{displayValue(log.oldValue)}</td>
                  <td className="max-w-xs break-words p-3 text-xs">{displayValue(log.newValue)}</td>
                </tr>
              ))}
              {!logs.length && <tr><td className="p-5 text-muted-foreground" colSpan={6}>No activity recorded yet.</td></tr>}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

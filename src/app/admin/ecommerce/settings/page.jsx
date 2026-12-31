"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Clock, Globe, Loader2, MapPin, Phone, RefreshCw, Save } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/context/AuthProvider";

import { getStoreSettings, updateStoreSettings } from "@/apiService/storeSettingApi";

const WEEK_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const SOCIALS = [
  { key: "facebook", label: "Facebook", placeholder: "https://www.facebook.com/yourpage" },
  { key: "instagram", label: "Instagram", placeholder: "https://www.instagram.com/yourhandle" },
  { key: "youtube", label: "YouTube", placeholder: "https://www.youtube.com/@yourchannel" },
  { key: "twitter", label: "X (Twitter)", placeholder: "https://x.com/yourhandle" },
  { key: "linkedin", label: "LinkedIn", placeholder: "https://www.linkedin.com/company/yourcompany" },
];

// Saved hours (sirf jo din bhare hain) -> form ke 7 rows
const toHoursRows = (saved) =>
  WEEK_DAYS.map((day) => {
    const h = Array.isArray(saved) ? saved.find((x) => x?.day === day) : null;
    return {
      day,
      enabled: Boolean(h),
      closed: Boolean(h?.closed),
      open: h?.open || "10:00",
      close: h?.close || "19:00",
    };
  });

// API settings -> form state (numbers ko string, taaki input khaali reh sake)
const toForm = (s = {}) => ({
  storeName: s.storeName || "",
  phone: s.phone || "",
  phoneDisplay: s.phoneDisplay || "",
  whatsapp: s.whatsapp || "",
  email: s.email || "",
  streetAddress: s.streetAddress || "",
  city: s.city || "",
  state: s.state || "",
  postalCode: s.postalCode || "",
  country: s.country || "",
  latitude: s.latitude ?? "",
  longitude: s.longitude ?? "",
  mapUrl: s.mapUrl || "",
  hours: toHoursRows(s.openingHours),
  socialLinks: { ...(s.socialLinks || {}) },
});

function Section({ icon: Icon, title, description, children }) {
  return (
    <section className="rounded-xl border bg-card p-4 shadow-sm sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon size={18} />
        </div>
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Field({ label, hint, id, className = "", ...props }) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} {...props} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export default function StoreSettingsPage() {
  const { hasPermission } = useAuth();
  const [form, setForm] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getStoreSettings().then((res) => {
      if (cancelled) return;
      if (res?.success) {
        setForm(toForm(res.settings));
        setUpdatedAt(res.settings?.updatedAt || null);
        setLoadError(null);
      } else {
        setLoadError(res?.message || "Failed to load store settings");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const setSocial = (key) => (e) =>
    setForm((f) => ({ ...f, socialLinks: { ...f.socialLinks, [key]: e.target.value } }));
  const setHour = (day, patch) =>
    setForm((f) => ({ ...f, hours: f.hours.map((h) => (h.day === day ? { ...h, ...patch } : h)) }));

  // Monday ka time baaki sab khule dino par copy
  const copyMondayToAll = () =>
    setForm((f) => {
      const mon = f.hours[0];
      return {
        ...f,
        hours: f.hours.map((h) =>
          h.enabled && !h.closed ? { ...h, open: mon.open, close: mon.close } : h
        ),
      };
    });

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);

    const { hours, ...rest } = form;
    const payload = {
      ...rest,
      openingHours: hours
        .filter((h) => h.enabled)
        .map((h) => (h.closed ? { day: h.day, closed: true } : { day: h.day, open: h.open, close: h.close })),
    };

    const res = await updateStoreSettings(payload);
    setSaving(false);

    if (res?.success) {
      setForm(toForm(res.settings));
      setUpdatedAt(res.settings?.updatedAt || null);
      toast.success("Store settings saved. The website updates within 5 minutes.");
    } else {
      toast.error(res?.message || "Failed to save store settings");
    }
  };

  if (!form) {
    return (
      <div className="w-full space-y-5">
        <h1 className="text-xl font-semibold sm:text-2xl">Store Settings</h1>
        {loadError ? (
          <div className="flex flex-col items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
            {loadError}
            <Button variant="outline" onClick={() => setReloadKey((k) => k + 1)} className="h-9">
              <RefreshCw size={15} /> Try again
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 size={16} className="animate-spin" /> Loading settings…
          </div>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="w-full space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold sm:text-2xl">Store Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Contact details, address, store hours and social links. Used in the website footer,
            contact page and Google schema.
          </p>
          {updatedAt && (
            <p className="mt-1 text-xs text-muted-foreground">
              Last saved {new Date(updatedAt).toLocaleString("en-IN")}
            </p>
          )}
        </div>

        {hasPermission("settings.edit") && <Button type="submit" disabled={saving} className="h-9 self-start sm:self-auto">
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
          {saving ? "Saving…" : "Save changes"}
        </Button>}
      </div>

      <fieldset disabled={!hasPermission("settings.edit")} className="space-y-5">
      <Section icon={Phone} title="Contact" description="How customers reach you.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="storeName" label="Store name" value={form.storeName} onChange={set("storeName")} className="sm:col-span-2" />
          <Field
            id="phone"
            label="Phone (for calling)"
            placeholder="+919899588444"
            hint="With country code. Used for the call link and Google."
            value={form.phone}
            onChange={set("phone")}
          />
          <Field
            id="phoneDisplay"
            label="Phone (as shown on site)"
            placeholder="+91 98995 88444"
            value={form.phoneDisplay}
            onChange={set("phoneDisplay")}
          />
          <Field
            id="whatsapp"
            label="WhatsApp number"
            placeholder="919899588444"
            hint="Digits only, with country code (91…)."
            value={form.whatsapp}
            onChange={set("whatsapp")}
          />
          <Field id="email" type="email" label="Email" placeholder="you@example.com" value={form.email} onChange={set("email")} />
        </div>
      </Section>

      <Section icon={MapPin} title="Address" description="Shown in the footer and contact page, and sent to Google.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="streetAddress" label="Street address" value={form.streetAddress} onChange={set("streetAddress")} className="sm:col-span-2" />
          <Field id="city" label="City" value={form.city} onChange={set("city")} />
          <Field id="postalCode" label="PIN code" value={form.postalCode} onChange={set("postalCode")} />
          <Field id="state" label="State code" placeholder="DL" value={form.state} onChange={set("state")} />
          <Field id="country" label="Country code" placeholder="IN" value={form.country} onChange={set("country")} />
          <Field
            id="latitude"
            type="number"
            step="any"
            label="Latitude"
            placeholder="28.657306"
            value={form.latitude}
            onChange={set("latitude")}
          />
          <Field
            id="longitude"
            type="number"
            step="any"
            label="Longitude"
            placeholder="77.235805"
            hint="Used for the map pin on the contact page."
            value={form.longitude}
            onChange={set("longitude")}
          />
          <Field
            id="mapUrl"
            label="Google Maps link (optional)"
            placeholder="https://maps.app.goo.gl/…"
            value={form.mapUrl}
            onChange={set("mapUrl")}
            className="sm:col-span-2"
          />
        </div>
      </Section>

      <Section icon={Clock} title="Store hours" description="Turn a day on to show it. Days left off are not shown.">
        <div className="divide-y rounded-lg border">
          {form.hours.map((h) => (
            <div key={h.day} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5">
              <label className="flex w-36 cursor-pointer items-center gap-2.5 text-sm font-medium">
                <Switch checked={h.enabled} onCheckedChange={(v) => setHour(h.day, { enabled: v })} />
                {h.day}
              </label>

              {h.enabled && (
                <>
                  <label className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Switch size="sm" checked={h.closed} onCheckedChange={(v) => setHour(h.day, { closed: v })} />
                    Closed
                  </label>

                  {!h.closed && (
                    <div className="flex items-center gap-2">
                      <Input
                        type="time"
                        aria-label={`${h.day} opening time`}
                        value={h.open}
                        onChange={(e) => setHour(h.day, { open: e.target.value })}
                        className="h-8 w-32"
                      />
                      <span className="text-sm text-muted-foreground">to</span>
                      <Input
                        type="time"
                        aria-label={`${h.day} closing time`}
                        value={h.close}
                        onChange={(e) => setHour(h.day, { close: e.target.value })}
                        className="h-8 w-32"
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={copyMondayToAll}
          disabled={!form.hours[0].enabled || form.hours[0].closed}
          className="mt-3 h-8 text-xs"
        >
          Copy Monday&apos;s time to all open days
        </Button>
      </Section>

      <Section icon={Globe} title="Social links" description="Leave empty to hide an icon.">
        <div className="grid gap-4 sm:grid-cols-2">
          {SOCIALS.map((s) => (
            <Field
              key={s.key}
              id={`social-${s.key}`}
              type="url"
              label={s.label}
              placeholder={s.placeholder}
              value={form.socialLinks[s.key] || ""}
              onChange={setSocial(s.key)}
            />
          ))}
        </div>
      </Section>
      </fieldset>

      {hasPermission("settings.edit") && <div className="flex justify-end">
        <Button type="submit" disabled={saving} className="h-9">
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
          {saving ? "Saving…" : "Save changes"}
        </Button>
      </div>}
    </form>
  );
}

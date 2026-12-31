"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { adminApi } from "@/services/admin";

const EMPTY_FORM = { name: "", email: "", password: "", permissions: [] };

export default function SubAdminsPage() {
  const [admins, setAdmins] = useState([]);
  const [groups, setGroups] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editing, setEditing] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function loadPage() {
    setLoading(true);
    try {
      const [adminData, catalog] = await Promise.all([
        adminApi("/sub-admins"),
        adminApi("/permissions"),
      ]);
      setAdmins(adminData.subAdmins);
      setGroups(catalog.groups);
      setTemplates(catalog.templates);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    Promise.resolve().then(loadPage);
  }, []);

  function setTemplate(templateName) {
    const template = templates.find((item) => item.name === templateName);
    if (template) setForm((current) => ({ ...current, permissions: template.permissions }));
  }

  function togglePermission(key, checked) {
    const [module] = key.split(".");
    const modulePermissions = groups.find((group) => group.module === module)?.permissions || [];
    setForm((current) => {
      const selected = new Set(current.permissions);
      if (key.endsWith(".view") && !checked) {
        modulePermissions.forEach(({ key: moduleKey }) => selected.delete(moduleKey));
      } else if (checked) {
        selected.add(key);
        if (!key.endsWith(".view")) selected.add(`${module}.view`);
      } else {
        selected.delete(key);
      }
      return { ...current, permissions: [...selected] };
    });
  }

  function toggleModule(group, checked) {
    setForm((current) => {
      const selected = new Set(current.permissions);
      group.permissions
        .filter((permission) => !permission.superAdminOnly)
        .forEach(({ key }) => checked ? selected.add(key) : selected.delete(key));
      return { ...current, permissions: [...selected] };
    });
  }

  function startEdit(admin) {
    setEditing(admin);
    setShowPassword(false);
    setForm({
      name: admin.name || "",
      email: admin.email || "",
      password: "",
      permissions: admin.permissions || [],
    });
  }

  function resetForm() {
    setEditing(null);
    setShowPassword(false);
    setForm(EMPTY_FORM);
  }

  async function saveAdmin(event) {
    event.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await adminApi(`/sub-admins/${editing.id}`, {
          method: "PATCH",
          body: {
            name: form.name,
            email: form.email,
            permissions: form.permissions,
            ...(form.password && { password: form.password }),
          },
        });
        toast.success("Sub-admin updated.");
      } else {
        await adminApi("/sub-admins", { method: "POST", body: form });
        toast.success("Sub-admin created.");
      }
      resetForm();
      await loadPage();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(admin) {
    try {
      await adminApi(`/sub-admins/${admin.id}/active`, {
        method: "PATCH",
        body: { isActive: !admin.isActive },
      });
      toast.success(`Sub-admin ${admin.isActive ? "deactivated" : "activated"}.`);
      await loadPage();
    } catch (error) {
      toast.error(error.message);
    }
  }

  function renderAdminForm() {
    return (
      <form className={`space-y-5 ${editing ? "" : "mt-4"}`} onSubmit={saveAdmin}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm font-medium">
            Name
            <Input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            Email
            <Input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            {editing ? "New password (optional)" : "Initial password"}
            <div className="relative">
              <Input
                required={!editing}
                minLength={8}
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                className="pr-10"
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((visible) => !visible)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>
        </div>

        <label className="block max-w-sm space-y-1.5 text-sm font-medium">
          Role template
          <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" defaultValue="" onChange={(event) => setTemplate(event.target.value)}>
            <option value="">Choose a template (optional)</option>
            {templates.map((template) => <option key={template.name} value={template.name}>{template.name}</option>)}
          </select>
        </label>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {groups.map((group) => {
            const assignable = group.permissions.filter((permission) => !permission.superAdminOnly);
            const allSelected = assignable.length > 0 && assignable.every(({ key }) => form.permissions.includes(key));
            return (
              <fieldset key={group.module} className="rounded-lg border border-border p-4">
                <legend className="px-1 text-sm font-semibold">{group.label}</legend>
                <label className="mb-3 flex items-center gap-2 text-xs font-medium text-primary">
                  <input type="checkbox" checked={allSelected} onChange={(event) => toggleModule(group, event.target.checked)} />
                  Select all
                </label>
                <div className="space-y-2">
                  {group.permissions.map((permission) => (
                    <label key={permission.key} className={`flex items-center gap-2 text-sm ${permission.superAdminOnly ? "text-muted-foreground" : "text-foreground"}`}>
                      <input
                        type="checkbox"
                        checked={form.permissions.includes(permission.key)}
                        disabled={permission.superAdminOnly}
                        onChange={(event) => togglePermission(permission.key, event.target.checked)}
                      />
                      {permission.label}
                    </label>
                  ))}
                </div>
              </fieldset>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : "Create sub-admin"}</Button>
          {editing && <Button type="button" variant="outline" onClick={resetForm}>Cancel</Button>}
        </div>
      </form>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-foreground">Sub Admins</h1>
        <p className="mt-1 text-sm text-muted-foreground">Create accounts and assign only the access each person needs.</p>
      </header>

      {editing ? (
        <Dialog open onOpenChange={(open) => { if (!open) resetForm(); }}>
          <DialogContent className="max-h-[90vh] w-[calc(100%-1rem)] max-w-5xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit sub-admin</DialogTitle>
              <DialogDescription>Update the account name, email, password, and permissions.</DialogDescription>
            </DialogHeader>
            {renderAdminForm()}
          </DialogContent>
        </Dialog>
      ) : (
        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="text-lg font-semibold">Create sub-admin</h2>
          {renderAdminForm()}
        </section>
      )}

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="border-b border-border p-5"><h2 className="text-lg font-semibold">Sub-admin accounts</h2></div>
        {loading ? <p className="p-5 text-sm text-muted-foreground">Loading sub-admins…</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-muted/50 text-xs uppercase text-muted-foreground"><tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Permissions</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead>
              <tbody>
                {admins.map((admin) => (
                  <tr key={admin.id} className="border-t border-border align-top">
                    <td className="p-3 font-medium">{admin.name}</td>
                    <td className="p-3">{admin.email}</td>
                    <td className="max-w-md p-3 text-xs text-muted-foreground">{admin.permissions.length ? admin.permissions.join(", ") : "No permissions"}</td>
                    <td className="p-3"><span className={admin.isActive ? "text-emerald-700" : "text-red-700"}>{admin.isActive ? "Active" : "Inactive"}</span></td>
                    <td className="p-3"><div className="flex gap-2"><Button type="button" size="sm" variant="outline" onClick={() => startEdit(admin)}>Edit</Button><Button type="button" size="sm" variant="outline" onClick={() => toggleActive(admin)}>{admin.isActive ? "Deactivate" : "Activate"}</Button></div></td>
                  </tr>
                ))}
                {!admins.length && <tr><td className="p-5 text-muted-foreground" colSpan={5}>No sub-admin accounts created yet.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

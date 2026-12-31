"use client";

import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { Camera, ImagePlus, Loader2, Pencil, Plus, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/AuthProvider";

const API_URL = `${process.env.NEXT_PUBLIC_BASE_URL}/api/miscellaneous-products`;
const MAX_IMAGES = 2;
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const EMPTY_FORM = { name: "", price: "", mrp: "", discountedPrice: "" };

function getToken() {
  return sessionStorage.getItem("shaktitools_admin_token");
}

function getHeaders() {
  return { Authorization: `Bearer ${getToken()}` };
}

function formatPrice(value) {
  return `₹${Number(value || 0).toFixed(2)}`;
}

export default function MiscellaneousProductsPage() {
  const { hasPermission, user } = useAuth();
  const canManagePrices = hasPermission("products.price");
  const canCreate = hasPermission("products.create") && canManagePrices;
  const canEdit = hasPermission("products.edit");
  const canDelete = user?.role === "SUPER_ADMIN";

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [images, setImages] = useState([]);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const uploadInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const previewUrlsRef = useRef(new Set());

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await axios.get(API_URL, { headers: getHeaders() });
        if (!cancelled) setProducts(data.products || []);
      } catch (error) {
        const message = error.response?.data?.message || "Failed to load miscellaneous products.";
        if (!cancelled) {
          setLoadError(message);
          toast.error(message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => () => {
    previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const releasePreviews = () => {
    previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrlsRef.current.clear();
  };

  const closeForm = () => {
    releasePreviews();
    setFormOpen(false);
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setImages([]);
  };

  const openCreateForm = () => {
    releasePreviews();
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setImages([]);
    setFormOpen(true);
  };

  const openEditForm = (product) => {
    releasePreviews();
    setEditingProduct(product);
    setForm({
      name: product.name,
      price: String(product.price ?? ""),
      mrp: String(product.mrp ?? ""),
      discountedPrice: String(product.discountedPrice ?? ""),
    });
    setImages((product.images || []).map((url) => ({ kind: "existing", url })));
    setFormOpen(true);
  };

  const addImages = (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;

    const availableSlots = MAX_IMAGES - images.length;
    if (files.length > availableSlots) {
      toast.error(`You can add up to ${MAX_IMAGES} images per product.`);
    }

    const validFiles = files
      .filter((file) => {
        if (!file.type.startsWith("image/")) {
          toast.error(`${file.name} is not a supported image.`);
          return false;
        }
        if (file.size > MAX_IMAGE_SIZE) {
          toast.error(`${file.name} exceeds the 10 MB limit.`);
          return false;
        }
        return true;
      })
      .slice(0, availableSlots);

    const newImages = validFiles.map((file) => {
      const url = URL.createObjectURL(file);
      previewUrlsRef.current.add(url);
      return { kind: "new", file, url };
    });
    setImages((current) => [...current, ...newImages].slice(0, MAX_IMAGES));
  };

  const removeImage = (image) => {
    if (image.kind === "new") {
      URL.revokeObjectURL(image.url);
      previewUrlsRef.current.delete(image.url);
    }
    setImages((current) => current.filter((entry) => entry !== image));
  };

  const saveProduct = async (event) => {
    event.preventDefault();
    if (!images.length) {
      toast.error("Add at least one product image.");
      return;
    }

    const body = new FormData();
    body.append("name", form.name.trim());
    if (!editingProduct || canManagePrices) {
      body.append("price", form.price);
      body.append("mrp", form.mrp);
      body.append("discountedPrice", form.discountedPrice);
    }
    body.append(
      "existingImages",
      JSON.stringify(images.filter((image) => image.kind === "existing").map((image) => image.url))
    );
    images
      .filter((image) => image.kind === "new")
      .forEach((image) => body.append("images", image.file));

    try {
      setSaving(true);
      const response = editingProduct
        ? await axios.put(`${API_URL}/${editingProduct.id}`, body, { headers: getHeaders() })
        : await axios.post(API_URL, body, { headers: getHeaders() });
      const product = response.data.product;
      setProducts((current) =>
        editingProduct
          ? current.map((item) => item.id === product.id ? product : item)
          : [product, ...current]
      );
      toast.success(editingProduct ? "Miscellaneous product updated." : "Miscellaneous product added.");
      closeForm();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to save miscellaneous product.");
    } finally {
      setSaving(false);
    }
  };

  const deleteProduct = async (product) => {
    if (!window.confirm(`Delete "${product.name}"?`)) return;
    try {
      setDeletingId(product.id);
      await axios.delete(`${API_URL}/${product.id}`, { headers: getHeaders() });
      setProducts((current) => current.filter((item) => item.id !== product.id));
      toast.success("Miscellaneous product deleted.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete miscellaneous product.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <main className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Miscellaneous Products</h1>
          <p className="mt-1 text-sm text-slate-600">Manage extra product listings and their images.</p>
        </div>
        {canCreate && (
          <Button onClick={openCreateForm}>
            <Plus className="mr-2 h-4 w-4" />
            Add Product
          </Button>
        )}
      </header>

      {formOpen && (
        <form onSubmit={saveProduct} className="space-y-5 rounded-xl border bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              {editingProduct ? "Edit Product" : "Add Miscellaneous Product"}
            </h2>
            <Button type="button" variant="ghost" size="icon" onClick={closeForm} aria-label="Close form">
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="misc-product-name">Product name</Label>
              <Input
                id="misc-product-name"
                required
                maxLength={180}
                value={form.name}
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              />
            </div>
            {["price", "mrp", "discountedPrice"].map((field) => (
              <div key={field} className="space-y-2">
                <Label htmlFor={`misc-${field}`}>
                  {field === "price" ? "Product stock" : field === "mrp" ? "MRP" : "Discounted price"}
                </Label>
                <Input
                  id={`misc-${field}`}
                  type="number"
                  min="0"
                  step="0.01"
                  required={field !== "discountedPrice"}
                  disabled={!canManagePrices}
                  value={form[field]}
                  onChange={(event) => setForm((current) => ({ ...current, [field]: event.target.value }))}
                />
              </div>
            ))}
          </div>

          {!canManagePrices && editingProduct && (
            <p className="text-sm text-amber-700">Price changes require the products.price permission.</p>
          )}

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Label>Product images (up to 2)</Label>
                <p className="text-xs text-slate-500">JPG, PNG, WebP or AVIF; max 10 MB each.</p>
              </div>
              <div className="flex gap-2">
                <input
                  ref={uploadInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={addImages}
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={addImages}
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={images.length >= MAX_IMAGES}
                  onClick={() => uploadInputRef.current?.click()}
                >
                  <Upload className="mr-2 h-4 w-4" /> Upload
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={images.length >= MAX_IMAGES}
                  onClick={() => cameraInputRef.current?.click()}
                >
                  <Camera className="mr-2 h-4 w-4" /> Camera
                </Button>
              </div>
            </div>

            {images.length ? (
              <div className="grid grid-cols-2 gap-3 sm:max-w-md">
                {images.map((image) => (
                  <div key={image.url} className="relative overflow-hidden rounded-lg border">
                    <img src={image.url} alt="Product preview" className="aspect-square w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeImage(image)}
                      aria-label="Remove image"
                      className="absolute right-2 top-2 rounded-full bg-white p-1.5 text-slate-700 shadow hover:text-red-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex min-h-24 items-center justify-center rounded-lg border border-dashed text-sm text-slate-500">
                <ImagePlus className="mr-2 h-4 w-4" /> No images selected
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={closeForm} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingProduct ? "Save Changes" : "Add Product"}
            </Button>
          </div>
        </form>
      )}

      {loadError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{loadError}</div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading products...</div>
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-dashed p-12 text-center text-sm text-slate-500">
          No miscellaneous products yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-white">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Product price</th>
                <th className="px-4 py-3">MRP</th>
                <th className="px-4 py-3">Discounted price</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {products.map((product) => (
                <tr key={product.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {product.images?.[0] ? (
                        <img src={product.images[0]} alt="" className="h-12 w-12 rounded-md border object-cover" />
                      ) : (
                        <div className="flex h-12 w-12 items-center justify-center rounded-md bg-slate-100 text-slate-400">
                          <ImagePlus className="h-5 w-5" />
                        </div>
                      )}
                      <div>
                        <p className="font-medium text-slate-900">{product.name}</p>
                        <p className="text-xs text-slate-500">{product.images?.length || 0} image(s)</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">{formatPrice(product.price)}</td>
                  <td className="px-4 py-3">{formatPrice(product.mrp)}</td>
                  <td className="px-4 py-3">{product.discountedPrice ? formatPrice(product.discountedPrice) : "—"}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      {canEdit && (
                        <Button variant="ghost" size="icon" aria-label={`Edit ${product.name}`} onClick={() => openEditForm(product)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                      )}
                      {canDelete && (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${product.name}`}
                          disabled={deletingId === product.id}
                          onClick={() => deleteProduct(product)}
                        >
                          {deletingId === product.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4 text-red-600" />}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

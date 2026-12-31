"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Loader2,
  Search,
  X,
} from "lucide-react";
import axios from "axios";
import ProductTable from "@/app/components/ui/ProductTable";
import ProductForm from "@/app/components/ui/ProductForm";
import DeleteConfirmDialog from "@/app/components/ui/DeleteConfirmDialog";
import TableSkeleton from "@/app/components/ui/TableSkeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/context/AuthProvider";

import {
  getProduct,
  deleteProduct,
  updateProduct,
  createProduct,
  searchProduct,
    updateProductStatus,
} from "@/apiService/productApi.js";
import { getBrands } from "@/apiService/brandApi";

const SEARCH_DEBOUNCE_MS = 400;

function toNumberOrNull(value) {
  if (value === "" || value === null || value === undefined) {
    return null;
  }

  const n = Number(value);

  return Number.isNaN(n) ? null : n;
}

function toNumberOrDefault(value, fallback = 0) {
  if (value === "" || value === null || value === undefined) {
    return fallback;
  }

  const n = Number(value);

  return Number.isNaN(n) ? fallback : n;
}

function toStringOrNull(value) {
  if (value === "" || value === null || value === undefined) {
    return null;
  }

  return String(value);
}

export default function ProductsPage() {
  const { hasPermission } = useAuth();
  const [products, setProducts] = useState([]);
  const [updatingStatusId, setUpdatingStatusId] =
  useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [page, setPage] = useState(1);
  const [limit] = useState(20);

  const [total, setTotal] = useState(0);
  const [count, setCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState(null);

  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false); 
  const searchTimeoutRef = useRef(null);

  // Brand filter: "" = all brands, "none" = products without a brand, else brand id
  const [brands, setBrands] = useState([]);
  const [brandFilter, setBrandFilter] = useState("");

  useEffect(() => {
    let cancelled = false;

    getBrands()
      .then((response) => {
        if (cancelled) return;
        const list = Array.isArray(response?.brands) ? response.brands : [];
        setBrands(
          [...list].sort((a, b) =>
            String(a?.name || "").localeCompare(String(b?.name || ""))
          )
        );
      })
      .catch(() => {
        if (!cancelled) setBrands([]);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleBrandFilterChange = (event) => {
    setBrandFilter(event.target.value);
    setPage(1);
  };


  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(() => {
      const trimmed = searchInput.trim();

      setSearchQuery((prev) => {
        if (prev === trimmed) return prev;
        setPage(1);
        return trimmed;
      });
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchInput]);

  const fetchProducts = useCallback(async () => {
    const isSearch = Boolean(searchQuery);

    try {
      setLoading(true);
      if (isSearch) setSearching(true);
      setError(null);

      const data = isSearch
        ? await searchProduct(searchQuery, page, limit, brandFilter)
        : await getProduct(page, limit, brandFilter);

      if (!data?.success) {
        throw new Error(
          data?.message ||
            (isSearch ? "Failed to search products" : "Failed to load products")
        );
      }

      const productList = Array.isArray(data.products)
        ? data.products
        : [];

      setProducts(productList);

      setCount(Number(data.count) || productList.length);
      setTotal(Number(data.total) || 0);
      setTotalPages(Math.max(Number(data.totalPages) || 1, 1));

      return productList;
    } catch (err) {
      console.error("Failed to fetch products:", err);

      const message =
        err?.response?.data?.message ||
        err?.message ||
        (isSearch ? "Failed to search products" : "Failed to load products");

      setError(message);
      setProducts([]);
      setCount(0);
      setTotal(0);
      setTotalPages(1);

      toast.error(message);
    } finally {
      setLoading(false);
      setSearching(false);
    }
  }, [page, limit, searchQuery, brandFilter]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleProductStatusChange = async (
  product,
  newStatus
) => {
  if (
    !product?.id ||
    product.status === newStatus
  ) {
    return;
  }

  try {
    setUpdatingStatusId(product.id);

    const response =
      await updateProductStatus(product.id, newStatus);

    if (!response?.success) {
      throw new Error(
        response?.message ||
          "Failed to update product status"
      );
    }

    const updatedStatus =
      response?.product?.status ||
      response?.data?.status ||
      newStatus;

    setProducts((previousProducts) =>
      previousProducts.map((item) =>
        item.id === product.id
          ? {
              ...item,
              status: updatedStatus,
            }
          : item
      )
    );

    toast.success(
      `Product marked as ${updatedStatus}`
    );
  } catch (error) {
    console.error(
      "Product status update error:",
      error
    );

    toast.error(
      error?.response?.data?.message ||
        error?.message ||
        "Failed to update product status"
    );
  } finally {
    setUpdatingStatusId(null);
  }
};

  function handleSearchChange(e) {
    setSearchInput(e.target.value);
  }

  function handleSearchKeyDown(e) {
    if (e.key === "Enter") {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }

      const trimmed = searchInput.trim();
      setPage(1);
      setSearchQuery(trimmed);
    }

    if (e.key === "Escape") {
      handleClearSearch();
    }
  }

  function handleClearSearch() {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    setSearchInput("");
    setSearchQuery("");
    setPage(1);
  }

  function handleAddClick() {
    setEditingProduct(null);
    setFormOpen(true);
  }

  async function handleEditClick(product) {
    // Refresh from the server before opening — the in-browser list can be
    // stale (e.g. a variant added directly via the API/DB instead of
    // through this UI) and would otherwise silently shadow real data in
    // the edit form. Fetched first (rather than after opening) so it
    // can't clobber edits the user has already started making.
    const freshList = await fetchProducts();

    const fresh = Array.isArray(freshList)
      ? freshList.find((item) => item.id === product.id)
      : null;

    setEditingProduct(fresh || product);
    setFormOpen(true);
  }

  function handleDelete(product) {
    setProductToDelete(product);
    setDeleteDialogOpen(true);
  }

  async function confirmDelete() {
    if (!productToDelete?.id) {
      toast.error("Invalid product");
      return;
    }

    setDeleting(true);

    try {
      const res = await deleteProduct(productToDelete.id);

      if (!res || res.success !== true) {
        throw new Error(res?.message || "Product deletion failed");
      }

      toast.success("Product deleted successfully!");

      setDeleteDialogOpen(false);
      setProductToDelete(null);

      if (products.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        await fetchProducts();
      }
    } catch (err) {
      console.error("Delete product failed:", err);

      toast.error(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to delete product"
      );
    } finally {
      setDeleting(false);
    }
  }


async function handleSave(product) {
  setSaving(true);

  try {
    const parsedTags = Array.isArray(product.tags)
      ? product.tags
          .map((tag) => {
            if (!tag) {
              return null;
            }

            if (typeof tag === "string") {
              const name = tag.trim();

              if (!name) {
                return null;
              }

              const slug = name
                .toLowerCase()
                .trim()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-+|-+$/g, "");

              return {
                name,
                slug,
              };
            }

            const name = String(
              tag.name || ""
            ).trim();

            const slug = String(
              tag.slug || ""
            )
              .toLowerCase()
              .trim()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-+|-+$/g, "");

            if (!name) {
              return null;
            }

            return {
              ...(tag.id
                ? {
                    id: Number(tag.id),
                  }
                : {}),

              name,
              slug,

              ...(tag.createdAt
                ? {
                    createdAt: tag.createdAt,
                  }
                : {}),
            };
          })
          .filter(Boolean)
      : [];

    const normalizedProduct = {
      ...product,

      categoryId: toNumberOrNull(
        product.categoryId
      ),

      brandId: toNumberOrNull(
        product.brandId
      ),

      isFeatured:
        product.isFeatured === true ||
        product.isFeatured === "true",

      taxRate:
        product.taxRate === "" ||
        product.taxRate === null ||
        product.taxRate === undefined
          ? "0"
          : String(product.taxRate),

      length: toStringOrNull(
        product.length
      ),

      height: toStringOrNull(
        product.height
      ),

      weight: toStringOrNull(
        product.weight
      ),
      tags: parsedTags,

      faqs: Array.isArray(product.faqs)
        ? product.faqs
            .map((faq) => ({
              ...(faq?.id
                ? {
                    id: Number(faq.id),
                  }
                : {}),

              question: String(
                faq?.question || ""
              ).trim(),

              answer: String(
                faq?.answer || ""
              ).trim(),
            }))
            .filter(
              (faq) =>
                faq.question ||
                faq.answer
            )
        : [],

      variants: Array.isArray(
        product.variants
      )
        ? product.variants.map(
            (variant) => ({
              ...variant,

              price: toNumberOrDefault(
                variant.price,
                0
              ),

              discountedPrice:
                toNumberOrNull(
                  variant.discountedPrice
                ),

              stockQuantity:
                toNumberOrDefault(
                  variant.stockQuantity,
                  0
                ),

              length: toStringOrNull(
                variant.length
              ),

              height: toStringOrNull(
                variant.height
              ),

              breadth: toStringOrNull(
                variant.breadth
              ),

              weight: toStringOrNull(
                variant.weight
              ),
            })
          )
        : [],
    };

    if (product?.id) {
      const res = await updateProduct(
        product.id,
        normalizedProduct
      );

      if (!res || res.success !== true) {
        throw new Error(
          res?.message ||
            "Product update failed"
        );
      }

      const updated =
        res.product ||
        res.data ||
        normalizedProduct;

      setProducts((prev) =>
        prev.map((item) =>
          item.id === product.id
            ? {
                ...item,
                ...updated,
              }
            : item
        )
      );

   await fetchProducts();

toast.success(
  "Product updated successfully!"
);

setFormOpen(false);
setEditingProduct(null);

return;
    }

    const res = await createProduct(
      normalizedProduct
    );

    if (!res || res.success !== true) {
      throw new Error(
        res?.message ||
          "Product creation failed"
      );
    }

    toast.success(
      "Product created successfully!"
    );

    setFormOpen(false);
    setEditingProduct(null);

    setPage(1);

    if (page === 1) {
      await fetchProducts();
    }
  } catch (err) {
    const rawMessage =
      err?.response?.data?.message ||
      err?.message ||
      "";

    // DB unique constraint (Prisma P2002) -> friendly message.
    // e.g. "Unique constraint failed on the constraint: `Product_slug_key`"
    let friendlyMessage = null;

    if (/unique constraint/i.test(rawMessage)) {
      if (/slug/i.test(rawMessage)) {
        friendlyMessage =
          "A product with this slug already exists. Please change the product name or slug.";
      } else if (/sku/i.test(rawMessage)) {
        friendlyMessage =
          "This SKU already exists. Please use a different SKU.";
      } else {
        friendlyMessage =
          "A product with these details already exists.";
      }
    }

    // Expected validation errors only get a warning (console.error
    // triggers the Next.js dev error overlay).
    if (friendlyMessage) {
      console.warn("Save product failed:", rawMessage);
    } else {
      console.error("Save product failed:", err);
    }

    toast.error(
      friendlyMessage ||
        rawMessage ||
        `Failed to ${
          product?.id
            ? "update"
            : "create"
        } product`
    );
  } finally {
    setSaving(false);
  }
}



  function goToPage(newPage) {
    if (newPage < 1 || newPage > totalPages || newPage === page) {
      return;
    }

    setPage(newPage);
  }

  function getPageNumbers() {
    const pages = [];

    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }

      return pages;
    }

    pages.push(1);

    if (page > 4) {
      pages.push("...");
    }

    const start = Math.max(2, page - 1);
    const end = Math.min(totalPages - 1, page + 1);

    for (let i = start; i <= end; i++) {
      pages.push(i);
    }

    if (page < totalPages - 3) {
      pages.push("...");
    }

    pages.push(totalPages);

    return pages;
  }

  const startItem = total === 0 ? 0 : (page - 1) * limit + 1;
  const endItem = total === 0 ? 0 : Math.min(page * limit, total);

  const isSearchActive = Boolean(searchQuery);
  const isFilterActive = isSearchActive || Boolean(brandFilter);
  const selectedBrandName =
    brandFilter === "none"
      ? "No Brand"
      : brands.find((brand) => String(brand.id) === String(brandFilter))?.name || "";

  if (loading && products.length === 0 && !isFilterActive) {
    return (
      <div className="w-full space-y-4 sm:space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-8 w-44" />
            <Skeleton className="h-4 w-64" />
          </div>

          <Skeleton className="h-10 w-full rounded-md sm:w-36" />
        </div>

        <TableSkeleton rows={6} columns={7} />
      </div>
    );
  }

  if (error && products.length === 0 && !isFilterActive) {
    return (
      <div className="w-full space-y-4">
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-600">
          Failed to load products: {error}
        </div>

        <Button onClick={fetchProducts} variant="outline">
          Try Again
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4 sm:space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold sm:text-2xl">Products</h1>

          <p className="mt-1 text-sm text-muted-foreground">
            {total} product{total === 1 ? "" : "s"} in your catalog.
          </p>
        </div>

        {hasPermission("products.create") && <Button
          onClick={handleAddClick}
          className="w-full sm:w-auto"
          disabled={saving}
        >
          <Plus size={16} className="mr-1" />
          Add Product
        </Button>}
      </div>


      <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center">
      <div className="relative w-full sm:max-w-sm">
        <Search
          size={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        />

        <Input
          value={searchInput}
          onChange={handleSearchChange}
          onKeyDown={handleSearchKeyDown}
          placeholder="Search products..."
          className="pl-9 pr-9"
          aria-label="Search products"
        />

        {searching && !searchInput.length === false && searching ? (
          <Loader2
            size={16}
            className="absolute right-9 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground"
          />
        ) : null}

        {searchInput.length > 0 && (
          <button
            type="button"
            onClick={handleClearSearch}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-sm text-muted-foreground hover:text-foreground"
            aria-label="Clear search"
          >
            <X size={16} />
          </button>
        )}
      </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <select
            value={brandFilter}
            onChange={handleBrandFilterChange}
            aria-label="Filter by brand"
            className="h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-56"
          >
            <option value="">All brands</option>
            <option value="none">No brand</option>
            {brands.map((brand) => (
              <option key={brand.id} value={String(brand.id)}>
                {brand.name}
              </option>
            ))}
          </select>

          {brandFilter && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setBrandFilter("");
                setPage(1);
              }}
            >
              <X size={14} className="mr-1" />
              Clear
            </Button>
          )}
        </div>
      </div>

      {products.length === 0 ? (
        <div className="w-full rounded-lg border bg-white p-10 text-center text-sm text-muted-foreground">
          {isSearchActive ? (
            <>
              No products found for{" "}
              <span className="font-medium text-foreground">
                &ldquo;{searchQuery}&rdquo;
              </span>
              {selectedBrandName ? <> in {selectedBrandName}</> : null}
              . Try a different search term.
            </>
          ) : brandFilter ? (
            <>
              No products found for brand{" "}
              <span className="font-medium text-foreground">
                {selectedBrandName || "selected"}
              </span>
              .
            </>
          ) : (
            <>No products yet. Click "Add Product" to create your first one.</>
          )}
        </div>
      ) : (
        <>
          <div className="relative w-full overflow-hidden rounded-lg border bg-white">
            {loading && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/70 backdrop-blur-[1px]">
                <div className="flex items-center gap-2 rounded-lg border bg-white px-4 py-2 text-sm shadow-sm">
                  <Loader2 size={17} className="animate-spin" />
                  Loading...
                </div>
              </div>
            )}

<ProductTable
  products={products}
  onEdit={handleEditClick}
  onDelete={handleDelete}
  onStatusChange={handleProductStatusChange}
  updatingStatusId={updatingStatusId}
/>
          </div>

          <div className="flex flex-col gap-4 rounded-lg border bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="text-sm text-muted-foreground">
              Showing{" "}
              <span className="font-medium text-foreground">
                {startItem}
              </span>{" "}
              to{" "}
              <span className="font-medium text-foreground">{endItem}</span>{" "}
              of{" "}
              <span className="font-medium text-foreground">{total}</span>{" "}
              products
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1">
              <Button
                variant="outline"
                size="icon"
                onClick={() => goToPage(1)}
                disabled={page === 1 || loading}
                title="First page"
              >
                <ChevronsLeft size={16} />
              </Button>

              <Button
                variant="outline"
                size="icon"
                onClick={() => goToPage(page - 1)}
                disabled={page === 1 || loading}
                title="Previous page"
              >
                <ChevronLeft size={16} />
              </Button>

              <div className="flex items-center gap-1">
                {getPageNumbers().map((pageNumber, index) => {
                  if (pageNumber === "...") {
                    return (
                      <span
                        key={`dots-${index}`}
                        className="flex h-9 w-9 items-center justify-center text-sm text-muted-foreground"
                      >
                        ...
                      </span>
                    );
                  }

                  return (
                    <Button
                      key={pageNumber}
                      variant={pageNumber === page ? "default" : "outline"}
                      size="icon"
                      onClick={() => goToPage(pageNumber)}
                      disabled={loading}
                      className="h-9 w-9"
                    >
                      {pageNumber}
                    </Button>
                  );
                })}
              </div>

              <Button
                variant="outline"
                size="icon"
                onClick={() => goToPage(page + 1)}
                disabled={page === totalPages || loading}
                title="Next page"
              >
                <ChevronRight size={16} />
              </Button>

              <Button
                variant="outline"
                size="icon"
                onClick={() => goToPage(totalPages)}
                disabled={page === totalPages || loading}
                title="Last page"
              >
                <ChevronsRight size={16} />
              </Button>
            </div>

            <div className="text-center text-sm text-muted-foreground lg:text-right">
              Page <span className="font-medium text-foreground">{page}</span>{" "}
              of{" "}
              <span className="font-medium text-foreground">{totalPages}</span>
            </div>
          </div>
        </>
      )}

      <ProductForm
        open={formOpen}
        onOpenChange={setFormOpen}
        product={editingProduct}
        onSave={handleSave}
        saving={saving}
      />

      <DeleteConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Delete Product"
        description={
          productToDelete
            ? `Are you sure you want to delete "${productToDelete.name}"? This action cannot be undone.`
            : ""
        }
        onConfirm={confirmDelete}
        loading={deleting}
      />
    </div>
  );
}
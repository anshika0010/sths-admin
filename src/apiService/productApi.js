import axios from "axios";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

function getAuthHeaders() {
    const token =
        typeof window !== "undefined"
            ? sessionStorage.getItem("shaktitools_admin_token")
            : null;

    return token
        ? {
            Authorization: `Bearer ${token}`,
        }
        : {};
}

function toInteger(value) {
    const parsed = parseInt(value, 10);
    return Number.isNaN(parsed) ? null : parsed;
}

function getErrorResponse(
    error,
    defaultMessage
) {
    if (error?.response) {
        // 4xx (validation / duplicate) are expected -> warn only, so the
        // Next.js dev error overlay doesn't pop up for them.
        const log =
            error.response.status < 500
                ? console.warn
                : console.error;

        log(
            "HTTP Status:",
            error.response.status
        );

        log(
            "Server Response:",
            error.response.data
        );

        let message = defaultMessage;

        if (
            typeof error.response.data ===
            "string"
        ) {
            const text =
                error.response.data;

            const match = text.match(
                /<pre>(.*?)<\/pre>/s
            );

            message =
                match?.[1] ||
                text ||
                defaultMessage;
        } else if (
            error.response.data?.message
        ) {
            message =
                error.response.data.message;
        }

        return {
            success: false,
            message,
            status: error.response.status,
            error: error.response.data,
        };
    }

    if (error?.request) {
        console.error(
            "No response received from server."
        );

        return {
            success: false,
            message:
                "No response received from server.",
        };
    }

    console.error(
        "Request error:",
        error?.message
    );

    return {
        success: false,
        message:
            error?.message ||
            defaultMessage,
    };
}

export const createProductFormData = (productData) => {
    const formData = new FormData();
    const {
        id,
        categoryId,
        featuredimg,
        images,
        variants,
        faqs,
        howToUse,
        keyBenefits,
        safetyInformation,
        whatToAvoid,
        whoShouldUse,
        whychooseus,
        tags,
        seo,
        isFeatured,
        brandId,
        ...rest
    } = productData;

    Object.entries(rest).forEach(([key, value]) => {
        if (value === null || value === undefined) return;
        formData.append(key, value);
    });

    if (categoryId !== null && categoryId !== undefined) {
        formData.append("category", categoryId);
    }

    formData.append("isFeatured", JSON.stringify(isFeatured));
    // FormData turns null into the string "null", which the backend treats as a
    // real brand id. Send an empty string for "No Brand" so it is falsy server-side.
    const parsedBrandId = toInteger(brandId);
    formData.append("brandId", parsedBrandId === null ? "" : parsedBrandId);

    if (seo) {
        formData.append("seo", JSON.stringify(seo));
    }

    const jsonArrayFields = {
        faqs, howToUse, keyBenefits, safetyInformation,
        whatToAvoid, whoShouldUse, whychooseus, tags,
    };

    Object.entries(jsonArrayFields).forEach(([key, value]) => {
        if (value !== undefined) {
            formData.append(key, JSON.stringify(value ?? []));
        }
    });

    if (variants !== undefined) {
        const variantImageIndexes = [];

        const cleanedVariants = (variants ?? []).map((variant, index) => {
            const { imageFile, ...rest } = variant || {};

            if (imageFile instanceof File) {
                formData.append("variantImages", imageFile);
                variantImageIndexes.push(index);
            }

            return rest;
        });

        formData.append("variants", JSON.stringify(cleanedVariants));

        formData.append("variantImageIndexes", JSON.stringify(variantImageIndexes));
    }

    if (featuredimg instanceof File) {
        formData.append("featuredimg", featuredimg);
    } else if (featuredimg) {
        formData.append("featuredimg", featuredimg);
    }

    if (Array.isArray(images)) {
        const imagesLayout = images.map((img) => {
            const file = img instanceof File ? img : img?.file;

            if (file instanceof File) {
                formData.append("images", file);
                return null;
            }

            return typeof img === "string" ? img : img?.url || null;
        });

        formData.append("imagesLayout", JSON.stringify(imagesLayout));
    }

    return formData;
};

// brandId: optional — a brand id, or "none" for products without a brand
export const getProduct = async (page, limit, brandId) => {
    try {
        const brandQuery = brandId
            ? `&brandId=${encodeURIComponent(brandId)}`
            : "";
        const response = await axios.get(
            `${API_URL}dashboard/all?page=${page}&limit=${limit}${brandQuery}`,
            {
                headers: {
                    ...getAuthHeaders(),
                    Accept:
                        "application/json",
                },
            }
        );

        console.log(response.data)

        return response.data;
    } catch (error) {
        console.error(
            "Get products failed:",
            error
        );

        return getErrorResponse(
            error,
            "Failed to load products"
        );
    }
};

export const deleteProduct = async (id) => {
    try {
        const productId = toInteger(id);

        if (productId === null) {
            return {
                success: false,
                message:
                    "Invalid product ID",
            };
        }

        const response =
            await axios.delete(
                `${API_URL}${productId}`,
                {
                    headers: {
                        ...getAuthHeaders(),
                        Accept:
                            "application/json",
                    },
                }
            );

        return response.data;
    } catch (error) {
        console.error(
            "Delete product failed:",
            error
        );

        return getErrorResponse(
            error,
            "Failed to delete product"
        );
    }
};

export const updateProduct = async (
id,
    productData
) => {
    try {
        const productId = toInteger(id);

        if (productId === null) {
            return {
                success: false,
                message:
                    "Invalid product ID",
            };
        }

        const formData =
            createProductFormData(
                productData
            );

        console.log(productData)

        const response =
            await axios.put(
                `${API_URL}${productId}`,
                formData,
                {
                    headers: {
                        ...getAuthHeaders(),
                        Accept:
                            "application/json",
                    },
                }
            );

        return response.data;
    } catch (error) {

        return getErrorResponse(
            error,
            "Product update failed"
        );
    }
};

export const createProduct = async (
    productData
) => {
    try {
        const formData =
            createProductFormData(
                productData
            );

        const response =
            await axios.post(
                API_URL,
                formData,
                {
                    headers: {
                        ...getAuthHeaders(),
                        Accept:
                            "application/json",
                    },
                }
            );

        return response.data;
    } catch (error) {

        return getErrorResponse(
            error,
            "Product creation failed"
        );
    }
};

export const searchProduct = async (product, page = 1, limit = 20, brandId) => {
    try {
        const brandQuery = brandId
            ? `&brandId=${encodeURIComponent(brandId)}`
            : "";
        const response = await axios.get(
            `${API_URL}search?q=${encodeURIComponent(product)}&all=true&page=${page}&limit=${limit}${brandQuery}`,
            {
                headers: {
                    ...getAuthHeaders(),
                    Accept: "application/json",
                },
            }
        );

        return response.data;
    } catch (error) {
        console.error("Search products failed:", error);
        return getErrorResponse(error, "Failed to load products");
    }
};

export const updateProductStatus = async (
    productId,
    status
) => {
    const statusUrl =
        `${API_URL}${productId}/status`;

    try {
        const response = await axios.patch(
            statusUrl,
            { status },
            {
                headers: getAuthHeaders(),
            }
        );

        return response.data;
    } catch (error) {
        console.error(
            "Update product status failed:",
            error
        );

        return getErrorResponse(
            error,
            "Failed to update product status"
        );
    }
};

export const addReview = async (productReview) => {
    try {
        const response = await axios.post(
            `${process.env.NEXT_PUBLIC_API_BASE}/api/reviews/dashboard/add`,
            productReview,
            {
                headers: getAuthHeaders(),
            }
        );

        return response.data;
    }
    catch (err) {
        console.error(
            "Update product status failed:",
            err
        );

        return getErrorResponse(
            err,
            "Failed to update product status"
        );
    }
}
// Check whether a SKU is already used by another product (exact match,
// case-insensitive) via GET /api/products/check-sku.
// Returns { exists: boolean, product?: object }. On network/server failure
// returns { exists: false, error } so the form isn't blocked — the DB unique
// constraint is still the final safety net.
export const checkSkuExists = async (sku, excludeId) => {
    const value = String(sku || "").trim();

    if (!value) {
        return { exists: false };
    }

    try {
        const params = new URLSearchParams({ sku: value });

        if (excludeId !== undefined && excludeId !== null && excludeId !== "") {
            params.set("excludeId", String(excludeId));
        }

        const response = await axios.get(
            `${API_URL}check-sku?${params.toString()}`,
            {
                headers: {
                    ...getAuthHeaders(),
                    Accept: "application/json",
                },
            }
        );

        return response.data?.exists
            ? { exists: true, product: response.data.product }
            : { exists: false };
    } catch (error) {
        // warn (not error) so the Next.js dev overlay doesn't pop up
        console.warn(
            "SKU check failed, skipping:",
            error?.response?.status,
            error?.response?.data?.message || error?.message
        );
        return { exists: false, error };
    }
};

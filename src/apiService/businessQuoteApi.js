import axios from "axios";

// Some env files carry a trailing slash on the base URL; strip it so paths don't become "//api".
const API_URL = (process.env.NEXT_PUBLIC_BASE_URL || "").replace(/\/+$/, "");

// Read the token on every call: it can change after login, and sessionStorage
// isn't available when the module is first evaluated on the server.
const authHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${
        typeof window !== "undefined" ? sessionStorage.getItem("shaktitools_admin_token") : ""
    }`,
});

const handleError = (err, fallback) => {
    if (err.response) {
        console.error("Server Error:", err.response.status, err.response.data);
        return err.response.data || { success: false, message: fallback };
    }

    console.error("Request error:", err.message);
    return { success: false, message: err.message || fallback };
};

export const QUOTE_STATUSES = ["new", "contacted", "quoted", "closed"];

export const getBusinessQuotes = async ({ page = 1, limit = 20, status = "", search = "" } = {}) => {
    try {
        const params = { page, limit };
        if (status) params.status = status;
        if (search?.trim()) params.search = search.trim();

        const response = await axios.get(`${API_URL}/api/business-quote/dashboard/all`, {
            params,
            headers: authHeaders(),
        });

        return response.data;
    } catch (err) {
        return handleError(err, "Failed to load quote requests");
    }
};

export const getBusinessQuoteById = async (id) => {
    try {
        const response = await axios.get(`${API_URL}/api/business-quote/${id}`, {
            headers: authHeaders(),
        });

        return response.data;
    } catch (err) {
        return handleError(err, "Failed to load quote request");
    }
};

export const updateBusinessQuoteStatus = async (id, status) => {
    try {
        const response = await axios.patch(
            `${API_URL}/api/business-quote/${id}/status`,
            { status },
            { headers: authHeaders() }
        );

        return response.data;
    } catch (err) {
        return handleError(err, "Failed to update status");
    }
};

export const deleteBusinessQuote = async (id) => {
    try {
        const response = await axios.delete(`${API_URL}/api/business-quote/${id}`, {
            headers: authHeaders(),
        });

        return response.data;
    } catch (err) {
        return handleError(err, "Failed to delete quote request");
    }
};

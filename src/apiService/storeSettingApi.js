import axios from "axios";

// Some env files carry a trailing slash on the base URL; strip it so paths don't become "//api".
const API_URL = (process.env.NEXT_PUBLIC_BASE_URL || "").replace(/\/+$/, "");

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

export const getStoreSettings = async () => {
    try {
        const response = await axios.get(`${API_URL}/api/settings`);
        return response.data;
    } catch (err) {
        return handleError(err, "Failed to load store settings");
    }
};

export const updateStoreSettings = async (settings) => {
    try {
        const response = await axios.put(`${API_URL}/api/settings`, settings, {
            headers: authHeaders(),
        });
        return response.data;
    } catch (err) {
        return handleError(err, "Failed to save store settings");
    }
};

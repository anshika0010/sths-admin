import axios from "axios";

export const getContacts = async () => {
    try {
        const response = await axios.get(
            `${process.env.NEXT_PUBLIC_BASE_URL}/api/contact/dashboard/all`,
            {
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${sessionStorage.getItem("shaktitools_admin_token")}`
                }
            }
        );

        return response.data
    }
    catch (err) {
        if (err.response) {
            console.error("Server Error:", err.response.status);
            console.error("Response:", err.response.data);

            return err.response?.data;
        }

        console.error("Request error:", err.message);
        return null;
    }
}

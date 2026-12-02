import axios from "axios";

const api = axios.create({
  withCredentials: true,
});

let isRefreshing = false;
let failedQueue = [];
let onAuthLogout = null;

// Register the React logout handler.
export const setAuthLogoutHandler = (handler) => {
  onAuthLogout = handler;
};

const processQueue = (error, token = null) => {
  failedQueue.forEach((promise) => {
    if (error) {
      promise.reject(error);
    } else {
      promise.resolve(token);
    }
  });

  failedQueue = [];
};

const getResponseMessage = (data) => {
  if (typeof data === "string" && data.trim()) return data;

  if (typeof data?.message === "string" && data.message.trim()) {
    return data.message;
  }

  if (typeof data?.error === "string" && data.error.trim()) {
    return data.error;
  }

  return null;
};

// Attach access token to requests.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => {
    const result = response.data;
    const method = response.config.method?.toLowerCase();

    if (method === "get") return response;

    if (result?.success === true) {
      window.dispatchEvent(
        new CustomEvent("app-toast", {
          detail: {
            type: "success",
            message: result.message || "Operation successful",
          },
        })
      );
    } else if (result?.success === false) {
      window.dispatchEvent(
        new CustomEvent("app-toast", {
          detail: {
            type: "error",
            message: getResponseMessage(result) || "Request failed.",
          },
        })
      );
    }

    return response;
  },

  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes("/api/v1/auth/")
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshUrl = `${
          import.meta.env.VITE_API_BASE_URL
        }/api/v1/auth/refresh`;

        const refreshResponse = await axios.post(
          refreshUrl,
          {},
          { withCredentials: true }
        );

        const newToken = refreshResponse.data.data.token;

        if (!newToken) {
          throw new Error("New access token was not received.");
        }

        localStorage.setItem("token", newToken);

        processQueue(null, newToken);

        originalRequest.headers.Authorization = `Bearer ${newToken}`;

        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);

        localStorage.removeItem("token");
        localStorage.removeItem("user");

        if (onAuthLogout) {
          onAuthLogout();
        }

        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    const message =
      getResponseMessage(error.response?.data) ||
      error.message ||
      "Request failed. Please try again.";

    window.dispatchEvent(
      new CustomEvent("app-toast", {
        detail: {
          type: "error",
          message,
        },
      })
    );

    return Promise.reject(error);
  }
);

export default api;
import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import App from "./App";
import LoadingSpinner from "@/components/LoadingSpinner";
import RouteErrorBoundary from "@/components/RouteErrorBoundary";
import { shouldRetryQuery } from "@/lib/query-policy";
import { useAuthStore } from "@/lib/auth-store";
import { initializeTheme } from "@/lib/theme";
import "@/lib/i18n";
import "./styles/globals.css";

// Hydrate auth state from localStorage before first render
useAuthStore.getState().loadFromStorage();
initializeTheme();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      retry: shouldRetryQuery,
    },
  },
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <RouteErrorBoundary resetKey="app">
          <React.Suspense fallback={<LoadingSpinner />}>
            <App />
          </React.Suspense>
        </RouteErrorBoundary>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              borderRadius: "8px",
              background: "#333",
              color: "#fff",
            },
          }}
        />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

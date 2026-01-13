import { renderLogin } from "./login.js";
import { renderRegister } from "./register.js";
import { renderDashboard } from "./dashboard.js";
import { renderProfile } from "./profile.js";
import { renderError, renderNotFound } from "./errorPages.js";

const app = document.getElementById("app");

const originalFetch = window.fetch.bind(window);
window.fetch = (input, init = {}) => {
  const url = typeof input === "string" ? input : input.url;
  const isApi =
    url.startsWith("/api/") || url.startsWith(window.location.origin + "/api/");
  if (!isApi) return originalFetch(input, init);

  const token = localStorage.getItem("session_token");
  const headers = new Headers(
    init.headers || (input instanceof Request ? input.headers : undefined)
  );
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (init.credentials == null) {
    init.credentials = "include";
  }

  if (input instanceof Request) {
    const request = new Request(input, { ...init, headers });
    return originalFetch(request);
  }
  return originalFetch(input, { ...init, headers });
};

/**
 * SPA navigation
 * page: string (login, register, dashboard, profile, error, 404)
 * state: optional data (used for error pages)
 * push: whether to push to browser history
 */
export function navigate(page, state = null, push = true) {
  app.innerHTML = "";

  // update URL + history
  if (push) {
    history.pushState({ page, state }, "", "/" + page);
  }

  if (page === "login") return renderLogin(app, navigate);
  if (page === "register") return renderRegister(app, navigate);
  if (page === "dashboard") return renderDashboard(app, navigate);
  if (page === "profile") return renderProfile(app, navigate);

  // error routes
  if (page === "error") return renderError(app, navigate, state);
  if (page === "404") return renderNotFound(app, navigate);

  // unknown route
  return renderNotFound(app, navigate);
}

/**
 * Restore page on refresh
 */
async function start() {
  const path =
    window.location.pathname.replace("/", "") || "login";
  console.log("path:",path);
  
  try {
    const res = await fetch("/api/me", { credentials: "include" });
  
    // not logged in → force login for protected pages
    if (!res.ok && path !== "login" && path !== "register") {
      const hasToken = !!localStorage.getItem("session_token");
      if (hasToken) {
        navigate(
          "error",
          {
            code: 409,
            title: "Session ended",
            message: "You logged in on another browser. Please login again.",
          },
          false
        );
      } else {
        navigate("login", null, false);
      }
      return;
    }

    // restore the same page
    navigate(path, null, false);
  } catch {
    navigate("login", null, false);
  }
}

/**
 * Handle browser back / forward buttons
 */
window.addEventListener("popstate", (e) => {
  const page =
    e.state?.page ||
    window.location.pathname.replace("/", "") ||
    "login";

  navigate(page, e.state?.state || null, false);
});

start();

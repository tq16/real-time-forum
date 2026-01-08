import { renderLogin } from "./login.js";
import { renderRegister } from "./register.js";
import { renderDashboard } from "./dashboard.js";
// import { renderCreatePost } from "./createPost.js";
import { renderProfile } from "./profile.js"; // 🖕

const app = document.getElementById("app");

export function navigate(page) {
  app.innerHTML = "";

  if (page === "login") return renderLogin(app, navigate);
  if (page === "register") return renderRegister(app, navigate);
  if (page === "dashboard") return renderDashboard(app, navigate);
  // createPost is shown as an in-dashboard modal; remove full-page route
  if (page === "profile") return renderProfile(app, navigate);

  return renderLogin(app, navigate);
}

// ✅ Start app: decide where to go by checking session
async function start() {
  try {
    const res = await fetch("/api/me");
    if (res.ok) {
      navigate("dashboard");
    } else {
      navigate("login");
    }
  } catch {
    navigate("login");
  }
}

start();

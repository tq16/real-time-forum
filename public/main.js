import { renderLogin } from "./login.js";
import { renderRegister } from "./register.js";
import { renderDashboard } from "./dashboard.js";

const app = document.getElementById("app");

export function navigate(page) {
  app.innerHTML = "";

  if (page === "login") return renderLogin(app, navigate);
  if (page === "register") return renderRegister(app, navigate);
  if (page === "dashboard") return renderDashboard(app , navigate);
  if (page == "profile") return renderProfile(app, navigate);

  return renderLogin(app, navigate);
}

// ✅ Start app: decide where to go by checking session
//when you refresh it will appear this 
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

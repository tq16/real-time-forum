import { renderLogin } from "./login.js";
import { renderRegister } from "./register.js";
import { renderDashboard } from "./dashboard.js";

const app = document.getElementById("app");

export function navigate(page) {
  app.innerHTML = "";

  if (page === "login") return renderLogin(app, navigate);
  if (page === "register") return renderRegister(app, navigate);
  if (page === "dashboard") return renderDashboard(app, navigate);

  // default fallback
  renderLogin(app, navigate);
}

console.log("GO TO DASHBOARD NOW");
navigate("dashboard");

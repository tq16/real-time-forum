import { renderLogin } from "./login.js";
import { renderRegister } from "./register.js";
import { renderDashboard } from "./dashboard.js";
import { renderCreatePost } from "./createPost.js";
import { renderProfile } from "./profile.js"; // 🖕

const app = document.getElementById("app");

export function navigate(page) {
  app.innerHTML = "";

  if (page === "login") return renderLogin(app, navigate);
  if (page === "register") return renderRegister(app, navigate);
<<<<<<< HEAD
  if (page === "dashboard") return renderDashboard(app, navigate);
  if (page === "createPost") return renderCreatePost(app, navigate);
  if (page === "profile") return renderProfile(app, navigate);
=======
  if (page === "dashboard") return renderDashboard(app , navigate);
  if (page == "profile") return renderProfile(app, navigate);
>>>>>>> ec68119d26082d1571fc3eb73e6b6c0f561235cd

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

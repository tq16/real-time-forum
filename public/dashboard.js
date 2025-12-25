export async function renderDashboard(app, navigate) {
  app.innerHTML = "";

  const title = document.createElement("h1");
  title.textContent = "Dashboard";

  const info = document.createElement("div");
  info.textContent = "Loading user...";

  const logoutBtn = document.createElement("button");
  logoutBtn.textContent = "Logout";
  logoutBtn.type = "button"; // IMPORTANT

  // ✅ Attach logout handler immediately (before await)
  logoutBtn.addEventListener("click", async (e) => {
    e.preventDefault();

    // Switch UI instantly
    navigate("login");

    // Then call backend logout
    try {
      await fetch("/api/logout", { method: "POST" });
    } catch (err) {
      console.error("Logout failed:", err);
    }
  });

  app.append(title, info, logoutBtn);

  // ✅ Now do /api/me (after handler is attached)
  try {
    const res = await fetch("/api/me");
    const data = await res.json();

    if (!res.ok) {
      info.textContent = data.message || "Not logged in";
      setTimeout(() => navigate("login"), 300);
      return;
    }

    info.textContent = `Logged in as ${data.nickname}`;
  } catch {
    info.textContent = "Server error while loading user.";
    setTimeout(() => navigate("login"), 300);
  }
}

export async function renderDashboard(app, navigate) {
  app.innerHTML = "";

  const topBar = document.createElement("div");
  topBar.className = "topbar";

  const title = document.createElement("h1");
  title.textContent = "Dashboard";
  title.id = "title";

  const info = document.createElement("div");
  info.textContent = "Loading user...";
  info.id = "info";

  const logoutBtn = document.createElement("button");
  logoutBtn.textContent = "Logout";
  logoutBtn.type = "button"; // IMPORTANT
  logoutBtn.id = "logoutBtn";

  const profileBtn = document.createElement("button");
  profileBtn.textContent = "Profile";
  profileBtn.type = "button";
  profileBtn.id = "profileBtn";

  topBar.appendChild(info);
  topBar.appendChild(title);
  topBar.appendChild(profileBtn);
  topBar.appendChild(logoutBtn);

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

  app.append(topBar);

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

  const postsGrid = document.createElement("div");
  postsGrid.className = "posts-grid card";
  postsGrid.textContent = "POSTS";

  const users = document.createElement("div");
  users.className = "sidebar-card";
  users.textContent = "USERS";

  const layout = document.createElement("div");
  layout.className = "dashboard-layout";
  layout.appendChild(users);
  layout.appendChild(postsGrid);

  app.appendChild(layout);
}

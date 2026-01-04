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

<<<<<<< HEAD
  const createPostBtn = document.createElement("button"); // ✅ go to create post page
  createPostBtn.textContent = "Create Post";
  createPostBtn.type = "button";
  createPostBtn.id = "createPostBtn";

  createPostBtn.addEventListener("click", () => {
    navigate("createPost");
  });

  topBar.appendChild(info);
  topBar.appendChild(title);
  topBar.appendChild(profileBtn);
  topBar.appendChild(createPostBtn);
=======
  topBar.appendChild(info);
  topBar.appendChild(title);
  topBar.appendChild(profileBtn);
>>>>>>> ec68119d26082d1571fc3eb73e6b6c0f561235cd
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
<<<<<<< HEAD
  // ❌ (changed) was "POSTS" text only
  // ✅ (new) we will render a list of posts inside it
  postsGrid.textContent = "";

  // ✅ (new) A title inside the posts card
  const postsTitle = document.createElement("h2");
  postsTitle.textContent = "POSTS";

  // ✅ (new) This is where posts will be added (DOM container)
  const postsList = document.createElement("div");
  postsList.className = "post-list";
  postsList.id = "postsList";

  // ✅ (new) small status text: shows loading / ws connected / errors
  const postsStatus = document.createElement("div");
  postsStatus.className = "muted-sm";
  postsStatus.textContent = "Loading posts...";

  // ✅ (new) build postsGrid properly
  postsGrid.appendChild(postsTitle);
  postsGrid.appendChild(postsStatus);
  postsGrid.appendChild(postsList);
=======
  postsGrid.textContent = "POSTS";
>>>>>>> ec68119d26082d1571fc3eb73e6b6c0f561235cd

  const users = document.createElement("div");
  users.className = "sidebar-card";
  users.textContent = "USERS";

  const layout = document.createElement("div");
  layout.className = "dashboard-layout";
  layout.appendChild(users);
  layout.appendChild(postsGrid);

  app.appendChild(layout);
<<<<<<< HEAD

  // =========================
  // ✅ (new) helper: render 1 post
  // =========================
  function renderPost(p) {
    const item = document.createElement("div");
    item.className = "post-item";

    // Minimal display using your backend fields:
    // GET /api/posts returns: nickname, category, title, content, createdAt
    item.innerHTML = `
      <div style="flex:1">
        <div class="row" style="justify-content:space-between;">
          <div>
            <span class="badge">${p.category}</span>
            <span class="muted-sm">by <b>${p.nickname}</b></span>
          </div>
          <div class="muted-sm">${p.createdAt || ""}</div>
        </div>
        <h3 style="margin:10px 0 6px 0;">${p.title}</h3>
        <div class="muted">${p.content}</div>
      </div>
    `;
    return item;
  }

  // =========================
  // ✅ (new) 1) LOAD OLD POSTS (from DB)
  // =========================
  try {
    const res = await fetch("/api/posts"); // ✅ your GET handler exists
    const data = await res.json();

    if (!res.ok || !data.ok) {
      postsStatus.textContent = "Could not load posts";
    } else {
      postsList.innerHTML = ""; // clear
      data.posts.forEach((p) => postsList.appendChild(renderPost(p)));
      postsStatus.textContent = `Loaded ${data.posts.length} posts`;
    }
  } catch {
    postsStatus.textContent = "Server error while loading posts";
  }

  // =========================
  // ✅ (new) 2) WEBSOCKET: LISTEN FOR BROADCAST
  // =========================
  // Your Go already calls hub.Broadcast({ type:"new_post", post:{...} })
  // So here we فقط نستقبل الرسالة ونضيفها للـ DOM
  try {
    const ws = new WebSocket("ws://localhost:8080/ws");

    ws.onopen = () => {
      postsStatus.textContent += " • WS connected ✅";
    };

    ws.onmessage = (e) => {
      // We expect JSON like:
      // { "type":"new_post", "post": {...} }
      try {
        const msg = JSON.parse(e.data);

        if (msg.type === "new_post" && msg.post) {
          // ✅ show the new post instantly at the top for ALL users
          postsList.prepend(renderPost(msg.post));
        }
      } catch {
        // ignore non-json messages
      }
    };

    ws.onclose = () => {
      postsStatus.textContent += " • WS closed ❌";
    };
  } catch {
    postsStatus.textContent += " • WS failed ⚠️";
  }
=======
>>>>>>> ec68119d26082d1571fc3eb73e6b6c0f561235cd
}

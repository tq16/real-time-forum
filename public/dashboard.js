import { renderCreatePost } from "./createPost.js";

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

  const createPostBtn = document.createElement("button"); // ✅ go to create post page
  createPostBtn.textContent = "Create Post";
  createPostBtn.type = "button";
  createPostBtn.id = "createPostBtn";

  createPostBtn.addEventListener("click", () => {
    const modal = makeCreatePostModal();
    document.body.appendChild(modal.overlay);
    modal.open();
  });

  // Modal wrapper that mounts the existing `renderCreatePost` into a modal
  function makeCreatePostModal() {
    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";

    const container = document.createElement("div");
    container.className = "modal create-post-modal";
    overlay.appendChild(container);

    function close() {
      overlay.remove();
      window.removeEventListener("keydown", onKey);
    }

    function onKey(e) {
      if (e.key === "Escape") close();
    }

    // Provide a navigate function that closes the modal when returning to dashboard
    function modalNavigate(page) {
      if (page === "dashboard") {
        close();
        return;
      }
      // fallback to app-level navigation for other pages
      navigate(page);
    }

    // mount the existing page renderer into the modal container
    renderCreatePost(container);

    // close modal when a post is created or when navigate:dashboard event fired
    function onPostCreated() {
      close();
    }
    function onNavigateDashboard() {
      close();
    }
    window.addEventListener("post:created", onPostCreated);
    window.addEventListener("navigate:dashboard", onNavigateDashboard);

    // ensure we clean up listeners when modal closed
    const origClose = close;
    close = () => {
      window.removeEventListener("post:created", onPostCreated);
      window.removeEventListener("navigate:dashboard", onNavigateDashboard);
      origClose();
    };

    return {
      overlay,
      open() {
        window.addEventListener("keydown", onKey);
      },
      close,
    };
  }

  topBar.appendChild(info);
  topBar.appendChild(title);
  topBar.appendChild(profileBtn);
  topBar.appendChild(createPostBtn);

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

  const users = document.createElement("div");
  users.className = "sidebar-card";
  users.textContent = "USERS";

  const layout = document.createElement("div");
  layout.className = "dashboard-layout";
  layout.appendChild(users);
  layout.appendChild(postsGrid);

  app.appendChild(layout);
  // =========================
  // ✅ (new) helper: render 1 post
  // =========================
  function renderPost(p) {
    const item = document.createElement("div");
    item.className = "post-item";
    item.dataset.postId = p.id || p.ID || p.Id || 0;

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

    // reactions area (like / dislike)
    const actions = document.createElement("div");
    actions.className = "row";

    const likeBtn = document.createElement("button");
    likeBtn.className = "reaction-btn";
    likeBtn.type = "button";
    likeBtn.innerHTML = `👍 <span class="count">0</span>`;
    likeBtn.dataset.postId = p.id || p.ID || p.Id || 0;

    const dislikeBtn = document.createElement("button");
    dislikeBtn.className = "reaction-btn";
    dislikeBtn.type = "button";
    dislikeBtn.innerHTML = `👎 <span class="count">0</span>`;
    dislikeBtn.dataset.postId = p.id || p.ID || p.Id || 0;

    // initialize counts and active state from backend-provided fields
    try {
      const likes = Number(p.likes || p.Likes || 0);
      const dislikes = Number(p.dislikes || p.Dislikes || 0);
      likeBtn.querySelector(".count").textContent = likes;
      dislikeBtn.querySelector(".count").textContent = dislikes;
      if (p.youLiked || p.youLiked === true || p.YouLiked === true)
        likeBtn.classList.add("active");
      if (p.youDisliked || p.youDisliked === true || p.YouDisliked === true)
        dislikeBtn.classList.add("active");
    } catch (err) {
      // ignore if fields missing
    }

    actions.append(likeBtn, dislikeBtn);
    item.appendChild(actions);

    // click handlers: try backend first, otherwise optimistic toggle
    likeBtn.addEventListener("click", async () => {
      const id = p.id || p.ID || pIdFromPost(p);
      try {
        const res = await fetch(`/api/posts/${id}/like`, { method: "POST" });
        if (res.ok) {
          const data = await res.json();
          const n = data.likes ?? data.likeCount ?? 0;
          likeBtn.querySelector(".count").textContent = n;
          dislikeBtn.querySelector(".count").textContent = data.dislikes ?? 0;
          likeBtn.classList.toggle("active", !!data.youLiked);
          dislikeBtn.classList.toggle("active", !!data.youDisliked);
          return;
        }
      } catch (err) {
        // ignore, fall back to optimistic
      }

      // optimistic toggle if backend unavailable
      const cur = Number(likeBtn.querySelector(".count").textContent || 0);
      const isActive = likeBtn.classList.toggle("active");
      likeBtn.querySelector(".count").textContent = isActive
        ? cur + 1
        : Math.max(0, cur - 1);
    });

    dislikeBtn.addEventListener("click", async () => {
      const id = p.id || p.ID || pIdFromPost(p);
      try {
        const res = await fetch(`/api/posts/${id}/dislike`, { method: "POST" });
        if (res.ok) {
          const data = await res.json();
          dislikeBtn.querySelector(".count").textContent =
            data.dislikes ?? data.dislikeCount ?? 0;
          likeBtn.querySelector(".count").textContent = data.likes ?? 0;
          dislikeBtn.classList.toggle("active", !!data.youDisliked);
          likeBtn.classList.toggle("active", !!data.youLiked);
          return;
        }
      } catch (err) {
        // ignore
      }

      const cur = Number(dislikeBtn.querySelector(".count").textContent || 0);
      const isActive = dislikeBtn.classList.toggle("active");
      dislikeBtn.querySelector(".count").textContent = isActive
        ? cur + 1
        : Math.max(0, cur - 1);
    });

    function pIdFromPost(obj) {
      return obj.id || obj.ID || obj.Id || 0;
    }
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

        // reaction updates: update counts in-place
        if (msg.type === "reaction_update" && msg.post && msg.post.id) {
          const pid = String(msg.post.id);
          const node = postsList.querySelector(`[data-post-id="${pid}"]`);
          if (node) {
            const likeBtn = node.querySelector(
              ".reaction-btn:nth-of-type(1) .count"
            );
            const dislikeBtn = node.querySelector(
              ".reaction-btn:nth-of-type(2) .count"
            );
            if (likeBtn && typeof msg.post.likes !== "undefined") {
              likeBtn.textContent = String(msg.post.likes);
            }
            if (dislikeBtn && typeof msg.post.dislikes !== "undefined") {
              dislikeBtn.textContent = String(msg.post.dislikes);
            }
          }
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
}

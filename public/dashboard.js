import { renderCreatePost } from "./createPost.js";
import { PostCard } from "./postsCard.js";

export async function renderDashboard(app, navigate) {
  app.innerHTML = "";
  let myNickname = "";
  let activeChatUser = null; // { id, nickname }
  let activeChatId = null;
  let myUserId = null;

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
    overlay.className = "create-post-modal";

    const container = document.createElement("div");
    container.className = "create-post-card";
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
  // ✅ Sidebar: Users list (click to open chat)
  const usersCard = document.createElement("div");
  usersCard.className = "card sidebar-card";

  // ✅ Chat card
  const chatCard = document.createElement("div");
  chatCard.className = "card chat-card";

  const chatHeader = document.createElement("div");
  chatHeader.className = "chat-header";

  const chatWith = document.createElement("div");
  chatWith.className = "chat-with";
  chatWith.textContent = "Select a user to chat";

  const chatMeta = document.createElement("div");
  chatMeta.className = "muted-sm";
  chatMeta.textContent = "";

  chatHeader.append(chatWith, chatMeta);

  const chatMessages = document.createElement("div");
  chatMessages.className = "chat-messages";

  const chatForm = document.createElement("form");
  chatForm.className = "chat-form";

  chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const text = chatInput.value.trim();
    if (!text) return;

    if (!activeChatUser) {
      chatStatus.textContent = "Select a user first";
      return;
    }

    chatSend.disabled = true;
    chatStatus.textContent = "Sending...";

    try {
      const res = await fetch("/api/chat/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toUserId: activeChatUser.id, text }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        chatStatus.textContent = data.message || "Could not send";
        return;
      }

      chatInput.value = "";
      chatStatus.textContent = "";
      // ✅ don’t append here — WebSocket will deliver it to both users
    } catch {
      chatStatus.textContent = "Network error";
    } finally {
      chatSend.disabled = false;
    }
  });

  const chatInput = document.createElement("input");
  chatInput.type = "text";
  chatInput.placeholder = "Type a message...";
  chatInput.autocomplete = "off";

  const chatSend = document.createElement("button");
  chatSend.type = "submit";
  chatSend.className = "btn";
  chatSend.textContent = "Send";

  const chatStatus = document.createElement("div");
  chatStatus.className = "muted-sm";
  chatStatus.textContent = "";

  chatForm.append(chatInput, chatSend);
  chatCard.append(chatHeader, chatMessages, chatForm, chatStatus);

  const usersTitle = document.createElement("h2");
  usersTitle.textContent = "USERS";

  const usersStatus = document.createElement("div");
  usersStatus.className = "muted-sm";
  usersStatus.textContent = "Loading users...";

  const usersList = document.createElement("div");
  usersList.className = "users-list";

  usersCard.append(usersTitle, usersStatus, usersList);

  const postsGrid = document.createElement("div");
  postsGrid.className = "posts-grid card";

  // ❌ (changed) was "POSTS" text only
  // ✅ (new) we will render a list of posts inside it
  postsGrid.textContent = "";

  const rightCol = document.createElement("div");
  rightCol.className = "right-col";
  rightCol.append(chatCard, postsGrid);

  const layout = document.createElement("div");
  layout.className = "dashboard-layout";
  layout.append(usersCard, rightCol);

  app.appendChild(layout);

  async function loadUsers() {
    usersStatus.textContent = "Loading users...";
    usersList.innerHTML = "";

    try {
      const res = await fetch("/api/users");
      const data = await res.json();



      if (!res.ok || !data.ok) {
        usersStatus.textContent = data.message || "Could not load users";
        return;
      }

      usersStatus.textContent = `Found ${data.users.length} users`;

      data.users.forEach((u) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "user-row";
        btn.dataset.userId = u.id;

        // add unread dot
        const dot = document.createElement("span");
        dot.className = "dot";
        if (!u.hasUnread) dot.style.display = "none";

        btn.textContent = u.nickname;
        btn.appendChild(dot);

        btn.addEventListener("click", () => openChat(u));

        usersList.appendChild(btn);
      });
    } catch {
      usersStatus.textContent = "Server error while loading users";
    }
  }

  function scrollChatToBottom() {
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  function appendMessage(m) {
    const row = document.createElement("div");
    row.className = "chat-row";

    const bubble = document.createElement("div");
    const isMine = String(m.senderId) === String(myUserId);
    bubble.className = "chat-bubble " + (isMine ? "out" : "in");
    bubble.textContent = m.text;

    row.appendChild(bubble);
    chatMessages.appendChild(row);
  }

  async function openChat(u) {
    activeChatUser = u;
    chatWith.textContent = `Chat with ${u.nickname}`;
    chatStatus.textContent = "Loading chat...";
    chatMessages.innerHTML = "";
    activeChatId = null;

    // Step 1: Remove unread dot immediately
    const btn = document.querySelector(`[data-user-id="${u.id}"]`);
    const dot = btn?.querySelector(".dot");
    if (dot) dot.style.display = "none";

    try {
      const res = await fetch(`/api/chat?userId=${encodeURIComponent(u.id)}`);
      const data = await res.json();

      if (!res.ok || !data.ok) {
        chatStatus.textContent = data.message || "Could not open chat";
        return;
      }

      activeChatId = data.chatId;
      chatMeta.textContent = `Chat #${activeChatId}`;
      chatStatus.textContent = "";

      // Step 2: Mark messages as read in backend
      fetch("/api/chat/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: activeChatId }),
      });

      // Append messages
      (data.messages || []).forEach(appendMessage);
      scrollChatToBottom();
    } catch {
      chatStatus.textContent = "Server error while opening chat";
    }
  }

  // ✅ Now do /api/me (after handler is attached)
  // ✅ Now do /api/me
  try {
    const res = await fetch("/api/me");
    const data = await res.json();

    if (!res.ok) {
      info.textContent = data.message || "Not logged in";
      setTimeout(() => navigate("login"), 300);
      return;
    }

    // ✅ user is authenticated NOW
    myNickname = data.nickname;
    myUserId = data.userId;

    // 🔒 safety check
    if (!myUserId) {
      console.error("Missing userId from /api/me");
      info.textContent = "Session error. Please re-login.";
      setTimeout(() => navigate("login"), 300);
      return;
    }

    info.textContent = `Logged in as ${myNickname}`;

    // ✅ ONLY HERE we load users
    await loadUsers();
  } catch {
    info.textContent = "Server error while loading user.";
    setTimeout(() => navigate("login"), 300);
  }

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

  // =========================
  // ✅ (new) helper: render 1 post
  // =========================
  // posts are rendered by `PostCard` from `postsCard.js`

  // Make posts clickable: open modal with post details
  function makePostModal(p) {
    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.style.position = "fixed";
    overlay.style.top = 0;
    overlay.style.left = 0;
    overlay.style.width = "100%";
    overlay.style.height = "100%";
    overlay.style.display = "flex";
    overlay.style.alignItems = "center";
    overlay.style.justifyContent = "center";
    overlay.style.background = "rgba(0,0,0,0.45)";
    overlay.style.zIndex = 9999;

    const dialog = document.createElement("div");
    dialog.className = "modal post-modal";
    dialog.style.background = "#fff";
    dialog.style.padding = "18px";
    dialog.style.borderRadius = "8px";
    dialog.style.minWidth = "320px";
    dialog.style.maxWidth = "800px";
    dialog.style.boxShadow = "0 8px 24px rgba(0,0,0,0.2)";
    dialog.style.position = "relative";
    overlay.appendChild(dialog);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "close-btn";
    closeBtn.textContent = "✖";
    closeBtn.style.position = "absolute";
    closeBtn.style.top = "8px";
    closeBtn.style.right = "8px";
    closeBtn.style.border = "none";
    closeBtn.style.background = "transparent";
    closeBtn.style.cursor = "pointer";

    const titleEl = document.createElement("h2");
    titleEl.textContent = p.title;

    const meta = document.createElement("div");
    meta.className = "muted-sm";
    meta.textContent = `${p.category} • by ${p.nickname} • ${
      p.createdAt || ""
    }`;

    const contentEl = document.createElement("div");
    contentEl.style.whiteSpace = "pre-wrap";
    contentEl.style.marginTop = "12px";
    contentEl.textContent = p.content;

    dialog.append(closeBtn, titleEl, meta, contentEl);

    function close() {
      overlay.remove();
      window.removeEventListener("keydown", onKey);
    }
    function onKey(e) {
      if (e.key === "Escape") close();
    }
    closeBtn.addEventListener("click", close);

    return {
      overlay,
      open() {
        window.addEventListener("keydown", onKey);
      },
      close,
    };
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
      data.posts.forEach((p) => postsList.appendChild(PostCard(p, postsList)));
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
          postsList.prepend(PostCard(msg.post, postsList));
        }
        if (msg.type === "chat_message" && msg.message) {
          const m = msg.message;

          // show only if the currently opened chat matches
          if (activeChatId && String(m.chatId) === String(activeChatId)) {
            appendMessage(m);
            scrollChatToBottom();
          }
        }

        // Show unread notification dot if the message is from a user not currently in active chat
        if (msg.type === "chat_message" && msg.message) {
          const m = msg.message;

          // If the message is NOT from the currently open chat
          if (!activeChatId || String(m.chatId) !== String(activeChatId)) {
            const btn = document.querySelector(
              `[data-user-id="${m.senderId}"]`
            );
            if (btn) {
              let dot = btn.querySelector(".dot");
              if (dot) {
                dot.style.display = "inline-block";
              } else {
                dot = document.createElement("span");
                dot.className = "dot";
                btn.appendChild(dot);
              }
            }
          }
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

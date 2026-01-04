// 🖕
export function renderCreatePost(app) {
  app.innerHTML = "";

  const container = document.createElement("div");
  container.className = "site";

  const card = document.createElement("div");
  card.className = "card";
  // ensure card is positioned for absolute placement of close icon
  card.style.position = "relative";

  const title = document.createElement("h1");
  title.textContent = "Create Post (Test)";

  const backBtn = document.createElement("button");
  backBtn.className = "close-btn";
  backBtn.type = "button";
  backBtn.setAttribute("aria-label", "Close");
  backBtn.textContent = "✖";
  // style as an icon in the top-right of the card
  backBtn.style.position = "absolute";
  backBtn.style.top = "8px";
  backBtn.style.right = "8px";
  backBtn.style.border = "none";
  backBtn.style.background = "transparent";
  backBtn.style.fontSize = "18px";
  backBtn.style.cursor = "pointer";
  backBtn.addEventListener("click", (e) => {
    e.preventDefault();
    try {
      window.dispatchEvent(new CustomEvent("navigate:dashboard"));
    } catch {}
  });

  // form
  const form = document.createElement("form");
  form.style.display = "flex";
  form.style.flexDirection = "column";
  form.style.gap = "10px";

  const category = document.createElement("input");
  category.placeholder = "Category";
  category.required = true;

  const postTitle = document.createElement("input");
  postTitle.placeholder = "Title";
  postTitle.required = true;

  const content = document.createElement("textarea");
  content.placeholder = "Content";
  content.required = true;

  const createBtn = document.createElement("button");
  createBtn.className = "btn";
  createBtn.textContent = "Create Post";
  createBtn.type = "submit";

  const result = document.createElement("div");
  result.className = "muted";

  // websocket log
  const wsBox = document.createElement("div");
  wsBox.className = "card";
  wsBox.style.marginTop = "14px";

  const wsTitle = document.createElement("h2");
  wsTitle.textContent = "WebSocket Live Messages";

  const wsLog = document.createElement("pre");
  wsLog.textContent = "Connecting to ws://localhost:8080/ws ...\n";

  wsBox.append(wsTitle, wsLog);

  // --- WebSocket connect (for testing broadcast) ---
  let ws;
  try {
    ws = new WebSocket("ws://localhost:8080/ws");
    ws.onopen = () => {
      wsLog.textContent += "✅ WS connected\n";
    };
    ws.onmessage = (e) => {
      wsLog.textContent += `📩 ${e.data}\n`;
    };
    ws.onclose = () => {
      wsLog.textContent += "❌ WS closed\n";
    };
    ws.onerror = () => {
      wsLog.textContent += "⚠️ WS error\n";
    };
  } catch {
    wsLog.textContent += "⚠️ WS failed to start\n";
  }

  // --- Create Post (HTTP) ---
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    result.textContent = "Creating post...";

    const payload = {
      category: category.value.trim(),
      title: postTitle.value.trim(),
      content: content.value.trim(),
    };

    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      result.textContent = data.message || "Done";

      if (res.ok) {
        // reset fields (optional)
        postTitle.value = "";
        content.value = "";
        // notify listeners that a post was created (modal wrapper will close)
        try {
          window.dispatchEvent(new CustomEvent("post:created"));
          window.dispatchEvent(new CustomEvent("navigate:dashboard"));
        } catch {}
      }
    } catch (err) {
      result.textContent = "Server error. Is Go running?";
    }
  });

  form.append(category, postTitle, content, createBtn);

  card.append(title, backBtn, form, result);
  container.append(card, wsBox);
  app.appendChild(container);
}

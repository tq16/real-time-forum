// 🖕
export function renderCreatePost(app) {
  app.innerHTML = "";

  const container = document.createElement("div");
  container.className = "site";

  const card = document.createElement("div");
  card.className = "create-post-card";

  const title = document.createElement("h1");
  title.textContent = "Create Post";

  const backBtn = document.createElement("button");
  backBtn.className = "back-btn";
  backBtn.type = "button";
  backBtn.setAttribute("aria-label", "Close");
  backBtn.textContent = "✖";
  backBtn.addEventListener("click", (e) => {
    e.preventDefault();
    try {
      window.dispatchEvent(new CustomEvent("navigate:dashboard"));
    } catch {}
  });

  // form
  const form = document.createElement("form");
  form.className = "create-post-form";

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



  // --- WebSocket connection 
 let ws;

try {
  ws = new WebSocket("ws://localhost:8080/ws");

  ws.onopen = () => {
    console.log("✅ WS connected");
  };

  ws.onclose = (e) => {
    console.log("❌ WS closed",);
  };

  ws.onerror = (e) => {
    console.log("⚠️ WS error", e);
  };
} catch (err) {
  console.log("⚠️ WS failed to start", err);
}


  // --- Create Post (HTTP) ---
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    result.textContent = "Creating post...";

    if (!checker( postTitle.value.trim())) {
      alert("invalide title cher")
      return
    }
    if (!checker(content.value.trim())) {
      alert("invalide content cher")
      return
    }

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

  form.append(postTitle, content, category, createBtn);

  card.append(title, backBtn, form, result);
  container.append(card);
  app.appendChild(container);
}


const checker = (str,where) => {
  for (const char of str) {
    const code = char.charCodeAt(0);
    if (code < 32 || code > 126) {
      return false;
    }
  }
  return true;
}
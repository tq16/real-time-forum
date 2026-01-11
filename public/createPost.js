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

  const category = document.createElement("select");
  category.required = true;
  const allowedCategories = ["General", "Coding", "Reboot", "Uni"];
  allowedCategories.forEach((c) => {
    const opt = document.createElement("option");
    opt.value = c;
    opt.textContent = c;
    category.appendChild(opt);
  });

  const postTitle = document.createElement("input");
  postTitle.type = "text";
  postTitle.placeholder = "Title";
  postTitle.required = true;
  postTitle.maxLength = 150;

  const content = document.createElement("textarea");
  content.placeholder = "Content";
  content.required = true;
  content.maxLength = 300;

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
      console.log("❌ WS closed");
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

    if (!postChecker(postTitle.value.trim())) {
      alert("invalide title cher");
      return;
    }
    if (postTitle.value.trim().length > 150) {
      alert("Title too long (max 150 chars)");
      return;
    }
    if (!postChecker(content.value.trim())) {
      alert("invalide content cher");
      return;
    }
    if (content.value.trim().length > 300) {
      alert("Content too long (max 300 chars)");
      return;
    }

    const catValue = category.value.trim();
    if (!allowedCategories.includes(catValue)) {
      alert("Invalid category");
      return;
    }

    const payload = {
      category: catValue,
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

const emojiRegex = /\p{Extended_Pictographic}/u;

const isArabic = (codePoint) => {
  return (
    (codePoint >= 0x0600 && codePoint <= 0x06ff) ||
    (codePoint >= 0x0750 && codePoint <= 0x077f) ||
    (codePoint >= 0x08a0 && codePoint <= 0x08ff) ||
    (codePoint >= 0xfb50 && codePoint <= 0xfdff) ||
    (codePoint >= 0xfe70 && codePoint <= 0xfeff)
  );
};

export const postChecker = (str) => {
  for (const char of str) {
    const codePoint = char.codePointAt(0);
    const isBasicLatin = codePoint >= 32 && codePoint <= 126;
    const isNewline = codePoint === 10 || codePoint === 13;
    const isEmoji = emojiRegex.test(char);
    if (!isBasicLatin && !isArabic(codePoint) && !isEmoji && !isNewline) {
      return false;
    }
  }
  return true;
};

export function PostCard(p, postsList) {
  const item = document.createElement("div");
  item.className = "post-item";
  item.dataset.postId = p.id || p.ID || p.Id || 0;
  
  // Build DOM for the post body
  const body = document.createElement("div");
  body.className = "post-body";
  body.style.flex = "1";

  const headRow = document.createElement("div");
  headRow.className = "row";
  headRow.style.justifyContent = "space-between";

  const left = document.createElement("div");
  left.className = "post-user";

  const avatar = document.createElement("img");
  avatar.className = "post-avatar";
  avatar.alt = "User avatar";
  avatar.src = getGenderAvatar(p.gender ?? p.Gender);

  const by = document.createElement("span");
  by.className = "post-user-name";
  by.textContent = p.nickname || "Unknown";

  left.append(avatar, by);

  const date = document.createElement("div");
  date.className = "muted-sm";
  date.textContent = p.createdAt || "";

  headRow.append(left, date);

  const titleRow = document.createElement("div");
  titleRow.className = "row";

  const h3 = document.createElement("h3");
  h3.textContent = p.title;

  const badge = document.createElement("span");
  badge.className = "badge";
  badge.textContent = p.category || "";

  titleRow.append(h3, badge);

  const contentDiv = document.createElement("div");
  contentDiv.className = "muted";
  contentDiv.textContent = p.content;

  body.append(headRow, titleRow, contentDiv);
  item.appendChild(body);

  // reactions area
  const actions = document.createElement("div");
  actions.className = "actions";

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

  // initialize counts and active state
  try {
    const likes = Number(p.likes || p.Likes || 0);
    const dislikes = Number(p.dislikes || p.Dislikes || 0);
    likeBtn.querySelector(".count").textContent = likes;
    dislikeBtn.querySelector(".count").textContent = dislikes;
    if (p.youLiked || p.youLiked === true || p.YouLiked === true)
      likeBtn.classList.add("active");
    if (p.youDisliked || p.youDisliked === true || p.YouDisliked === true)
      dislikeBtn.classList.add("active");
  } catch (err) {}

  actions.append(likeBtn, dislikeBtn);
  item.appendChild(actions);

  // stop propagation on reactions so body click doesn't trigger
  likeBtn.addEventListener("click", (e) => {
    e.stopPropagation();
  });
  dislikeBtn.addEventListener("click", (e) => {
    e.stopPropagation();
  });

  // reaction handlers
  likeBtn.addEventListener("click", async () => {
    const id = p.id || p.ID || 0;
    try {
      const res = await fetch(`/api/posts/${id}/like`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        likeBtn.querySelector(".count").textContent = data.likes ?? 0;
        dislikeBtn.querySelector(".count").textContent = data.dislikes ?? 0;
        likeBtn.classList.toggle("active", !!data.youLiked);
        dislikeBtn.classList.toggle("active", !!data.youDisliked);
        p.likes = data.likes ?? 0;
        p.dislikes = data.dislikes ?? 0;
        p.youLiked = !!data.youLiked;
        p.youDisliked = !!data.youDisliked;
      }
    } catch {}
  });

  dislikeBtn.addEventListener("click", async () => {
    const id = p.id || p.ID || 0;
    try {
      const res = await fetch(`/api/posts/${id}/dislike`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        dislikeBtn.querySelector(".count").textContent = data.dislikes ?? 0;
        likeBtn.querySelector(".count").textContent = data.likes ?? 0;
        dislikeBtn.classList.toggle("active", !!data.youDisliked);
        likeBtn.classList.toggle("active", !!data.youLiked);
        p.likes = data.likes ?? 0;
        p.dislikes = data.dislikes ?? 0;
        p.youLiked = !!data.youLiked;
        p.youDisliked = !!data.youDisliked;
      }
    } catch {}
  });

  // clicking the body opens a modal
  body.addEventListener("click", () => {
    const modal = makePostModal(p, postsList);
    document.body.appendChild(modal.overlay);
    modal.open();
  });

  return item;
}

function getGenderAvatar(gender) {
  const g = String(gender || "")
    .trim()
    .toLowerCase();
  if (g === "male" || g === "m") return "/img/male.png";
  if (g === "female" || g === "f") return "/img/female.png";
  return "/img/other.png";
}

function makePostModal(p, postsList) {
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";

  const dialog = document.createElement("div");
  dialog.className = "modal post-modal";
  overlay.appendChild(dialog);

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "close-btn";
  closeBtn.textContent = "✖";

  const titleEl = document.createElement("h2");

  titleEl.textContent = p.title;

  const meta = document.createElement("div");
  meta.className = "muted-sm";
  meta.textContent = `${p.category} • by ${p.nickname} • ${p.createdAt || ""}`;

  const modalUser = document.createElement("div");
  modalUser.className = "post-modal-user";

  const modalAvatar = document.createElement("img");
  modalAvatar.className = "post-avatar";
  modalAvatar.alt = "User avatar";
  modalAvatar.src = getGenderAvatar(p.gender ?? p.Gender);

  const modalName = document.createElement("div");
  modalName.className = "post-user-name";
  modalName.textContent = p.nickname || "Unknown";

  modalUser.append(modalAvatar, modalName);

  const contentEl = document.createElement("div");
  contentEl.className = "content";
  contentEl.textContent = p.content;

  const actions = document.createElement("div");
  actions.className = "actions";

  const likeDisplay = document.createElement("button");
  likeDisplay.className = "reaction-btn";
  likeDisplay.type = "button";
  likeDisplay.innerHTML = `👍 <span class="count">${p.likes || 0}</span>`;

  const dislikeDisplay = document.createElement("button");
  dislikeDisplay.className = "reaction-btn";
  dislikeDisplay.type = "button";
  dislikeDisplay.innerHTML = `👎 <span class="count">${p.dislikes || 0}</span>`;

  actions.append(likeDisplay, dislikeDisplay);

  dialog.append(closeBtn, titleEl, modalUser, meta, contentEl, actions);

  // comments section
  const commentSection = document.createElement("div");
  commentSection.className = "comments-section";

  const commentTitle = document.createElement("h3");
  commentTitle.textContent = "Comments";
  commentSection.appendChild(commentTitle);

  // comment form
  const commentForm = document.createElement("form");
  commentForm.className = "comment-form";

  const commentInput = document.createElement("textarea");
  commentInput.className = "comment-input";
  commentInput.placeholder = "Add a comment...";
  commentInput.rows = 3;
  commentInput.maxLength = 80;

  const commentBtnRow = document.createElement("div");
  commentBtnRow.className = "comment-btn-row";

  const submitCommentBtn = document.createElement("button");
  submitCommentBtn.type = "submit";
  submitCommentBtn.className = "submit-comment-btn";
  submitCommentBtn.textContent = "Post Comment";

  const commentStatus = document.createElement("div");
  commentStatus.className = "comment-status";

  commentBtnRow.append(submitCommentBtn);
  commentForm.append(commentInput, commentBtnRow, commentStatus);
  commentSection.appendChild(commentForm);

  // comments list
  const commentsList = document.createElement("div");
  commentsList.className = "comments-list";
  commentSection.appendChild(commentsList);

  dialog.appendChild(commentSection);

  // fetch and render comments
  async function loadComments() {
    try {
      const res = await fetch(`/api/posts/${p.id}/comments`);
      if (res.ok) {
        const data = await res.json();
        console.log("Comments data:", data);
        commentsList.innerHTML = "";
        if (data.comments && data.comments.length > 0) {
          data.comments.forEach((c) => {
            const commentItem = document.createElement("div");
            commentItem.className = "comment-item";

            const cmtUser = document.createElement("div");
            cmtUser.className = "comment-user";

            const cmtAvatar = document.createElement("img");
            cmtAvatar.className = "comment-avatar";
            cmtAvatar.alt = "Comment user avatar";
            cmtAvatar.src = getGenderAvatar(c.gender ?? c.Gender);

            const cmtName = document.createElement("div");
            cmtName.className = "comment-user-name";
            cmtName.textContent = c.nickname || "Unknown";

            const cmtMeta = document.createElement("div");
            cmtMeta.className = "comment-user-meta";
            cmtMeta.textContent = c.createdAt || "";

            cmtUser.append(cmtAvatar, cmtName, cmtMeta);

            const cmtText = document.createElement("div");
            cmtText.className = "text";
            cmtText.textContent = c.text;

            commentItem.append(cmtUser, cmtText);
            commentsList.appendChild(commentItem);
          });
        } else {
          commentsList.innerHTML =
            '<div class="muted-sm">No comments yet.</div>';
        }
      } else {
        const data = await res.json();
        console.error("Error loading comments:", data);
        commentsList.innerHTML =
          '<div class="muted-sm">' +
          (data.message || "Could not load comments.") +
          "</div>";
      }
    } catch (err) {
      console.error("loadComments error:", err);
      commentsList.innerHTML =
        '<div class="muted-sm">Could not load comments.</div>';
    }
  }

  // submit comment
  commentForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = commentInput.value.trim();
    if (!text) {
      commentStatus.textContent = "Comment cannot be empty";
      return;
    }
    if (text.length > 80) {
      commentStatus.textContent = "Comment too long (max 80 chars)";
      return;
    }

    submitCommentBtn.disabled = true;
    commentStatus.textContent = "Posting...";

    try {
      const res = await fetch(`/api/posts/${p.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        commentInput.value = "";
        commentStatus.textContent = "Comment posted!";
        setTimeout(() => {
          commentStatus.textContent = "";
        }, 2000);
        await loadComments();
      } else {
        commentStatus.textContent = data.message || "Could not post comment";
      }
    } catch (err) {
      commentStatus.textContent = "Network error";
    } finally {
      submitCommentBtn.disabled = false;
    }
  });

  function close() {
    if (overlay.classList.contains("is-closing")) return;
    overlay.classList.add("is-closing");
    const dialog = overlay.querySelector(".post-modal");
    if (dialog) {
      dialog.addEventListener(
        "animationend",
        () => {
          overlay.remove();
          window.removeEventListener("keydown", onKey);
        },
        { once: true }
      );
    } else {
      overlay.remove();
      window.removeEventListener("keydown", onKey);
    }
  }
  function onKey(e) {
    if (e.key === "Escape") close();
  }
  closeBtn.addEventListener("click", close);

  function syncCountsFromList() {
    const node = postsList.querySelector(`[data-post-id="${p.id}"]`);
    if (!node) return;
    const lb = node.querySelector(".reaction-btn:nth-of-type(1) .count");
    const db = node.querySelector(".reaction-btn:nth-of-type(2) .count");
    if (lb) likeDisplay.querySelector(".count").textContent = lb.textContent;
    if (db) dislikeDisplay.querySelector(".count").textContent = db.textContent;
    likeDisplay.classList.toggle(
      "active",
      node
        .querySelector(".reaction-btn:nth-of-type(1)")
        ?.classList.contains("active")
    );
    dislikeDisplay.classList.toggle(
      "active",
      node
        .querySelector(".reaction-btn:nth-of-type(2)")
        ?.classList.contains("active")
    );
  }

  // reaction handlers inside modal update both modal and postsList
  likeDisplay.addEventListener("click", async () => {
    try {
      const res = await fetch(`/api/posts/${p.id}/like`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        likeDisplay.querySelector(".count").textContent = data.likes ?? 0;
        dislikeDisplay.querySelector(".count").textContent = data.dislikes ?? 0;
        likeDisplay.classList.toggle("active", !!data.youLiked);
        dislikeDisplay.classList.toggle("active", !!data.youDisliked);
        const node = postsList.querySelector(`[data-post-id="${p.id}"]`);
        if (node) {
          const lb = node.querySelector(".reaction-btn:nth-of-type(1) .count");
          const db = node.querySelector(".reaction-btn:nth-of-type(2) .count");
          if (lb) lb.textContent = data.likes ?? 0;
          if (db) db.textContent = data.dislikes ?? 0;
          node
            .querySelector(".reaction-btn:nth-of-type(1)")
            ?.classList.toggle("active", !!data.youLiked);
          node
            .querySelector(".reaction-btn:nth-of-type(2)")
            ?.classList.toggle("active", !!data.youDisliked);
        }
        p.likes = data.likes ?? 0;
        p.dislikes = data.dislikes ?? 0;
        p.youLiked = !!data.youLiked;
        p.youDisliked = !!data.youDisliked;
      }
    } catch {}
  });

  dislikeDisplay.addEventListener("click", async () => {
    try {
      const res = await fetch(`/api/posts/${p.id}/dislike`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        dislikeDisplay.querySelector(".count").textContent = data.dislikes ?? 0;
        likeDisplay.querySelector(".count").textContent = data.likes ?? 0;
        dislikeDisplay.classList.toggle("active", !!data.youDisliked);
        likeDisplay.classList.toggle("active", !!data.youLiked);
        const node = postsList.querySelector(`[data-post-id="${p.id}"]`);
        if (node) {
          const lb = node.querySelector(".reaction-btn:nth-of-type(1) .count");
          const db = node.querySelector(".reaction-btn:nth-of-type(2) .count");
          if (lb) lb.textContent = data.likes ?? 0;
          if (db) db.textContent = data.dislikes ?? 0;
          node
            .querySelector(".reaction-btn:nth-of-type(1)")
            ?.classList.toggle("active", !!data.youLiked);
          node
            .querySelector(".reaction-btn:nth-of-type(2)")
            ?.classList.toggle("active", !!data.youDisliked);
        }
        p.likes = data.likes ?? 0;
        p.dislikes = data.dislikes ?? 0;
        p.youLiked = !!data.youLiked;
        p.youDisliked = !!data.youDisliked;
      }
    } catch {}
  });

  return {
    overlay,
    open() {
      window.addEventListener("keydown", onKey);
      syncCountsFromList();
      loadComments();
    },
    close,
  };
}

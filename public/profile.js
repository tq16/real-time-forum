function getGenderAssets(gender) {
  const g = String(gender || "").toLowerCase();
  if (g === "male") {
    return { label: "Male", icon: "♂", img: "/img/male.png" };
  }
  if (g === "female") {
    return { label: "Female", icon: "♀", img: "/img/female.png" };
  }
  return { label: "Other", icon: "?", img: "/img/other.png" };
}

export async function showProfileModal() {
  const overlay = document.createElement("div");
  overlay.className = "profile-modal-overlay";

  const card = document.createElement("div");
  card.className = "profile-modal";
  overlay.appendChild(card);

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "close-btn";
  closeBtn.textContent = "✖";
  card.appendChild(closeBtn);

  const content = document.createElement("div");
  content.className = "profile-content";
  card.appendChild(content);

  const header = document.createElement("div");
  header.className = "profile-header";

  const avatar = document.createElement("img");
  avatar.className = "profile-avatar";
  avatar.alt = "Profile avatar";

  const headerText = document.createElement("div");
  headerText.className = "profile-header-text";

  const nicknameEl = document.createElement("div");
  nicknameEl.className = "profile-nickname";
  nicknameEl.textContent = "Loading...";

  const fullNameEl = document.createElement("div");
  fullNameEl.className = "profile-fullname";

  const metaEl = document.createElement("div");
  metaEl.className = "profile-meta";

  headerText.append(nicknameEl, fullNameEl, metaEl);
  header.append(avatar, headerText);

  const stats = document.createElement("div");
  stats.className = "profile-stats";

  const postsStat = document.createElement("div");
  postsStat.className = "profile-stat";
  postsStat.innerHTML = `<span class="label">Posts</span><span class="value">0</span>`;

  const likesStat = document.createElement("div");
  likesStat.className = "profile-stat";
  likesStat.innerHTML = `<span class="label">Likes</span><span class="value">0</span>`;

  stats.append(postsStat, likesStat);

  const body = document.createElement("div");
  body.className = "profile-body";

  const postsSection = document.createElement("div");
  postsSection.className = "profile-section";
  const postsTitle = document.createElement("div");
  postsTitle.className = "profile-section-title";
  postsTitle.textContent = "Your Posts";
  const postsList = document.createElement("div");
  postsList.className = "profile-posts-list";
  postsSection.append(postsTitle, postsList);

  const commentsSection = document.createElement("div");
  commentsSection.className = "profile-section";
  const commentsTitle = document.createElement("div");
  commentsTitle.className = "profile-section-title";
  commentsTitle.textContent = "Comments on Your Posts";
  const commentsList = document.createElement("div");
  commentsList.className = "profile-comments-list";
  commentsSection.append(commentsTitle, commentsList);

  body.append(postsSection, commentsSection);

  content.append(header, stats, body);

  function close() {
    overlay.remove();
    window.removeEventListener("keydown", onKey);
  }

  function onKey(e) {
    if (e.key === "Escape") close();
  }

  closeBtn.addEventListener("click", close);

  document.body.appendChild(overlay);
  window.addEventListener("keydown", onKey);

  try {
    const res = await fetch("/api/profile");
    const data = await res.json();

    if (!res.ok || !data.ok) {
      nicknameEl.textContent = data.message || "Could not load profile";
      return;
    }

    const user = data.user || {};
    const genderAssets = getGenderAssets(user.gender);

    avatar.src = genderAssets.img;
    nicknameEl.textContent = user.nickname || "Unknown user";
    fullNameEl.textContent = `${user.firstName || ""} ${user.lastName || ""}`.trim();

    const ageEl = document.createElement("span");
    ageEl.className = "profile-chip";
    ageEl.textContent = `Age: ${user.age || "-"}`;

    const genderEl = document.createElement("span");
    genderEl.className = "profile-chip";
    genderEl.textContent = `${genderAssets.icon} ${genderAssets.label}`;

    metaEl.innerHTML = "";
    metaEl.append(ageEl, genderEl);

    const statsData = data.stats || {};
    postsStat.querySelector(".value").textContent = String(statsData.postCount ?? 0);
    likesStat.querySelector(".value").textContent = String(statsData.totalLikes ?? 0);

    const posts = Array.isArray(data.posts) ? data.posts : [];
    postsList.innerHTML = "";
    commentsList.innerHTML = "";

    if (posts.length === 0) {
      const empty = document.createElement("div");
      empty.className = "muted-sm";
      empty.textContent = "No posts yet.";
      postsList.appendChild(empty);
    } else {
      posts.forEach((p) => {
        const postCard = document.createElement("div");
        postCard.className = "profile-post";

        const title = document.createElement("div");
        title.className = "profile-post-title";
        title.textContent = p.title || "Untitled";

        const meta = document.createElement("div");
        meta.className = "profile-post-meta";
        meta.textContent = `${p.category || "General"} • ${p.createdAt || ""}`;

        const contentText = document.createElement("div");
        contentText.className = "profile-post-content";
        contentText.textContent = p.content || "";

        const reactions = document.createElement("div");
        reactions.className = "profile-post-reactions";
        reactions.textContent = `👍 ${p.likes || 0}  •  👎 ${p.dislikes || 0}`;

        postCard.append(title, meta, contentText, reactions);
        postsList.appendChild(postCard);
      });
    }

    const allComments = [];
    posts.forEach((p) => {
      (p.comments || []).forEach((c) => {
        allComments.push({
          postTitle: p.title || "Untitled",
          nickname: c.nickname || "Unknown",
          text: c.text || "",
          createdAt: c.createdAt || "",
        });
      });
    });

    if (allComments.length === 0) {
      const empty = document.createElement("div");
      empty.className = "muted-sm";
      empty.textContent = "No comments yet.";
      commentsList.appendChild(empty);
    } else {
      allComments.forEach((c) => {
        const item = document.createElement("div");
        item.className = "profile-comment";

        const text = document.createElement("div");
        text.className = "profile-comment-text";
        text.textContent = c.text;

        const meta = document.createElement("div");
        meta.className = "profile-comment-meta";
        meta.textContent = `${c.nickname} • ${c.postTitle} • ${c.createdAt}`;

        item.append(text, meta);
        commentsList.appendChild(item);
      });
    }
  } catch {
    nicknameEl.textContent = "Server error while loading profile";
  }

  return { overlay, close };
}

export async function renderProfile(app, navigate) {
  app.innerHTML = "";
  await showProfileModal();
}

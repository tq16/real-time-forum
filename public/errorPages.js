export function renderError(app, navigate, { code = 500, title, message } = {}) {
  app.innerHTML = "";

  if (code === 401 || code === 409) {
    localStorage.removeItem("session_token");
    title = "Session ended";
    message = "Please log in again.";
  }

  const card = document.createElement("div");
  card.className = "card auth-card error-card";

  const art = document.createElement("div");
  art.className = "error-illustration";
  art.dataset.code = String(code);
  art.setAttribute("aria-hidden", "true");

  const codePill = document.createElement("div");
  codePill.className = "error-code";
  codePill.textContent = String(code);

  const h1 = document.createElement("h1");
  h1.className = "error-title";
  h1.textContent = title || `Error ${code}`;

  const p = document.createElement("div");
  p.className = "muted error-message";
  p.textContent = message || "Something went wrong.";

  const btn = document.createElement("button");
  btn.className = "btn";
  btn.type = "button";
  btn.textContent = "Go to Login";
  btn.addEventListener("click", () => {
    if (code === 401 || code === 409) {
      window.location.href = "/login";
      return;
    }
    navigate("login");
  });

  const actions = document.createElement("div");
  actions.className = "error-actions";
  actions.appendChild(btn);

  card.append(art, codePill, h1, p, actions);

  const wrap = document.createElement("div");
  wrap.className = "auth-grid error-page";
  if (code === 404) wrap.classList.add("error-page-404");
  if (code === 500) wrap.classList.add("error-page-500");
  wrap.appendChild(card);

  app.appendChild(wrap);
}

export function renderNotFound(app, navigate) {
  return renderError(app, navigate, {
    code: 404,
    title: "404 - Lost in the forum",
    message: "That page moved or never existed. Jump back to login to re-enter.",
  });
}

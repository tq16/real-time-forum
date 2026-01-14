import { checker } from "./register.js";

export function renderLogin(app, navigate) {
  app.innerHTML = "";

  (async () => {
    try {
      const res = await fetch("/api/me");
      if (res.ok) {
        navigate("dashboard");
      }
    } catch {}
  })();

  const container = document.createElement("div");
  container.className = "auth-grid";

  const card = document.createElement("div");
  card.className = "card auth-card";

  const title = document.createElement("h1");
  title.textContent = "Welcome";

  const subtitle = document.createElement("h2");
  subtitle.textContent = "Login";

  const form = document.createElement("form");

  const userInput = document.createElement("input");
  userInput.type = "text";
  userInput.placeholder = "Nickname or Email";
  userInput.required = true;

  const passInput = document.createElement("input");
  passInput.type = "password";
  passInput.placeholder = "Password";
  passInput.required = true;

  const loginBtn = document.createElement("button");
  loginBtn.textContent = "Login";
  loginBtn.className = "btn";

  const registerBtn = document.createElement("button");
  registerBtn.type = "button";
  registerBtn.textContent = "Register";
  registerBtn.className = "btn-secondary";

  const result = document.createElement("div");

  form.append(userInput, passInput, loginBtn);
  card.append(title, subtitle, form, registerBtn, result);
  container.appendChild(card);
  app.appendChild(container);

  // LOGIN
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    result.textContent = "Logging in...";

    if (!checker(userInput.value.trim())) {
      result.textContent = "Invalid username or email.";
      return;
    }
    if (!checker(passInput.value)) {
      result.textContent = "Invalid password.";
      return;
    }

    try {
      // Clear any stale cookie before login to avoid header/cookie mismatch.
      try {
        await fetch("/api/logout", { method: "POST", credentials: "include" });
      } catch {}

      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          username: userInput.value.trim(),
          password: passInput.value,
        }),
      });
      

      const data = await res.json();
      console.log(data);

      if (!res.ok) {
        if (res.status === 405) {
          navigate("error", {
            code: 405,
            title: "405 - Method not allowed",
            message: data?.message || "Method not allowed.",
          });
          return;
        }
        if (res.status >= 500) {
          navigate("error", {
            code: 500,
            title: "500 - Server error",
            message: data?.message || "Server error. Try again.",
          });
          return;
        }
        result.textContent = data.message;
        return;
      }

      if (data?.token) {
        localStorage.setItem("session_token", data.token);
        try {
          window.dispatchEvent(new CustomEvent("session:login"));
        } catch {}
      }

      // Login success → check who is logged in
      // showLoggedInView(app, navigate);
      // console.log("click");
      navigate("dashboard");
    } catch {
      console.error("Server error. Is Go running?");
      return;
      // result.textContent = ;
    }
  });

  registerBtn.addEventListener("click", () => {
    navigate("register");
  });
}

// ✅ go to dashboard page
// navigate("dashboard");

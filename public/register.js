export function renderRegister(app, navigate) {
  const container = document.createElement("div");
  container.className = "auth-grid";

  const card = document.createElement("div");
  card.className = "card auth-card";

  const title = document.createElement("h1");
  title.textContent = "Welcome";

  const subtitle = document.createElement("h2");
  subtitle.textContent = "Register";

  const form = document.createElement("form");

  function input(placeholder, type = "text") {
    const el = document.createElement("input");
    el.placeholder = placeholder;
    el.type = type;
    el.required = true;
    return el;
  }

  const nickname = input("Nickname");
  const email = input("Email", "email");
  const password = input("Password", "password");
  const firstName = input("First Name");
  const lastName = input("Last Name");

  const age = document.createElement("input");
  age.type = "number";
  age.placeholder = "Age";
  age.required = true;

  const gender = document.createElement("select");
  ["Select...", "Male", "Female", "Other"].forEach((g) => {
    const opt = document.createElement("option");
    opt.value = g === "Select..." ? "" : g;
    opt.textContent = g;
    gender.appendChild(opt);
  });
  gender.required = true;

  const createBtn = document.createElement("button");
  createBtn.textContent = "Create Account";
  createBtn.className = "btn";

  const backBtn = document.createElement("button");
  backBtn.type = "button";
  backBtn.textContent = "Back to Login";
  backBtn.className = "btn-secondary";

  const result = document.createElement("div");

  form.append(
    nickname,
    email,
    password,
    firstName,
    lastName,
    age,
    gender,
    createBtn,
    backBtn
  );

  card.append(title, subtitle, form, result);
  container.appendChild(card);
  app.appendChild(container);

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    if (!gender.value) {
      result.textContent = "Please select gender.";
      return;
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      if (!gender.value) {
        result.textContent = "Please select gender.";
        return;
      }

      result.textContent = "Creating account...";

      const payload = {
        nickname: nickname.value.trim(),
        email: email.value.trim(),
        password: password.value,
        firstName: firstName.value.trim(),
        lastName: lastName.value.trim(),
        age: Number(age.value),
        gender: gender.value,
      };

      try {
        const res = await fetch("/api/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        result.textContent = data.message;

        if (res.ok) {
          setTimeout(() => navigate("login"), 800);
        }
      } catch (err) {
        result.textContent = "Server error. Is Go running?";
      }
    });
  });

  backBtn.addEventListener("click", () => {
    navigate("login");
  });
}

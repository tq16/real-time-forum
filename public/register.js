export const checker = (str) => {
  for (const char of str) {
    const code = char.charCodeAt(0);
    if (code < 32 || code > 126) {
      return false;
    }
  }
  return true;
};

export function renderRegister(app, navigate) {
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
  nickname.maxLength = 25;
  const email = input("Email", "email");
  const password = input("Password", "password");
  password.minLength = 8;
  password.maxLength = 15;
  const firstName = input("First Name");
  firstName.maxLength = 15;
  const lastName = input("Last Name");
  lastName.maxLength = 15;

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

      if (!checker(nickname.value.trim())) {
        result.textContent = "Invalid nickname.";
        return;
      }
      if (nickname.value.trim().length > 25) {
        result.textContent = "Nickname too long (max 25 chars).";
        return;
      }
      if (!checker(email.value.trim())) {
        result.textContent = "Invalid email.";
        return;
      }
      if (!/^[^@\s]+@gmail\.com$/i.test(email.value.trim())) {
        result.textContent = "Email must be a @gmail.com address.";
        return;
      }
      if (!checker(password.value)) {
        result.textContent = "Invalid password.";
        return;
      }
      if (password.value.length < 8 || password.value.length > 15) {
        result.textContent = "Password must be 8-15 characters.";
        return;
      }
      if (!/[A-Z]/.test(password.value) || !/[^A-Za-z0-9]/.test(password.value)) {
        result.textContent =
          "Password must include 1 uppercase letter and 1 special character.";
        return;
      }
      if (!checker(firstName.value.trim())) {
        result.textContent = "Invalid first name.";
        return;
      }
      if (firstName.value.trim().length > 15) {
        result.textContent = "First name too long (max 15 chars).";
        return;
      }
      if (!checker(lastName.value.trim())) {
        result.textContent = "Invalid last name.";
        return;
      }
      if (lastName.value.trim().length > 15) {
        result.textContent = "Last name too long (max 15 chars).";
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

        if (!res.ok) {
          if (res.status === 405) {
            navigate("error", {
              code: 405,
              title: "405 - Method not allowed",
              message: data?.message || "Method not allowed.",
            });
            return;
          }
          result.textContent = data.message;
          return;
        }

        result.textContent = data.message;
        setTimeout(() => navigate("login"), 800);
      } catch (err) {
        result.textContent = "Server error. Is Go running?";
      }
    });
  });

  backBtn.addEventListener("click", () => {
    navigate("login");
  });
}

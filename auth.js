const demoAccounts = [
  {
    id: "user-ana",
    name: "Ana Rivera",
    email: "ana@ritmo.demo",
    role: "user",
    salt: "b83db943ea43bfadc4cfc596bef79ad6",
    passwordHash: "407343a35c1be231289d329b9c87932993cddbfbfd9835b94bc5465e802ffc27",
  },
  {
    id: "user-leo",
    name: "Leo Cruz",
    email: "leo@ritmo.demo",
    role: "user",
    salt: "ee5d54e8e67240c64138caaf2046d208",
    passwordHash: "45da65847f5a54abd0bc2b0b080301d14f76249b61dfae96655bcf9aff5dca71",
  },
  {
    id: "user-admin",
    name: "Ritmo Admin",
    email: "admin@ritmo.demo",
    role: "admin",
    salt: "4dc70cbd22de43418b0228deb75ab878",
    passwordHash: "04752796e6510986504a154c8a266307d3fc90299430ed82246a53880bf27a08",
  },
];

function bytesFromHex(hex) {
  return new Uint8Array(hex.match(/.{2}/g).map((byte) => Number.parseInt(byte, 16)));
}

async function hashPassword(password, salt) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const hash = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: bytesFromHex(salt), iterations: 120000, hash: "SHA-256" },
    key,
    256,
  );
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function getCurrentUser() {
  const userId = sessionStorage.getItem("ritmo-demo-user");
  return demoAccounts.find((user) => user.id === userId) || null;
}

async function login(email, password) {
  const normalizedEmail = email.trim().toLocaleLowerCase();
  const account = demoAccounts.find((user) => user.email === normalizedEmail);
  if (!account) return null;

  const submittedHash = await hashPassword(password, account.salt);
  if (submittedHash !== account.passwordHash) return null;

  sessionStorage.setItem("ritmo-demo-user", account.id);
  return { id: account.id, name: account.name, email: account.email, role: account.role };
}

function logout() {
  sessionStorage.removeItem("ritmo-demo-user");
}

window.RitmoAuth = Object.freeze({ getCurrentUser, login, logout });

const loginForm = document.querySelector("#login-form");
if (loginForm) {
  if (getCurrentUser()) {
    window.location.replace("index.html");
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submitButton = loginForm.querySelector('[type="submit"]');
    const errorMessage = document.querySelector("#login-error");
    submitButton.disabled = true;
    errorMessage.hidden = true;

    try {
      const formData = new FormData(loginForm);
      const user = await login(formData.get("email").toString(), formData.get("password").toString());
      if (!user) {
        errorMessage.textContent = "Correo o contraseña incorrectos.";
        errorMessage.hidden = false;
        return;
      }

      window.location.href = "index.html";
    } catch (error) {
      console.error("No se pudo validar la cuenta de demostración:", error);
      errorMessage.textContent = "El navegador no pudo validar la cuenta. Usa Live Server y un navegador compatible.";
      errorMessage.hidden = false;
    } finally {
      submitButton.disabled = false;
    }
  });
}

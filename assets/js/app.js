"use strict";

/*
 * Static frontend only. Configure the matching backend endpoints before use.
 * Never put passwords, API secrets, privileged keys, or payment-verification
 * logic in this file. The backend must enforce authentication and authorization.
 */
const API = "/api";

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    credentials: "same-origin",
    cache: "no-store",
    ...options,
    headers: {
      "Accept": "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers
    }
  });

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json()
    : null;

  if (!response.ok) {
    const message = data && typeof data.message === "string"
      ? data.message
      : `Service request failed (${response.status}).`;
    throw new Error(message);
  }
  return data;
}

function setMessage(element, message, isError = false) {
  if (!element) return;
  element.textContent = message;
  element.classList.toggle("error", isError);
}

function formatRupees(amount) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(value);
}

function safeDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("en-IN");
}

function makeCell(text) {
  const td = document.createElement("td");
  td.textContent = String(text ?? "—");
  return td;
}

function serviceUnavailable(error) {
  return error instanceof TypeError
    ? "Account service is unavailable. Configure the secure backend before using this feature."
    : error.message;
}

async function submitJsonForm(form, path, successMessage, redirectTo) {
  const message = form.querySelector(".form-message");
  const button = form.querySelector('button[type="submit"]');
  const values = Object.fromEntries(new FormData(form).entries());

  if (button) button.disabled = true;
  setMessage(message, "Contacting secure service…");

  try {
    const result = await apiRequest(path, {
      method: "POST",
      body: JSON.stringify(values)
    });
    setMessage(message, result?.message || successMessage);
    form.reset();
    if (redirectTo) window.location.assign(redirectTo);
  } catch (error) {
    setMessage(message, serviceUnavailable(error), true);
  } finally {
    if (button) button.disabled = false;
  }
}

async function loadDashboard() {
  const message = document.querySelector("#dashboard-message");
  try {
    const data = await apiRequest("/me");
    document.querySelector("#member-name").textContent = data?.user?.name || "Member";
    document.querySelector("#member-email").textContent = data?.user?.email || "";
    document.querySelector("#wallet-balance").textContent = formatRupees(data?.wallet?.balance);
    document.querySelector("#account-status").textContent = "Signed in";
    setMessage(message, "");
  } catch (error) {
    document.querySelector("#member-name").textContent = "Account unavailable";
    document.querySelector("#wallet-balance").textContent = "—";
    setMessage(message, serviceUnavailable(error), true);
  }
}

async function loadDepositInstructions() {
  const image = document.querySelector("#deposit-qr");
  const message = document.querySelector("#qr-message");
  try {
    const data = await apiRequest("/deposit/instructions");
    const qrUrl = new URL(data?.qrImageUrl, window.location.origin);
    if (!["https:", "http:"].includes(qrUrl.protocol)) {
      throw new Error("The QR image URL is invalid.");
    }
    image.src = qrUrl.href;
    image.hidden = false;
    message.hidden = true;
  } catch (error) {
    image.hidden = true;
    message.hidden = false;
    setMessage(message, serviceUnavailable(error), true);
  }
}

async function loadHistory() {
  const message = document.querySelector("#history-message");
  const tbody = document.querySelector("#history-rows");
  try {
    const data = await apiRequest("/transactions");
    tbody.replaceChildren();
    const transactions = Array.isArray(data?.transactions) ? data.transactions : [];
    for (const transaction of transactions) {
      const row = document.createElement("tr");
      row.append(
        makeCell(safeDate(transaction.createdAt)),
        makeCell(transaction.reference),
        makeCell(formatRupees(transaction.amount)),
        makeCell(transaction.status)
      );
      tbody.append(row);
    }
    setMessage(message, transactions.length ? "" : "No transactions to display.");
  } catch (error) {
    setMessage(message, serviceUnavailable(error), true);
  }
}

async function loadAdmin() {
  const message = document.querySelector("#admin-message");
  const tbody = document.querySelector("#admin-rows");
  try {
    const data = await apiRequest("/admin/transactions");
    tbody.replaceChildren();
    const transactions = Array.isArray(data?.transactions) ? data.transactions : [];
    for (const transaction of transactions) {
      const row = document.createElement("tr");
      row.append(
        makeCell(safeDate(transaction.createdAt)),
        makeCell(transaction.memberName),
        makeCell(transaction.reference),
        makeCell(formatRupees(transaction.amount)),
        makeCell(transaction.status)
      );

      const actionCell = document.createElement("td");
      if (transaction.status === "pending") {
        const actions = document.createElement("div");
        actions.className = "table-action";
        for (const decision of ["approve", "reject"]) {
          const button = document.createElement("button");
          button.className = decision === "approve" ? "button" : "button button-outline";
          button.type = "button";
          button.textContent = decision === "approve" ? "Approve" : "Reject";
          button.addEventListener("click", () => reviewTransaction(transaction.id, decision, button));
          actions.append(button);
        }
        actionCell.append(actions);
      } else {
        actionCell.textContent = "—";
      }
      row.append(actionCell);
      tbody.append(row);
    }
    setMessage(message, transactions.length ? "" : "No pending transactions to display.");
  } catch (error) {
    setMessage(message, serviceUnavailable(error), true);
  }
}

async function reviewTransaction(id, decision, button) {
  if (!id || !window.confirm(`Submit ${decision} request? The backend must perform manual verification.`)) return;
  button.disabled = true;
  try {
    await apiRequest(`/admin/transactions/${encodeURIComponent(id)}/review`, {
      method: "POST",
      body: JSON.stringify({ decision })
    });
    await loadAdmin();
  } catch (error) {
    setMessage(document.querySelector("#admin-message"), serviceUnavailable(error), true);
    button.disabled = false;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("[data-year]").forEach((element) => {
    element.textContent = new Date().getFullYear();
  });

  document.querySelectorAll("[data-logout]").forEach((button) => {
    button.addEventListener("click", async () => {
      try {
        await apiRequest("/logout", { method: "POST" });
      } finally {
        window.location.assign("index.html");
      }
    });
  });

  document.querySelector("#login-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    submitJsonForm(event.currentTarget, "/login", "Signed in.", "dashboard.html");
  });

  document.querySelector("#register-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    submitJsonForm(event.currentTarget, "/register", "Account request submitted.", "login.html");
  });

  document.querySelector("#deposit-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const amount = Number(form.elements.amount.value);
    const message = form.querySelector(".form-message");

    if (!Number.isInteger(amount) || amount < 100 || amount > 50000) {
      setMessage(message, "Enter a whole-rupee amount between ₹100 and ₹50,000.", true);
      return;
    }
    submitJsonForm(
      form,
      "/deposit/submit",
      "Reference submitted for manual review. This is not payment confirmation.",
      null
    );
  });

  if (document.body.dataset.page === "dashboard") loadDashboard();
  if (document.body.dataset.page === "deposit") loadDepositInstructions();
  if (document.body.dataset.page === "history") loadHistory();
  if (document.body.dataset.page === "admin") loadAdmin();

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("service-worker.js").catch(() => {
      // The app remains usable online if service-worker registration is unavailable.
    });
  }
});

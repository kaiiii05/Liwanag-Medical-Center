const STORAGE_KEY = "lmh_users";
const SESSION_KEY = "lmh_current_user";
const APPOINTMENTS_KEY = "lmh_appointments";

/** Single scheduling fee for any appointment (demo — not a real charge). */
const APPOINTMENT_FEE_PHP = 500;

const SERVICE_CATALOG = [
  { id: "online-psychology", name: "Online Psychology Consultation (Video Call)", onlineConsult: true },
  { id: "emergency-care", name: "Emergency Care" },
  { id: "laboratory", name: "Laboratory" },
  { id: "radiology", name: "Radiology" },
  { id: "outpatient-clinic", name: "Outpatient Clinic" },
  { id: "maternity-pediatrics", name: "Maternity & Pediatrics" },
  { id: "rehabilitation", name: "Rehabilitation" }
];

function getServiceLabel(serviceId) {
  const found = SERVICE_CATALOG.find((s) => s.id === serviceId);
  return found ? found.name : serviceId;
}

function isOnlinePsychologyBooking(appt) {
  return appt.serviceId === "online-psychology" || appt.consultationMode === "online";
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function getAppointmentsStore() {
  const raw = localStorage.getItem(APPOINTMENTS_KEY);
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function saveAppointmentForUser(email, appointment) {
  const store = getAppointmentsStore();
  const list = store[email] || [];
  list.unshift({
    id: String(Date.now()),
    ...appointment,
    feePaid: false,
    createdAt: new Date().toISOString()
  });
  store[email] = list;
  localStorage.setItem(APPOINTMENTS_KEY, JSON.stringify(store));
}

function getLatestUnpaidAppointment(email) {
  const store = getAppointmentsStore();
  const list = [...(store[email] || [])];
  const unpaid = list.filter((a) => a.feePaid !== true);
  unpaid.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  return unpaid[0] || null;
}

function markAppointmentFeePaid(email, appointmentId) {
  const store = getAppointmentsStore();
  const list = store[email] || [];
  const next = list.map((a) =>
    a.id === appointmentId
      ? { ...a, feePaid: true, feePaidAt: new Date().toISOString() }
      : a
  );
  store[email] = next;
  localStorage.setItem(APPOINTMENTS_KEY, JSON.stringify(store));
}

function formatBookingDisplayDate(isoDate) {
  const [y, m, d] = isoDate.split("-");
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${monthNames[parseInt(m, 10) - 1]} ${parseInt(d, 10)}, ${y}`;
}

function formatBookingDisplayTime(time24) {
  const parts = time24.split(":");
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

function bookingStatusFromDate(dateStr) {
  const [y, mo, d] = dateStr.split("-").map((n) => parseInt(n, 10));
  const apptDay = new Date(y, mo - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  apptDay.setHours(0, 0, 0, 0);
  return apptDay < today ? "completed" : "upcoming";
}

function getUsers() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function saveUsers(users) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(users));
}

function showAlert(id, message, type) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove("error", "success");
  el.classList.add(type);
  el.style.display = "block";
  el.textContent = message;
}

function hideAlert(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.style.display = "none";
  el.textContent = "";
}

function setSession(email) {
  localStorage.setItem(SESSION_KEY, email);
}

function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

function currentUser() {
  const email = localStorage.getItem(SESSION_KEY);
  if (!email) return null;
  return getUsers().find((user) => user.email === email) || null;
}

function requireAuth() {
  if (!currentUser()) {
    window.location.href = "/login";
  }
}

/** Pages that include auth.js but must stay reachable without a session (sign-in / sign-up). */
function isPublicAuthPage() {
  const path = window.location.pathname || "";
  const href = window.location.href || "";
  const lastSegment = (path.split(/[/\\]/).pop() || href.split(/[/\\]/).pop() || "").toLowerCase();
  const normalized = lastSegment.endsWith(".html") ? lastSegment.slice(0, -5) : lastSegment;
  return normalized === "login" || normalized === "register";
}

function attachLogout() {
  const logoutBtn = document.getElementById("logoutBtn");
  if (!logoutBtn) return;
  logoutBtn.addEventListener("click", (event) => {
    event.preventDefault();
    clearSession();
    window.location.href = "/login";
  });
}

function setupRegisterPage() {
  const form = document.getElementById("registerForm");
  if (!form) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    hideAlert("registerAlert");

    const firstName = document.getElementById("firstName").value.trim();
    const lastName = document.getElementById("lastName").value.trim();
    const email = document.getElementById("email").value.trim().toLowerCase();
    const password = document.getElementById("password").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    if (!firstName || !lastName || !email || !password || !confirmPassword) {
      showAlert("registerAlert", "Please complete all fields.", "error");
      return;
    }

    if (password.length < 6) {
      showAlert("registerAlert", "Password must be at least 6 characters.", "error");
      return;
    }

    if (password !== confirmPassword) {
      showAlert("registerAlert", "Passwords do not match.", "error");
      return;
    }

    const users = getUsers();
    const exists = users.some((user) => user.email === email);
    if (exists) {
      showAlert("registerAlert", "This email is already registered.", "error");
      return;
    }

    users.push({
      firstName,
      lastName,
      email,
      password
    });

    saveUsers(users);
    showAlert("registerAlert", "Registration successful. Redirecting to login...", "success");
    form.reset();

    setTimeout(() => {
      window.location.href = "/login";
    }, 1200);
  });
}

function setupLoginPage() {
  const form = document.getElementById("loginForm");
  if (!form) return;

  const active = currentUser();
  if (active) {
    window.location.href = "/home";
    return;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    hideAlert("loginAlert");

    const email = document.getElementById("loginEmail").value.trim().toLowerCase();
    const password = document.getElementById("loginPassword").value;

    const users = getUsers();
    const user = users.find((item) => item.email === email && item.password === password);

    if (!user) {
      showAlert("loginAlert", "Invalid email or password.", "error");
      return;
    }

    setSession(user.email);
    showAlert("loginAlert", "Login successful. Redirecting...", "success");
    setTimeout(() => {
      window.location.href = "/home";
    }, 800);
  });
}

function setupProtectedPages() {
  if (!document.body.classList.contains("protected-page")) return;

  attachLogout();

  const user = currentUser();
  const profileNavLink = document.querySelector(".nav-profile-link");
  if (profileNavLink && user) {
    profileNavLink.setAttribute("aria-label", `Profile: ${user.firstName} ${user.lastName}`);
  }
}

function setupPaymentForm() {
  const form = document.getElementById("paymentForm");
  if (!form) return;

  const user = currentUser();
  const emptyEl = document.getElementById("paymentEmptyState");
  const wrapperEl = document.getElementById("paymentFormWrapper");
  const summaryEl = document.getElementById("paymentSummary");
  const hiddenId = document.getElementById("paymentAppointmentId");
  const firstInput = document.getElementById("first");
  const lastInput = document.getElementById("last");

  if (!user || !emptyEl || !wrapperEl || !summaryEl || !hiddenId) return;

  if (firstInput && lastInput) {
    firstInput.value = user.firstName || "";
    lastInput.value = user.lastName || "";
  }

  const unpaid = getLatestUnpaidAppointment(user.email);

  if (!unpaid) {
    emptyEl.style.display = "block";
    wrapperEl.style.display = "none";
    return;
  }

  emptyEl.style.display = "none";
  wrapperEl.style.display = "block";
  hiddenId.value = unpaid.id;

  const onlinePsych = isOnlinePsychologyBooking(unpaid);
  const feeTitle = onlinePsych ? "Online consultation booking fee" : "Appointment scheduling fee";

  summaryEl.innerHTML = `
    <p class="payment-summary-title">${feeTitle}</p>
    ${onlinePsych ? `<p class="payment-summary-format"><strong>Format:</strong> Video call</p>` : ""}
    <p class="payment-summary-detail"><strong>Service:</strong> ${escapeHtml(unpaid.serviceName || "")}</p>
    <p class="payment-summary-detail"><strong>Date:</strong> ${formatBookingDisplayDate(unpaid.date)}</p>
    <p class="payment-summary-detail"><strong>Time:</strong> ${formatBookingDisplayTime(unpaid.time)}</p>
    <p class="payment-summary-amount">Amount due: <strong>₱${APPOINTMENT_FEE_PHP}</strong></p>
  `;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const alertEl = document.getElementById("paymentAlert");
    if (!alertEl) return;

    const id = hiddenId.value;
    const latest = getLatestUnpaidAppointment(user.email);
    if (!latest || latest.id !== id) {
      alertEl.classList.remove("success");
      alertEl.classList.add("error");
      alertEl.style.display = "block";
      alertEl.textContent = "This booking was already paid or is no longer valid. Refresh the page.";
      return;
    }

    markAppointmentFeePaid(user.email, id);
    alertEl.classList.remove("error");
    alertEl.classList.add("success");
    alertEl.style.display = "block";
    alertEl.textContent = `Appointment Fee of ₱${APPOINTMENT_FEE_PHP} recorded. Thank you.`;
    form.reset();
    if (firstInput && lastInput) {
      firstInput.value = user.firstName || "";
      lastInput.value = user.lastName || "";
    }

    const stillUnpaid = getLatestUnpaidAppointment(user.email);
    if (!stillUnpaid) {
      setTimeout(() => {
        window.location.href = "/profile";
      }, 1400);
    } else {
      setTimeout(() => {
        window.location.reload();
      }, 1200);
    }
  });
}

function setupAppointmentForm() {
  const form = document.getElementById("appointmentForm");
  if (!form) return;

  const serviceSelect = document.getElementById("appointmentService");
  const dateInput = document.getElementById("appointmentDate");
  if (!serviceSelect || !dateInput) return;

  SERVICE_CATALOG.forEach(({ id, name }) => {
    const opt = document.createElement("option");
    opt.value = id;
    opt.textContent = name;
    serviceSelect.appendChild(opt);
  });

  const params = new URLSearchParams(window.location.search);
  const pre = params.get("service");
  if (pre && SERVICE_CATALOG.some((s) => s.id === pre)) {
    serviceSelect.value = pre;
  }

  const today = new Date().toISOString().slice(0, 10);
  dateInput.min = today;

  const onlineNotice = document.getElementById("onlineConsultNotice");
  function syncOnlineConsultNotice() {
    if (!onlineNotice) return;
    const on = serviceSelect.value === "online-psychology";
    onlineNotice.style.display = on ? "block" : "none";
    onlineNotice.toggleAttribute("hidden", !on);
  }
  serviceSelect.addEventListener("change", syncOnlineConsultNotice);
  syncOnlineConsultNotice();

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    hideAlert("appointmentAlert");

    const user = currentUser();
    if (!user) {
      window.location.href = "/login";
      return;
    }

    const serviceId = serviceSelect.value;
    const date = dateInput.value;
    const time = document.getElementById("appointmentTime").value;
    const notes = document.getElementById("appointmentNotes").value.trim();
    const onlinePsych = serviceId === "online-psychology";

    if (!serviceId || !date || !time) {
      showAlert("appointmentAlert", "Please select a service, date, and time.", "error");
      return;
    }

    saveAppointmentForUser(user.email, {
      serviceId,
      serviceName: getServiceLabel(serviceId),
      date,
      time,
      notes,
      consultationMode: onlinePsych ? "online" : "in-person"
    });

    const payMsg = onlinePsych
      ? "Session booked. Pay the Consultation Fee to confirm your video call..."
      : "Appointment booked. Continue to pay the Appointment Fee...";
    showAlert("appointmentAlert", payMsg, "success");
    setTimeout(() => {
      window.location.href = "/payment";
    }, 900);
  });
}

function setupProfileBookings() {
  const bookingList = document.getElementById("bookingList");
  const profileNameEl = document.getElementById("profileName");
  if (!bookingList || !profileNameEl) return;

  const user = currentUser();
  if (!user) return;

  profileNameEl.textContent = `${user.firstName} ${user.lastName}`;

  const store = getAppointmentsStore();
  const items = [...(store[user.email] || [])];

  bookingList.innerHTML = "";

  if (items.length === 0) {
    const p = document.createElement("p");
    p.className = "booking-empty muted";
    p.appendChild(document.createTextNode("No appointments yet. "));
    const link = document.createElement("a");
    link.href = "services/appointment.html";
    link.textContent = "Book an appointment";
    p.appendChild(link);
    p.appendChild(document.createTextNode(" from Services."));
    bookingList.appendChild(p);
    return;
  }

  items.sort((a, b) => {
    const da = `${a.date}T${a.time || "00:00"}`;
    const db = `${b.date}T${b.time || "00:00"}`;
    return db.localeCompare(da);
  });

  items.forEach((appt) => {
    const status = bookingStatusFromDate(appt.date);
    const feePaid = appt.feePaid === true;
    const onlinePsych = isOnlinePsychologyBooking(appt);
    const formatLine = onlinePsych
      ? `<p><strong>Format:</strong> <span class="consult-badge">Video call</span></p>`
      : "";
    const feeLabel = onlinePsych ? "Consultation Fee" : "Appointment Fee";
    const feeLine = feePaid
      ? `<p><strong>${feeLabel}:</strong> <span class="fee-status fee-status--paid">Paid</span></p>`
      : `<p><strong>${feeLabel}:</strong> <span class="fee-status fee-status--unpaid">Unpaid</span> · <a class="fee-pay-link" href="payment.html">Pay ₱${APPOINTMENT_FEE_PHP}</a></p>`;
    const card = document.createElement("div");
    card.className = "booking-card";
    card.innerHTML = `
      <p><strong>Date:</strong> ${formatBookingDisplayDate(appt.date)}</p>
      <p><strong>Time:</strong> ${formatBookingDisplayTime(appt.time)}</p>
      <p><strong>Service:</strong> ${escapeHtml(appt.serviceName || "")}</p>
      ${formatLine}
      ${feeLine}
      ${appt.notes ? `<p><strong>Notes:</strong> ${escapeHtml(appt.notes)}</p>` : ""}
      <p><strong>Visit status:</strong> <span class="status ${status}">${status === "upcoming" ? "Upcoming" : "Completed"}</span></p>
    `;
    bookingList.appendChild(card);
  });
}

function setupSearchBar() {
  const searchBar = document.getElementById("searchBar");
  const searchIcon = document.getElementById("searchIcon");
  const searchInput = document.getElementById("searchInput");

  if (!searchIcon || !searchBar) return;

  searchIcon.addEventListener("click", () => {
    searchBar.classList.toggle("active");
    if (searchBar.classList.contains("active")) {
      searchInput.focus();
    }
  });

  // Close search bar when clicking outside
  document.addEventListener("click", (e) => {
    if (!searchBar.contains(e.target)) {
      searchBar.classList.remove("active");
    }
  });

  // Handle Enter key to close
  searchInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      // Perform search here (for now, just close)
      e.preventDefault();
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  if (!isPublicAuthPage()) {
    requireAuth();
  }

  setupRegisterPage();
  setupLoginPage();
  setupProtectedPages();
  setupProfileBookings();
  setupAppointmentForm();
  setupPaymentForm();
  setupSearchBar();
});

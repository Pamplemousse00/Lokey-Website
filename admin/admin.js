(() => {
  const loginCard = document.getElementById("loginCard");
  const dashboard = document.getElementById("dashboard");
  const loginForm = document.getElementById("loginForm");
  const adminKeyInput = document.getElementById("adminKey");
  const adminSession = document.getElementById("adminSession");
  const adminActorDisplay = document.getElementById("adminActorDisplay");
  const loginStatus = document.getElementById("loginStatus");
  const dashboardStatus = document.getElementById("dashboardStatus");
  const reviewList = document.getElementById("reviewList");
  const reviewStatusFilter = document.getElementById("reviewStatusFilter");
  const reviewSectionTitle = document.getElementById("reviewSectionTitle");
  const reviewSectionDescription = document.getElementById("reviewSectionDescription");
  const vehicleRequestList = document.getElementById("vehicleRequestList");
  const batteryChart = document.getElementById("batteryChart");
  const compatibilityForm = document.getElementById("compatibilityForm");
  const compatibilityYear = document.getElementById("compatibilityYear");
  const compatibilityMake = document.getElementById("compatibilityMake");
  const compatibilityModel = document.getElementById("compatibilityModel");
  const compatibilityFromYear = document.getElementById("compatibilityFromYear");
  const compatibilityToYear = document.getElementById("compatibilityToYear");
  const compatibilityStatus = document.getElementById("compatibilityStatus");
  const compatibilityBattery = document.getElementById("compatibilityBattery");
  const compatibilityBatteryChoices = document.getElementById("compatibilityBatteryChoices");
  const compatibilityStatusMessage = document.getElementById("compatibilityStatusMessage");
  const compatibilityRecordList = document.getElementById("compatibilityRecordList");
  const compatibilityRecordCount = document.getElementById("compatibilityRecordCount");
  const compatibilityVehicleId = document.getElementById("compatibilityVehicleId");
  const compatibilitySelectedRecord = document.getElementById("compatibilitySelectedRecord");
  const compatibilitySaveButton = document.getElementById("compatibilitySaveButton");
  const addVehicleForm = document.getElementById("addVehicleForm");
  const addVehicleFromYear = document.getElementById("addVehicleFromYear");
  const addVehicleToYear = document.getElementById("addVehicleToYear");
  const addVehicleMake = document.getElementById("addVehicleMake");
  const addVehicleModel = document.getElementById("addVehicleModel");
  const addVehicleStatus = document.getElementById("addVehicleStatus");
  const addVehicleBattery = document.getElementById("addVehicleBattery");
  const addVehicleBatteryChoices = document.getElementById("addVehicleBatteryChoices");
  const addVehicleStatusMessage = document.getElementById("addVehicleStatusMessage");
  const refreshButton = document.getElementById("refreshButton");
  const logoutButton = document.getElementById("logoutButton");
  const auditLogList = document.getElementById("auditLogList");
  const exportActions = document.getElementById("exportActions");
  const exportStatus = document.getElementById("exportStatus");
  const launchNotificationList = document.getElementById("launchNotificationList");
  const launchNotificationSummary = document.getElementById("launchNotificationSummary");
  const launchSubscriberCount = document.getElementById("launchSubscriberCount");

  const adminTabs = [...document.querySelectorAll("[data-admin-tab]")];
  function selectAdminTab(key, focus = false) {
    if (!adminTabs.some(tab => tab.dataset.adminTab === key)) key = "overview";
    if (key === "checks") loadChecks();
    for (const tab of adminTabs) {
      const active = tab.dataset.adminTab === key;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      document.getElementById(tab.getAttribute("aria-controls")).hidden = !active;
      if (active && focus) tab.focus();
    }
  }
  adminTabs.forEach((tab, index) => {
    tab.addEventListener("click", () => selectAdminTab(tab.dataset.adminTab));
    tab.addEventListener("keydown", event => {
      const next = { ArrowRight: (index + 1) % adminTabs.length,
        ArrowLeft: (index + adminTabs.length - 1) % adminTabs.length,
        Home: 0, End: adminTabs.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      selectAdminTab(adminTabs[next].dataset.adminTab, true);
    });
  });

  let vehicleRequests = [];
  let compatibilityRecords = [];
  let compatibilityCatalogue = null;
  let testerResults = [];
  const testerResultList = document.getElementById("testerResultList");
  const testerResultCount = document.getElementById("testerResultCount");

  const escapeHTML = (value) => String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

  const dateText = (value) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value || "") : date.toLocaleString("en-CA");
  };

  const getKey = () => sessionStorage.getItem("lokeyAdminApiKey") || "";

  async function api(path, options = {}) {
    const key = getKey();
    const response = await fetch(path, {
      ...options,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${key}`,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {}),
      },
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
    return result;
  }

  function renderMetrics(metrics = {}) {
    document.getElementById("cartEventCount").textContent = Number(metrics.addEvents || 0).toLocaleString("en-CA");
    document.getElementById("cartUnitCount").textContent = Number(metrics.unitsAdded || 0).toLocaleString("en-CA");
    document.getElementById("cart24hCount").textContent = Number(metrics.events24h || 0).toLocaleString("en-CA");
    document.getElementById("cart7dCount").textContent = Number(metrics.events7d || 0).toLocaleString("en-CA");
  }

  const sourceText = (value) => {
    const text = String(value || "").trim();
    if (!text) return "Not provided";
    try {
      const url = new URL(text);
      return `${url.pathname || "/"}${url.search || ""}`;
    } catch {
      return text;
    }
  };

  function renderLaunchNotifications(notifications = [], stats = {}, diagnosticsAvailable = true) {
    const subscribed = Number(stats.subscribed || 0);
    const total = Number(stats.total || notifications.length || 0);
    const subscribed7d = Number(stats.subscribed7d || 0);

    launchSubscriberCount.textContent = subscribed.toLocaleString("en-CA");
    launchNotificationSummary.textContent = `${total.toLocaleString("en-CA")} total · ${subscribed7d.toLocaleString("en-CA")} in last 7 days${diagnosticsAvailable ? "" : " · Email diagnostics unavailable (run Migration V7)"}`;

    launchNotificationList.innerHTML = notifications.length
      ? notifications.map((entry) => `
          <tr>
            <td>${escapeHTML(dateText(entry.subscribed_at))}</td>
            <td><strong>${escapeHTML(entry.email)}</strong></td>
            <td><span class="status-badge ${entry.status === "subscribed" ? "status-verified" : "status-incompatible"}">${escapeHTML(entry.status)}</span></td>
            <td class="launch-source">${escapeHTML(sourceText(entry.page_url))}</td>
            <td>${escapeHTML(entry.alert ? (entry.alert.status === "sent" ? "Accepted by Resend" : entry.alert.status) : "Not recorded")}${entry.alert?.error ? `<div>${escapeHTML(entry.alert.error)}</div>` : ""}${entry.alert?.provider_id ? `<div>${escapeHTML(entry.alert.provider_id)}</div>` : ""}</td>
            <td><button class="row-action delete" type="button" data-launch-delete="${Number(entry.id)}" data-email="${escapeHTML(entry.email)}">Delete</button></td>
          </tr>
        `).join("")
      : '<tr><td colspan="6">No Notify Me signups yet.</td></tr>';
  }

  const actionLabel = (action) => ({
    "review.approved": "Review approved",
    "review.approved_verified": "Review approved + verified",
    "review.rejected": "Review rejected",
    "review.deleted": "Review deleted",
    "launch_notification.deleted": "Notify Me signup deleted",
    "vehicle_request.deleted": "Vehicle request deleted",
    "vehicle.created": "Vehicle added",
    "vehicle.updated": "Vehicle updated",
    "vehicle.deleted": "Vehicle deleted",
    "compatibility.created": "Legacy compatibility created",
    "compatibility.updated": "Legacy compatibility updated",
    "compatibility.deleted": "Legacy compatibility deleted",
  }[action] || String(action || "").replaceAll("_", " ").replaceAll(".", " · "));

  function renderAuditLog(entries) {
    auditLogList.innerHTML = entries.length
      ? entries.map((entry) => `
          <tr>
            <td>${escapeHTML(dateText(entry.created_at))}</td>
            <td><strong>${escapeHTML(entry.actor)}</strong></td>
            <td>${escapeHTML(actionLabel(entry.action))}</td>
            <td>${escapeHTML(`${entry.entity_type || "record"}${entry.entity_id ? ` #${entry.entity_id}` : ""}`)}</td>
            <td>${escapeHTML(entry.summary)}</td>
          </tr>
        `).join("")
      : '<tr><td colspan="5">No admin changes have been recorded yet.</td></tr>';
  }

  async function refreshAuditLog() {
    const result = await api("/api/admin/audit-log");
    renderAuditLog(result.entries || []);
  }

  async function downloadCsv(dataset, button) {
    const originalText = button.textContent;
    button.disabled = true;
    button.textContent = "Preparing…";
    exportStatus.textContent = "";
    try {
      const response = await fetch(`/api/admin/export/${encodeURIComponent(dataset)}`, {
        headers: {
          Accept: "text/csv",
          Authorization: `Bearer ${getKey()}`,
          },
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || `Export failed (${response.status}).`);
      }
      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") || "";
      const filename = disposition.match(/filename="?([^";]+)"?/i)?.[1] || `lokey-${dataset}.csv`;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      exportStatus.textContent = `${filename} downloaded.`;
      exportStatus.classList.add("success");
    } catch (error) {
      exportStatus.textContent = error.message;
      exportStatus.classList.remove("success");
    } finally {
      button.disabled = false;
      button.textContent = originalText;
    }
  }

  const reviewStatusCopy = {
    pending: ["Pending reviews", "Approve a review before it appears publicly."],
    approved: ["Approved reviews", "These reviews are currently visible on the storefront."],
    rejected: ["Rejected reviews", "Rejected reviews remain stored until you delete them."],
    all: ["All reviews", "View every review record and permanently delete one when needed."],
  };

  function renderReviews(reviews) {
    const status = reviewStatusFilter?.value || "pending";
    const [title, description] = reviewStatusCopy[status] || reviewStatusCopy.pending;
    reviewSectionTitle.textContent = title;
    reviewSectionDescription.textContent = description;

    if (!reviews.length) {
      reviewList.innerHTML = `<div class="empty">No ${escapeHTML(status === "all" ? "reviews" : `${status} reviews`)}.</div>`;
      return;
    }

    reviewList.innerHTML = reviews.map((review) => {
      const moderationStatus = String(review.moderation_status || "pending");
      const moderationActions = moderationStatus === "pending"
        ? `
          <button class="approve" data-action="approve" type="button">Approve</button>
          <button class="approve-verified" data-action="approve-verified" type="button">Approve + verified</button>
          <button class="reject" data-action="reject" type="button">Reject</button>`
        : "";

      return `
      <article class="review-admin-card" data-review-id="${Number(review.id)}">
        <div class="review-meta">
          <span class="review-stars">${"★".repeat(Number(review.rating) || 0)}${"☆".repeat(5 - (Number(review.rating) || 0))}</span>
          <strong>${escapeHTML(review.name)}</strong>
          <span>${escapeHTML(review.country)}</span>
          <span>${escapeHTML(dateText(review.created_at))}</span>
          <span class="review-status review-status-${escapeHTML(moderationStatus)}">${escapeHTML(moderationStatus)}</span>
        </div>
        <h3>${escapeHTML(review.title)}</h3>
        <blockquote>${escapeHTML(review.body)}</blockquote>
        <p class="review-vehicle-admin">Vehicle: ${escapeHTML(review.vehicle || "Not provided")}</p>
        <div class="review-private">
          <span><strong>Order:</strong> ${escapeHTML(review.order_number || "Not provided")}</span>
          <span><strong>Email:</strong> ${escapeHTML(review.purchase_email || "Not provided")}</span>
        </div>
        <div class="review-actions">
          ${moderationActions}
          <button class="delete-review" data-action="delete" type="button">Delete permanently</button>
        </div>
      </article>`;
    }).join("");
  }

  async function loadReviews() {
    const status = reviewStatusFilter?.value || "pending";
    const result = await api(`/api/admin/reviews?status=${encodeURIComponent(status)}`);
    renderReviews(result.reviews || []);
  }

  const batteryNames = (value) => {
    const text = String(value || "").trim();
    const matches = text.match(/\b(?:CR|BR|DL|ECR|LIR)\s*-?\s*\d{4}\b/gi) || [];
    const normalized = matches.map((item) => item.toUpperCase().replace(/[\s-]+/g, ""));
    if (normalized.length) return [...new Set(normalized)];
    if (text && !/^unknown$/i.test(text)) return [...new Set(text.split(/[,+/&]|\bor\b/gi).map((item) => item.trim()).filter(Boolean))];
    return [];
  };

  const batteryButtons = (group) => [...group.querySelectorAll(".battery-choice[data-battery-size]")];

  function setBatteryField(input, group, value) {
    const text = String(value || "").trim();
    input.value = text;
    const selected = new Set(batteryNames(text));
    batteryButtons(group).forEach((button) => {
      const active = selected.has(button.dataset.batterySize);
      button.setAttribute("aria-pressed", String(active));
      button.classList.toggle("is-selected", active);
    });
  }

  function bindBatterySelector(group, input, statusElement) {
    group.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-battery-size]");
      if (!button) return;
      const active = button.getAttribute("aria-pressed") !== "true";
      button.setAttribute("aria-pressed", String(active));
      button.classList.toggle("is-selected", active);
      input.value = batteryButtons(group)
        .filter((item) => item.getAttribute("aria-pressed") === "true")
        .map((item) => item.dataset.batterySize)
        .join(" + ");
      statusElement.textContent = "";
      statusElement.classList.remove("success");
    });
  }

  function renderBatteryChart(requests) {
    const counts = new Map();
    requests.forEach((request) => {
      batteryNames(request.battery_sizes).forEach((size) => {
        counts.set(size, (counts.get(size) || 0) + 1);
      });
    });

    const entries = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    if (!entries.length) {
      batteryChart.innerHTML = '<div class="empty">No battery sizes have been recorded yet.</div>';
      return;
    }

    const max = Math.max(...entries.map(([, count]) => count), 1);
    batteryChart.innerHTML = entries.map(([size, count]) => `
      <div class="battery-bar-row">
        <span class="battery-bar-label">${escapeHTML(size)}</span>
        <div class="battery-bar-track" aria-label="${escapeHTML(size)}: ${count} requests">
          <div class="battery-bar-fill" style="width:${Math.max(4, (count / max) * 100)}%"></div>
        </div>
        <span class="battery-bar-count">${count}</span>
      </div>
    `).join("");
  }

  function renderVehicleRequests(requests) {
    vehicleRequests = requests;
    renderBatteryChart(requests);
    vehicleRequestList.innerHTML = requests.length
      ? requests.map((request) => `
          <tr data-vehicle-request-id="${Number(request.id)}">
            <td>${escapeHTML(dateText(request.submitted_at))}</td>
            <td>${escapeHTML(request.year)}</td>
            <td>${escapeHTML(request.make)}</td>
            <td>${escapeHTML(request.model)}</td>
            <td>${escapeHTML(request.battery_sizes || "Unknown")}</td>
            <td>${escapeHTML(request.status)}</td>
            <td>
              <div class="row-actions">
                <button class="row-action use" data-request-action="use" type="button">Use</button>
                <button class="row-action delete" data-request-action="delete" type="button">Delete</button>
              </div>
            </td>
          </tr>
        `).join("")
      : '<tr><td colspan="7">No vehicle requests yet.</td></tr>';
  }

  const statusLabel = (status) => ({
    verified: "Yes",
    compatible: "Probably",
    conditional: "Probably",
    incompatible: "No",
  }[status] || status);

  const adminStatusValue = (status) => status === "verified"
    ? "verified"
    : status === "incompatible"
      ? "incompatible"
      : "probably";

  function renderCompatibilityRecords(records) {
    compatibilityRecords = records;
    compatibilityRecordCount.textContent = `${records.length} ${records.length === 1 ? "record" : "records"}`;
    compatibilityRecordList.innerHTML = records.length
      ? records.map((record) => `
          <tr data-compatibility-id="${Number(record.id)}">
            <td>${escapeHTML(`${record.year} ${record.make} ${record.model}`)}</td>
            <td>${escapeHTML(record.battery_sizes)}</td>
            <td><span class="status-badge status-${escapeHTML(record.status)}">${escapeHTML(statusLabel(record.status))}</span></td>
            <td>${escapeHTML(dateText(record.updated_at))}</td>
            <td>
              <div class="row-actions">
                <button class="row-action use" data-compatibility-action="edit" type="button">Edit</button>
                <button class="row-action delete" data-compatibility-action="delete" type="button">Delete</button>
              </div>
            </td>
          </tr>
        `).join("")
      : '<tr><td colspan="5">No admin catalogue changes yet.</td></tr>';
  }

  function renderTesterResults(records, available = true) {
    testerResults = records;
    testerResultCount.textContent = available ? `${records.length} ${records.length === 1 ? "vehicle" : "vehicles"}${records.length === 500 ? " (latest 500)" : ""}` : "Unavailable — check Migration V8";
    testerResultList.innerHTML = records.length ? records.map((record, index) => `
      <tr><td>${escapeHTML(`${record.year} ${record.make} ${record.model}`)}</td>
      <td>${Number(record.working_count || 0)}</td><td>${Number(record.not_working_count || 0)}</td><td>${Number(record.inconclusive_count || 0)}</td>
      <td>${escapeHTML(record.status ? statusLabel(record.status) : "Not in catalogue")}</td>
      <td>${escapeHTML(dateText(record.last_reported_at))}</td>
      <td><button type="button" class="row-action use" data-tester-result="${index}">${record.vehicle_id ? "Review" : "Add vehicle"}</button></td></tr>`).join("")
      : `<tr><td colspan="7">${available ? "No tester results recorded yet." : "Tester results are unavailable. Run Migration V8."}</td></tr>`;
  }
  testerResultList.addEventListener("click", async event => {
    const button = event.target.closest("[data-tester-result]");
    if (!button) return;
    const record = testerResults[Number(button.dataset.testerResult)];
    if (!record) return;
    try {
      if (record.vehicle_id) await selectExistingVehicle(record);
      else await useVehicleRequest(record);
    } catch (error) { dashboardStatus.textContent = error.message; }
  });

  const fillSelect = (select, values, placeholder) => {
    select.innerHTML = `<option value="">${escapeHTML(placeholder)}</option>` +
      values.map((value) => `<option value="${escapeHTML(value)}">${escapeHTML(value)}</option>`).join("");
  };

  async function loadCompatibilityCatalogue(force = false) {
    if (compatibilityCatalogue && !force) return compatibilityCatalogue;
    const response = await fetch(`/api/compatibility${force ? `?refresh=${Date.now()}` : ""}`, {
      headers: { Accept: "application/json" },
      cache: force ? "no-store" : "default",
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Could not load the vehicle catalogue.");
    compatibilityCatalogue = result;
    const years = Array.isArray(result.years) ? result.years.map(String) : [];
    fillSelect(compatibilityYear, years, "Select year");
    return result;
  }

  const makesForYear = (year) => (compatibilityCatalogue?.makes || [])
    .filter((make) => make.models.some((model) => year >= Number(model.from) && year <= Number(model.to)))
    .map((make) => make.name)
    .sort((a, b) => a.localeCompare(b));

  const modelsFor = (year, makeName) => {
    const make = (compatibilityCatalogue?.makes || []).find((entry) => entry.name === makeName);
    if (!make) return [];
    return [...new Set(make.models
      .filter((model) => year >= Number(model.from) && year <= Number(model.to))
      .map((model) => model.name))]
      .sort((a, b) => a.localeCompare(b));
  };

  function clearExistingVehicleEditor(message = "Select a vehicle") {
    compatibilityVehicleId.value = "";
    compatibilityFromYear.value = "";
    compatibilityToYear.value = "";
    compatibilityFromYear.disabled = true;
    compatibilityToYear.disabled = true;
    compatibilityStatus.value = "";
    compatibilityStatus.disabled = true;
    compatibilityBattery.value = "";
    compatibilityBattery.disabled = true;
    setBatteryField(compatibilityBattery, compatibilityBatteryChoices, "");
    compatibilitySaveButton.disabled = true;
    compatibilitySelectedRecord.textContent = message;
  }

  function populateMakes() {
    const year = Number(compatibilityYear.value);
    fillSelect(compatibilityMake, year ? makesForYear(year) : [], "Select make");
    fillSelect(compatibilityModel, [], "Select model");
    compatibilityMake.disabled = !year;
    compatibilityModel.disabled = true;
    clearExistingVehicleEditor();
  }

  function populateModels() {
    const year = Number(compatibilityYear.value);
    const make = compatibilityMake.value;
    fillSelect(compatibilityModel, year && make ? modelsFor(year, make) : [], "Select model");
    compatibilityModel.disabled = !(year && make);
    clearExistingVehicleEditor();
  }

  async function loadSelectedVehicle() {
    const year = Number(compatibilityYear.value);
    const make = compatibilityMake.value;
    const model = compatibilityModel.value;
    if (!year || !make || !model) {
      clearExistingVehicleEditor();
      return;
    }

    clearExistingVehicleEditor("Loading vehicle...");
    try {
      const url = new URL("/api/compatibility", window.location.origin);
      url.searchParams.set("year", String(year));
      url.searchParams.set("make", make);
      url.searchParams.set("model", model);
      url.searchParams.set("refresh", String(Date.now()));
      const response = await fetch(url, { headers: { Accept: "application/json" }, cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not load this vehicle.");
      if (!result.result) throw new Error("This vehicle is no longer in the database. Refresh the catalogue.");

      const record = result.result;
      compatibilityVehicleId.value = String(record.id);
      compatibilityFromYear.value = String(record.year);
      compatibilityToYear.value = String(record.year);
      compatibilityFromYear.disabled = false;
      compatibilityToYear.disabled = false;
      compatibilityStatus.value = adminStatusValue(record.status);
      compatibilityStatus.disabled = false;
      compatibilityBattery.disabled = false;
      setBatteryField(compatibilityBattery, compatibilityBatteryChoices, record.battery || record.keyFobBattery || "");
      compatibilitySaveButton.disabled = false;
      compatibilitySelectedRecord.textContent = `Database row #${record.id}`;
      compatibilityStatusMessage.textContent = "";
    } catch (error) {
      clearExistingVehicleEditor("Could not load vehicle");
      compatibilityStatusMessage.textContent = error.message;
      compatibilityStatusMessage.classList.remove("success");
    }
  }

  const ensureOption = (select, value) => {
    if (!value) return;
    if (![...select.options].some((option) => option.value === String(value))) {
      select.add(new Option(String(value), String(value)));
    }
  };

  async function selectExistingVehicle(record) {
    await loadCompatibilityCatalogue();
    ensureOption(compatibilityYear, record.year);
    compatibilityYear.value = String(record.year);
    populateMakes();
    ensureOption(compatibilityMake, record.make);
    compatibilityMake.value = record.make;
    populateModels();
    ensureOption(compatibilityModel, record.model);
    compatibilityModel.value = record.model;
    await loadSelectedVehicle();
    selectAdminTab("catalogue");
    document.getElementById("compatibilityManager").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function useVehicleRequest(request) {
    await loadCompatibilityCatalogue();
    const year = Number(request.year);
    const isListed = makesForYear(year).includes(request.make) && modelsFor(year, request.make).includes(request.model);
    if (isListed) {
      await selectExistingVehicle(request);
      setBatteryField(compatibilityBattery, compatibilityBatteryChoices, request.battery_sizes || compatibilityBattery.value);
      compatibilityStatusMessage.textContent = "Vehicle request loaded. Review the battery and result, then save changes.";
      return;
    }

    addVehicleFromYear.value = String(year || "");
    addVehicleToYear.value = String(year || "");
    addVehicleMake.value = request.make || "";
    addVehicleModel.value = request.model || "";
    addVehicleStatus.value = "";
    setBatteryField(addVehicleBattery, addVehicleBatteryChoices, request.battery_sizes || "");
    addVehicleStatusMessage.textContent = "Vehicle request loaded. Choose a result and confirm the battery before adding it.";
    addVehicleStatusMessage.classList.remove("success");
    selectAdminTab("catalogue");
    document.getElementById("addVehiclePanel").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function refreshManagedVehicles() {
    const result = await api("/api/admin/vehicles");
    renderCompatibilityRecords(result.records || []);
    renderTesterResults(result.testerCounts || [], result.testerCountsAvailable);
  }

  async function loadChecks() {
    const summary = document.getElementById("checks-summary");
    const top = document.getElementById("checks-top");
    const recent = document.getElementById("checks-recent");
    summary.textContent = "Loading checks…";
    top.replaceChildren();
    recent.replaceChildren();
    const row = values => "<tr>" + values.map(value => `<td>${escapeHTML(value ?? "—")}</td>`).join("") + "</tr>";
    try {
      const data = await api("/api/admin/compatibility-checks");
      summary.textContent = `${data.stats.total} checks overall · ${data.stats.week} in the last 7 days · ${data.stats.tabs} recorded tabs overall`;
      top.innerHTML = data.top.map(v => row([v.make,v.model,v.checks,v.tabs,dateText(v.latest)])).join("") ||
        '<tr><td colspan="5">No checks yet.</td></tr>';
      recent.innerHTML = data.recent.map(v => row([dateText(v.checked_at),v.year,v.make,v.model,v.result,v.battery,v.country,v.tab_id?.slice(0,8)])).join("") ||
        '<tr><td colspan="8">No checks yet.</td></tr>';
    } catch (error) { summary.textContent = error.message; }
  }

  async function loadDashboard() {
    if (!document.getElementById("panel-checks").hidden) loadChecks();
    dashboardStatus.textContent = "Loading…";
    try {
      await loadCompatibilityCatalogue();
      const [reviewResult, vehicleResult, compatibilityResult, metricResult, auditResult, launchResult] = await Promise.all([
        api(`/api/admin/reviews?status=${encodeURIComponent(reviewStatusFilter?.value || "pending")}`),
        api("/api/admin/vehicle-requests"),
        api("/api/admin/vehicles"),
        api("/api/admin/cart-metrics"),
        api("/api/admin/audit-log"),
        api("/api/admin/launch-notifications"),
      ]);
      renderReviews(reviewResult.reviews || []);
      renderVehicleRequests(vehicleResult.requests || []);
      renderCompatibilityRecords(compatibilityResult.records || []);
      renderTesterResults(compatibilityResult.testerCounts || [], compatibilityResult.testerCountsAvailable);
      renderMetrics(metricResult.metrics || {});
      renderAuditLog(auditResult.entries || []);
      renderLaunchNotifications(launchResult.notifications || [], launchResult.stats || {}, launchResult.alertDiagnosticsAvailable);
      adminActorDisplay.textContent = `Signed in as ${metricResult.actor || "Administrator"}`;
      dashboardStatus.textContent = "";
      loginCard.hidden = true;
      dashboard.hidden = false;
      adminSession.hidden = false;
    } catch (error) {
      dashboardStatus.textContent = error.message;
      loginStatus.textContent = error.message;
      loginCard.hidden = false;
      dashboard.hidden = true;
      adminSession.hidden = true;
      throw error;
    }
  }

  reviewStatusFilter?.addEventListener("change", () => {
    dashboardStatus.textContent = "Loading reviews…";
    loadReviews()
      .then(() => { dashboardStatus.textContent = ""; })
      .catch((error) => { dashboardStatus.textContent = error.message; });
  });

  compatibilityYear.addEventListener("change", populateMakes);
  compatibilityMake.addEventListener("change", populateModels);
  compatibilityModel.addEventListener("change", () => loadSelectedVehicle());
  bindBatterySelector(compatibilityBatteryChoices, compatibilityBattery, compatibilityStatusMessage);
  bindBatterySelector(addVehicleBatteryChoices, addVehicleBattery, addVehicleStatusMessage);

  compatibilityForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!compatibilityForm.reportValidity()) return;
    const id = Number(compatibilityVehicleId.value);
    const selectedYear = Number(compatibilityYear.value);
    const yearFrom = Number(compatibilityFromYear.value);
    const yearTo = Number(compatibilityToYear.value);
    const batterySizes = compatibilityBattery.value.trim();
    if (!id) {
      compatibilityStatusMessage.textContent = "Select an existing vehicle first.";
      return;
    }
    if (!Number.isInteger(yearFrom) || !Number.isInteger(yearTo) || yearTo < yearFrom) {
      compatibilityStatusMessage.textContent = "Enter a valid from/to year range.";
      return;
    }
    if (selectedYear < yearFrom || selectedYear > yearTo) {
      compatibilityStatusMessage.textContent = `The selected anchor year (${selectedYear}) must be inside the range.`;
      return;
    }
    if (!batterySizes) {
      compatibilityStatusMessage.textContent = "Enter at least one key-fob battery size.";
      compatibilityBattery.focus();
      return;
    }

    const make = compatibilityMake.value;
    const model = compatibilityModel.value;
    const rangeText = yearFrom === yearTo ? String(yearFrom) : `${yearFrom}-${yearTo}`;
    const yearCount = yearTo - yearFrom + 1;
    if (yearCount > 1 && !window.confirm(`Apply these changes to ${rangeText} ${make} ${model} (${yearCount} model years)? Missing years in this range will be added.`)) return;

    compatibilitySaveButton.disabled = true;
    compatibilityStatusMessage.textContent = yearCount > 1 ? `Updating ${yearCount} model years...` : "Saving...";
    compatibilityStatusMessage.classList.remove("success");
    try {
      const result = await api(`/api/admin/vehicles/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          yearFrom,
          yearTo,
          status: compatibilityStatus.value,
          batterySizes,
        }),
      });
      const successMessage = result.message || "Vehicle updated.";
      compatibilityCatalogue = null;
      await loadCompatibilityCatalogue(true);
      await selectExistingVehicle({ year: selectedYear, make, model });
      compatibilityStatusMessage.textContent = successMessage;
      compatibilityStatusMessage.classList.add("success");
      compatibilityFromYear.value = String(yearFrom);
      compatibilityToYear.value = String(yearTo);
      compatibilitySelectedRecord.textContent = `${rangeText} ${make} ${model}`;
      await Promise.all([refreshManagedVehicles(), refreshAuditLog()]);
    } catch (error) {
      compatibilityStatusMessage.textContent = error.message;
    } finally {
      compatibilitySaveButton.disabled = false;
    }
  });

  addVehicleForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!addVehicleForm.reportValidity()) return;
    const batterySizes = addVehicleBattery.value.trim();
    if (!batterySizes) {
      addVehicleStatusMessage.textContent = "Enter at least one key-fob battery size.";
      addVehicleBattery.focus();
      return;
    }

    const submit = addVehicleForm.querySelector('button[type="submit"]');
    submit.disabled = true;
    addVehicleStatusMessage.textContent = "Adding vehicle...";
    addVehicleStatusMessage.classList.remove("success");
    try {
      const result = await api("/api/admin/vehicles", {
        method: "POST",
        body: JSON.stringify({
          yearFrom: Number(addVehicleFromYear.value),
          yearTo: Number(addVehicleToYear.value),
          make: addVehicleMake.value,
          model: addVehicleModel.value,
          status: addVehicleStatus.value,
          batterySizes,
        }),
      });
      addVehicleStatusMessage.textContent = result.message || "Vehicle added.";
      addVehicleStatusMessage.classList.add("success");
      addVehicleForm.reset();
      setBatteryField(addVehicleBattery, addVehicleBatteryChoices, "");
      compatibilityCatalogue = null;
      await loadCompatibilityCatalogue(true);
      await Promise.all([refreshManagedVehicles(), refreshAuditLog()]);
    } catch (error) {
      addVehicleStatusMessage.textContent = error.message;
    } finally {
      submit.disabled = false;
    }
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginStatus.textContent = "Checking…";
    sessionStorage.setItem("lokeyAdminApiKey", adminKeyInput.value.trim());
    try {
      await loadDashboard();
      loginStatus.textContent = "";
      adminKeyInput.value = "";
    } catch {
      sessionStorage.removeItem("lokeyAdminApiKey");
      sessionStorage.removeItem("lokeyAdminActor");
    }
  });

  document.getElementById("refreshAllButton").addEventListener("click", () => loadDashboard().catch(() => {}));
  refreshButton.addEventListener("click", () => loadDashboard().catch(() => {}));

  logoutButton.addEventListener("click", () => {
    sessionStorage.removeItem("lokeyAdminApiKey");
    sessionStorage.removeItem("lokeyAdminActor");
    dashboard.hidden = true;
    loginCard.hidden = false;
    adminSession.hidden = true;
    loginStatus.textContent = "Admin key and identity removed from this browser session.";
  });

  exportActions.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-export]");
    if (!button) return;
    downloadCsv(button.dataset.export, button);
  });

  launchNotificationList.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-launch-delete]");
    if (!button || !window.confirm(`Permanently delete ${button.dataset.email} from the Notify Me list? They can sign up again later.`)) return;
    button.disabled = true;
    try {
      const deleted = await api(`/api/admin/launch-notifications/${Number(button.dataset.launchDelete)}`, {method:"DELETE"});
      const result = await api("/api/admin/launch-notifications");
      renderLaunchNotifications(result.notifications, result.stats, result.alertDiagnosticsAvailable);
      dashboardStatus.textContent = deleted.auditSaved ? "Signup deleted." : "Signup deleted; audit entry could not be saved.";
      refreshAuditLog().catch(() => {});
    } catch (error) {
      dashboardStatus.textContent = error.message;
      button.disabled = false;
    }
  });

  reviewList.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");
    const card = button?.closest("[data-review-id]");
    if (!button || !card) return;

    const id = Number(card.dataset.reviewId);
    const action = button.dataset.action;

    if (action === "delete" && !window.confirm("Permanently delete this review from the database? This cannot be undone.")) {
      return;
    }

    button.disabled = true;
    dashboardStatus.textContent = action === "delete" ? "Deleting…" : "Saving…";

    try {
      if (action === "delete") {
        await api(`/api/admin/reviews/${id}`, { method: "DELETE" });
      } else if (action === "reject") {
        await api(`/api/admin/reviews/${id}/reject`, { method: "POST", body: JSON.stringify({}) });
      } else {
        await api(`/api/admin/reviews/${id}/approve`, {
          method: "POST",
          body: JSON.stringify({ verified: action === "approve-verified" }),
        });
      }

      await loadReviews();
      dashboardStatus.textContent = action === "delete"
        ? "Review permanently deleted."
        : action === "reject"
          ? "Review rejected."
          : "Review approved.";
      refreshAuditLog().catch(() => {});
    } catch (error) {
      dashboardStatus.textContent = error.message;
      button.disabled = false;
    }
  });

  vehicleRequestList.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-request-action]");
    const row = button?.closest("[data-vehicle-request-id]");
    if (!button || !row) return;
    const id = Number(row.dataset.vehicleRequestId);
    const request = vehicleRequests.find((item) => Number(item.id) === id);
    if (!request) return;

    if (button.dataset.requestAction === "use") {
      useVehicleRequest(request).catch((error) => { dashboardStatus.textContent = error.message; });
      return;
    }

    if (!window.confirm(`Delete the request for ${request.year} ${request.make} ${request.model}?`)) return;
    button.disabled = true;
    try {
      await api(`/api/admin/vehicle-requests/${id}`, { method: "DELETE" });
      renderVehicleRequests(vehicleRequests.filter((item) => Number(item.id) !== id));
      dashboardStatus.textContent = "Vehicle request deleted.";
      refreshAuditLog().catch(() => {});
    } catch (error) {
      dashboardStatus.textContent = error.message;
      button.disabled = false;
    }
  });

  compatibilityRecordList.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-compatibility-action]");
    const row = button?.closest("[data-compatibility-id]");
    if (!button || !row) return;
    const id = Number(row.dataset.compatibilityId);
    const record = compatibilityRecords.find((item) => Number(item.id) === id);
    if (!record) return;

    if (button.dataset.compatibilityAction === "edit") {
      selectExistingVehicle(record).catch((error) => {
        compatibilityStatusMessage.textContent = error.message;
      });
      return;
    }

    if (!window.confirm(`Delete ${record.year} ${record.make} ${record.model} from the vehicle catalogue?`)) return;
    button.disabled = true;
    try {
      await api(`/api/admin/vehicles/${id}`, { method: "DELETE" });
      compatibilityStatusMessage.textContent = "Vehicle removed from the catalogue.";
      compatibilityStatusMessage.classList.add("success");
      compatibilityCatalogue = null;
      await loadCompatibilityCatalogue(true);
      await Promise.all([refreshManagedVehicles(), refreshAuditLog()]);
      clearExistingVehicleEditor();
    } catch (error) {
      compatibilityStatusMessage.textContent = error.message;
      compatibilityStatusMessage.classList.remove("success");
      button.disabled = false;
    }
  });

  if (getKey()) {
    loadDashboard().catch(() => {});
  } else {
    sessionStorage.removeItem("lokeyAdminApiKey");
    sessionStorage.removeItem("lokeyAdminActor");
  }
})();

(() => {
  "use strict";

  // These records stay in the current browser; the static site has no server.
  const STORAGE = {
    events: "itmEvents.customEvents",
    registrations: "itmEvents.registrations",
    updates: "itmEvents.eventUpdates"
  };
  let storageWarningShown = false;

  const select = (selector, root = document) => root.querySelector(selector);
  const selectAll = (selector, root = document) =>
    Array.from(root.querySelectorAll(selector));

  function showNotification(message, type = "success") {
    let region = select("#notification-region");
    if (!region) {
      region = document.createElement("div");
      region.id = "notification-region";
      region.className = "notification-region";
      region.setAttribute("aria-live", "polite");
      region.setAttribute("aria-atomic", "true");
      document.body.append(region);
    }

    const notification = document.createElement("div");
    notification.className = `notification notification-${type}`;
    notification.setAttribute("role", type === "error" ? "alert" : "status");
    notification.textContent = message;
    region.append(notification);
    window.setTimeout(() => notification.remove(), 4200);
  }

  function readStored(key, fallback) {
    // Surface storage and JSON errors instead of silently pretending data loaded.
    try {
      const savedValue = window.localStorage.getItem(key);
      return savedValue ? JSON.parse(savedValue) : fallback;
    } catch (error) {
      if (!storageWarningShown) {
        storageWarningShown = true;
        showNotification(
          "Could not read saved browser data. Check storage permissions or data format.",
          "error"
        );
      }
      return fallback;
    }
  }

  function writeStored(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      showNotification(
        "Could not save this change. Check your browser storage settings.",
        "error"
      );
      return false;
    }
  }

  function notifyInvalidFields(form, message) {
    let notificationQueued = false;
    form.addEventListener(
      "invalid",
      () => {
        if (notificationQueued) return;
        notificationQueued = true;
        showNotification(message, "error");
        window.setTimeout(() => {
          notificationQueued = false;
        }, 0);
      },
      true
    );
  }

  function readList(key) {
    const value = readStored(key, []);
    if (Array.isArray(value)) {
      return value;
    }

    showNotification("Saved browser data has an unexpected format.", "error");
    return [];
  }

  function normalizedText(value) {
    return String(value || "")
      .toLocaleLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  const BUILT_IN_EVENT_NAMES = new Set(
    [
      "Technical Fest",
      "Cultural Fest",
      "Hackathon",
      "Coding Competition",
      "Sports Events",
      "Workshops",
      "Seminars"
    ].map(normalizedText)
  );

  function categoryKey(value) {
    const text = normalizedText(value);
    if (/hack|innovation/.test(text)) return "hackathons";
    if (/sport|athlet|game/.test(text)) return "sports";
    if (/culture|music|dance|freshers|farewell/.test(text)) return "cultural";
    if (/workshop|learning|seminar/.test(text)) return "workshops";
    if (/technical|technology|tech|coding|comput|engineering/.test(text)) {
      return "technical";
    }
    return "other";
  }

  function categoryLabel(key) {
    const labels = {
      technical: "Technical",
      cultural: "Cultural",
      sports: "Sports",
      workshops: "Workshops",
      hackathons: "Hackathons",
      other: "Other"
    };
    return labels[key] || labels.other;
  }

  function createElement(tagName, className, text) {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function initializeNavigation() {
    const toggle = select("#nav-toggle");
    if (!toggle) return;

    selectAll(".main-nav a").forEach((link) => {
      link.addEventListener("click", () => {
        toggle.checked = false;
      });
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") toggle.checked = false;
    });
  }

  function getEventDetails(card) {
    const title = select("h3", card)?.textContent.trim() || "Campus event";
    const description = select(".card-body p", card)?.textContent.trim() || "";
    const category =
      select(".image-tag", card)?.textContent.trim() ||
      categoryLabel(card.dataset.category);
    const meta = selectAll(".card-meta span", card);
    const date =
      meta[0]?.textContent
        .replace(/^◷\s*/, "")
        .trim() || "Date to be announced";
    const location = meta[1]?.textContent.trim() || "GIDA Campus";

    return { title, description, category, date, location };
  }

  function openEventDetails(card) {
    let dialog = select("#event-details-dialog");
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.id = "event-details-dialog";
      dialog.className = "event-dialog";
      document.body.append(dialog);
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) dialog.close();
      });
    }

    const details = getEventDetails(card);
    const content = document.createElement("div");
    content.className = "event-dialog-content";

    const closeButton = createElement("button", "event-dialog-close", "×");
    closeButton.type = "button";
    closeButton.setAttribute("aria-label", "Close event details");
    closeButton.addEventListener("click", () => dialog.close());

    const eyebrow = createElement("span", "eyebrow", details.category);
    const title = createElement("h2", "", details.title);
    const description = createElement(
      "p",
      "event-dialog-description",
      details.description
    );
    const date = createElement("p", "event-dialog-meta", `Date: ${details.date}`);
    const location = createElement(
      "p",
      "event-dialog-meta",
      `Location: ${details.location}`
    );
    const registerLink = createElement(
      "a",
      "button",
      "Register for this event ↗"
    );
    registerLink.href = `registration.html?event=${encodeURIComponent(details.title)}`;

    content.append(
      closeButton,
      eyebrow,
      title,
      description,
      date,
      location,
      registerLink
    );
    dialog.replaceChildren(content);
    if (!dialog.open) dialog.showModal();
  }

  function buildCustomEventCard(eventDetails) {
    const card = createElement("article", "event-card");
    card.dataset.category = categoryKey(eventDetails.category);
    card.dataset.customEventId = eventDetails.id;

    const imageLink = createElement("a", "card-image");
    imageLink.href = `registration.html?event=${encodeURIComponent(eventDetails.name)}`;
    imageLink.setAttribute("aria-label", `View details for ${eventDetails.name}`);
    imageLink.dataset.eventDetails = "";
    imageLink.append(
      createElement(
        "span",
        "image-tag",
        categoryLabel(card.dataset.category).toUpperCase()
      ),
      createElement("span", "card-arrow", "↗")
    );

    const body = createElement("div", "card-body");
    const meta = createElement("div", "card-meta");
    meta.append(
      createElement("span", "", eventDetails.date || "DATE TO BE ANNOUNCED"),
      createElement("span", "", eventDetails.location || "GIDA CAMPUS")
    );
    body.append(
      meta,
      createElement("h3", "", eventDetails.name),
      createElement(
        "p",
        "",
        eventDetails.description || "More event information will be announced soon."
      )
    );

    const detailsLink = createElement("a", "text-link", "View details →");
    detailsLink.href = imageLink.href;
    detailsLink.dataset.eventDetails = "";
    body.append(detailsLink);
    card.append(imageLink, body);
    return card;
  }

  function initializePublicEvents() {
    const listing = select(".events-listing");
    const grid = select(".events-listing .event-grid");
    if (!listing || !grid) return;

    const customEvents = readList(STORAGE.events);
    const existingNames = new Set(
      selectAll(".event-card h3", grid).map((heading) =>
        normalizedText(heading.textContent)
      )
    );
    customEvents.forEach((eventDetails) => {
      if (!eventDetails || !eventDetails.name) return;
      if (existingNames.has(normalizedText(eventDetails.name))) return;
      grid.append(buildCustomEventCard(eventDetails));
    });

    const search = select("#event-search");
    const filter = select("#event-category-filter");
    const clear = select("#event-reset");
    const emptyState = createElement(
      "p",
      "event-empty-state",
      "No events match your search. Try another keyword or category."
    );
    emptyState.hidden = true;
    grid.insertAdjacentElement("afterend", emptyState);

    function filterEvents() {
      const query = normalizedText(search?.value);
      const selectedCategory = filter?.value || "all";
      let visibleCount = 0;

      selectAll(".event-card", grid).forEach((card) => {
        const matchesQuery =
          !query || normalizedText(card.textContent).includes(query);
        const matchesCategory =
          selectedCategory === "all" ||
          card.dataset.category === selectedCategory;
        const visible = matchesQuery && matchesCategory;
        card.hidden = !visible;
        if (visible) visibleCount += 1;
      });

      emptyState.hidden = visibleCount > 0;
    }

    search?.addEventListener("input", filterEvents);
    filter?.addEventListener("change", filterEvents);
    clear?.addEventListener("click", () => {
      search.value = "";
      filter.value = "all";
      filterEvents();
      search.focus();
    });

    grid.addEventListener("click", (event) => {
      const trigger = event.target.closest("[data-event-details]");
      if (!trigger) return;
      const card = trigger.closest(".event-card");
      if (!card) return;
      event.preventDefault();
      openEventDetails(card);
    });
  }

  function initializeRegistration() {
    const form = select("#registration-form");
    const registrationContainer = select("#my-registrations");
    const eventSelect = select("#event");
    if (!form || !registrationContainer || !eventSelect) return;
    notifyInvalidFields(form, "Please complete the required registration fields.");

    const customEvents = readList(STORAGE.events);
    customEvents.forEach((eventDetails) => {
      if (!eventDetails?.name) return;
      const exists = Array.from(eventSelect.options).some(
        (option) => normalizedText(option.value || option.text) === normalizedText(eventDetails.name)
      );
      if (!exists) {
        const option = document.createElement("option");
        option.value = eventDetails.name;
        option.textContent = eventDetails.name;
        eventSelect.append(option);
      }
    });

    const selectedEvent = new URLSearchParams(window.location.search).get("event");
    if (selectedEvent) {
      const matchingOption = Array.from(eventSelect.options).find(
        (option) => normalizedText(option.value || option.text) === normalizedText(selectedEvent)
      );
      if (matchingOption) eventSelect.value = matchingOption.value || matchingOption.text;
    }

    const updatesCheckbox = select('[name="updates"]', form);
    const savedUpdatesPreference = readStored(STORAGE.updates, false);
    if (updatesCheckbox) updatesCheckbox.checked = Boolean(savedUpdatesPreference);
    updatesCheckbox?.addEventListener("change", () => {
      writeStored(STORAGE.updates, updatesCheckbox.checked);
    });

    function renderRegistrations() {
      const registrations = readList(STORAGE.registrations);
      registrationContainer.replaceChildren();

      const heading = createElement("div", "my-registrations-heading");
      heading.append(
        createElement("span", "eyebrow", "YOUR CAMPUS PLANS"),
        createElement("h2", "", "My registrations")
      );
      registrationContainer.append(heading);

      if (registrations.length === 0) {
        registrationContainer.append(
          createElement(
            "p",
            "my-registrations-empty",
            "Your saved event registrations will appear here."
          )
        );
        return;
      }

      const list = createElement("div", "registration-list");
      registrations
        .slice()
        .reverse()
        .forEach((registration) => {
          const item = createElement("article", "registration-item");
          const details = createElement("div", "registration-item-details");
          details.append(
            createElement("strong", "", registration.event || "Campus event"),
            createElement(
              "span",
              "",
              `${registration.name || "Student"} · ${registration.enrollment || ""}`
            ),
            createElement(
              "small",
              "",
              `Registered ${new Date(registration.createdAt).toLocaleDateString()}`
            )
          );
          const remove = createElement(
            "button",
            "registration-remove",
            "Remove"
          );
          remove.type = "button";
          remove.dataset.removeRegistrationId = registration.id;
          item.append(details, remove);
          list.append(item);
        });
      registrationContainer.append(list);
    }

    registrationContainer.addEventListener("click", (event) => {
      const removeButton = event.target.closest("[data-remove-registration-id]");
      if (!removeButton) return;
      const updatedRegistrations = readList(STORAGE.registrations).filter(
        (registration) => registration.id !== removeButton.dataset.removeRegistrationId
      );
      if (writeStored(STORAGE.registrations, updatedRegistrations)) {
        renderRegistrations();
        showNotification("Registration removed from this browser.");
      }
    });

    const phone = select("#phone", form);
    phone?.addEventListener("input", () => phone.setCustomValidity(""));

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const name = select("#student-name", form);
      name.setCustomValidity(
        name.value.trim().length >= 2 ? "" : "Enter your full name."
      );
      const digits = phone.value.replace(/\D/g, "");
      phone.setCustomValidity(
        /^(?:91)?[6-9]\d{9}$/.test(digits)
          ? ""
          : "Enter a valid 10-digit Indian mobile number."
      );

      if (!form.reportValidity()) {
        return;
      }

      const formData = new FormData(form);
      const registration = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: name.value.trim(),
        enrollment: String(formData.get("enrollment")).trim(),
        email: String(formData.get("email")).trim(),
        phone: String(formData.get("phone")).trim(),
        department: String(formData.get("department")),
        year: String(formData.get("year")),
        event: String(formData.get("event")),
        updates: Boolean(updatesCheckbox?.checked),
        createdAt: new Date().toISOString()
      };
      const registrations = readList(STORAGE.registrations);
      const duplicate = registrations.some(
        (saved) =>
          normalizedText(saved.enrollment) === normalizedText(registration.enrollment) &&
          normalizedText(saved.event) === normalizedText(registration.event)
      );
      if (duplicate) {
        showNotification(
          "This enrollment number is already registered for that event.",
          "error"
        );
        return;
      }

      const button = select('button[type="submit"]', form);
      const originalButton = button.innerHTML;
      button.disabled = true;
      button.textContent = "Saving registration...";
      await new Promise((resolve) => window.setTimeout(resolve, 350));
      const saved = writeStored(STORAGE.registrations, [...registrations, registration]);
      button.disabled = false;
      button.innerHTML = originalButton;

      if (!saved) return;
      form.reset();
      if (updatesCheckbox) {
        updatesCheckbox.checked = Boolean(readStored(STORAGE.updates, false));
      }
      renderRegistrations();
      showNotification(
        `You’re registered for ${registration.event}. Your confirmation is saved in this browser.`
      );
    });

    renderRegistrations();
  }

  function initializeContactForm() {
    const form = select("#contact-form");
    if (!form) return;
    notifyInvalidFields(form, "Please complete the required contact fields.");
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!form.reportValidity()) {
        return;
      }
      // The form is a front-end demo and cannot deliver messages without a backend.
      showNotification(
        "Your message looks complete, but this demo has no server to deliver it."
      );
      form.reset();
    });
  }

  function initializeAdmin() {
    const form = select("#admin-event-form");
    const eventTableBody = select("#admin-events-body");
    const registrationTableBody = select("#admin-registrations-body");
    if (!form || !eventTableBody || !registrationTableBody) return;
    notifyInvalidFields(form, "Enter an event name and choose a category.");

    // Admin-created events and student registrations use the same local-only store.
    function renderAdminEvents() {
      const customEvents = readList(STORAGE.events);
      selectAll("[data-custom-admin-event]", eventTableBody).forEach((row) =>
        row.remove()
      );

      customEvents.forEach((eventDetails) => {
        if (!eventDetails?.id || !eventDetails.name) return;
        const row = document.createElement("tr");
        row.dataset.customAdminEvent = "";
        row.dataset.category = categoryKey(eventDetails.category);
        row.dataset.eventId = eventDetails.id;

        const eventCell = document.createElement("td");
        eventCell.append(createElement("strong", "", eventDetails.name));
        const categoryCell = createElement("td", "", eventDetails.category);
        const dateCell = createElement("td", "", eventDetails.date || "To be announced");
        const statusCell = document.createElement("td");
        statusCell.append(
          createElement("span", "status-pill status-planned", "Planning")
        );
        const actionCell = document.createElement("td");
        const removeButton = createElement("button", "admin-remove-event", "Remove");
        removeButton.type = "button";
        removeButton.dataset.removeEventId = eventDetails.id;
        actionCell.append(removeButton);
        row.append(eventCell, categoryCell, dateCell, statusCell, actionCell);
        eventTableBody.append(row);
      });
      applyAdminEventFilters();
    }

    function applyAdminEventFilters() {
      const query = normalizedText(select("#admin-event-search")?.value);
      const category = select("#admin-category-filter")?.value || "all";
      selectAll("tr", eventTableBody).forEach((row) => {
        const matchesQuery = !query || normalizedText(row.textContent).includes(query);
        const matchesCategory = category === "all" || row.dataset.category === category;
        row.hidden = !(matchesQuery && matchesCategory);
      });
    }

    function renderAdminRegistrations() {
      selectAll("[data-local-registration]", registrationTableBody).forEach((row) =>
        row.remove()
      );
      readList(STORAGE.registrations).forEach((registration) => {
        const row = document.createElement("tr");
        row.dataset.localRegistration = "";
        const initials = String(registration.name || "S")
          .split(/\s+/)
          .slice(0, 2)
          .map((part) => part.charAt(0).toUpperCase())
          .join("");
        const studentCell = document.createElement("td");
        studentCell.append(
          createElement("span", "student-avatar avatar-lilac", initials),
          createElement("strong", "", registration.name || "Student")
        );
        row.append(
          studentCell,
          createElement("td", "", registration.enrollment || ""),
          createElement("td", "", registration.event || ""),
          createElement("td", "", registration.department || "")
        );
        registrationTableBody.append(row);
      });
    }

    select("#admin-event-search")?.addEventListener("input", applyAdminEventFilters);
    select("#admin-category-filter")?.addEventListener("change", applyAdminEventFilters);

    eventTableBody.addEventListener("click", (event) => {
      const removeButton = event.target.closest("[data-remove-event-id]");
      if (!removeButton) return;
      const customEvents = readList(STORAGE.events).filter(
        (eventDetails) => eventDetails.id !== removeButton.dataset.removeEventId
      );
      if (writeStored(STORAGE.events, customEvents)) {
        renderAdminEvents();
        showNotification("Event removed from this browser’s calendar.");
      }
    });

    const eventNameInput = select("#admin-event-name", form);
    eventNameInput.addEventListener("input", () =>
      eventNameInput.setCustomValidity("")
    );

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      eventNameInput.setCustomValidity(
        eventNameInput.value.trim() ? "" : "Enter an event name."
      );
      if (!form.reportValidity()) {
        return;
      }

      const formData = new FormData(form);
      const name = String(formData.get("event-name")).trim();
      const customEvents = readList(STORAGE.events);
      const duplicate =
        BUILT_IN_EVENT_NAMES.has(normalizedText(name)) ||
        customEvents.some(
          (eventDetails) =>
            normalizedText(eventDetails.name) === normalizedText(name)
        );
      if (duplicate) {
        showNotification("An event with that name already exists.", "error");
        return;
      }

      const eventDetails = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name,
        category: String(formData.get("category")),
        date: String(formData.get("date")),
        location: String(formData.get("location")).trim(),
        description: String(formData.get("description")).trim(),
        createdAt: new Date().toISOString()
      };
      const button = select('button[type="submit"]', form);
      const originalButton = button.innerHTML;
      button.disabled = true;
      button.textContent = "Adding event...";
      await new Promise((resolve) => window.setTimeout(resolve, 350));
      const saved = writeStored(STORAGE.events, [...customEvents, eventDetails]);
      button.disabled = false;
      button.innerHTML = originalButton;

      if (!saved) return;
      form.reset();
      renderAdminEvents();
      showNotification(`${name} was added to this browser’s calendar.`);
    });

    renderAdminEvents();
    renderAdminRegistrations();
  }

  initializeNavigation();
  initializePublicEvents();
  initializeRegistration();
  initializeContactForm();
  initializeAdmin();
})();

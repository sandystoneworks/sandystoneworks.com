// Newsletter helper toolbar for Sveltia CMS (/admin/).
// Adds a "Send preview email" button, "Email preview" link, and direct link to Resend Broadcasts
// whenever viewing or editing entries in the `news` collection.
(() => {
  let RESEND_BROADCASTS_URL = "";
  const ENDPOINT = "/.netlify/functions/send-preview";

  fetch("/admin/preview-config.json")
    .then((res) => (res.ok ? res.json() : {}))
    .then((config) => {
      RESEND_BROADCASTS_URL = config.resendBroadcastsUrl || "";
      renderBar();
    })
    .catch(() => {});

  const style = document.createElement("style");
  style.textContent = `
    .ssw-news-bar {
      position: fixed;
      right: 16px;
      bottom: 16px;
      z-index: 2147483000;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      padding: 8px 10px;
      border-radius: 12px;
      background: #242426;
      color: #f7f7f2;
      border: 1px solid rgb(255 255 255 / 0.14);
      box-shadow: 0 10px 30px rgb(0 0 0 / 0.35);
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 13px;
      line-height: 1.3;
    }
    .ssw-news-bar[hidden] { display: none; }
    .ssw-news-btn,
    .ssw-news-link {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 7px 12px;
      border-radius: 8px;
      border: 1px solid rgb(255 255 255 / 0.16);
      background: rgb(255 255 255 / 0.08);
      color: #f7f7f2;
      font: inherit;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
      transition: background 120ms ease, border-color 120ms ease;
    }
    .ssw-news-btn:hover,
    .ssw-news-link:hover {
      background: rgb(255 255 255 / 0.16);
    }
    .ssw-news-btn[disabled] {
      opacity: 0.6;
      cursor: wait;
    }
    .ssw-news-btn--primary {
      background: #4f6346;
      border-color: #758568;
      color: #ffffff;
    }
    .ssw-news-btn--primary:hover {
      background: #35452f;
    }
    .ssw-news-hint {
      padding: 0 6px;
      color: #b9bac2;
      font-size: 12px;
    }
    .ssw-news-popover {
      position: fixed;
      right: 16px;
      bottom: 68px;
      z-index: 2147483001;
      width: min(340px, calc(100vw - 32px));
      padding: 14px 16px;
      border-radius: 12px;
      background: #242426;
      color: #f7f7f2;
      border: 1px solid rgb(255 255 255 / 0.16);
      box-shadow: 0 14px 36px rgb(0 0 0 / 0.45);
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 13px;
      line-height: 1.45;
    }
    .ssw-news-popover[hidden] { display: none; }
    .ssw-news-popover h3 {
      margin: 0 0 6px 0;
      font-size: 14px;
      font-weight: 700;
      color: #ffffff;
    }
    .ssw-news-popover p {
      margin: 0 0 10px 0;
      color: #c8c9ce;
      font-size: 12px;
    }
    .ssw-news-popover input {
      width: 100%;
      box-sizing: border-box;
      padding: 8px 10px;
      border-radius: 8px;
      border: 1px solid rgb(255 255 255 / 0.22);
      background: #171719;
      color: #ffffff;
      font: inherit;
      margin-bottom: 10px;
    }
    .ssw-news-popover input::placeholder { color: #89898f; }
    .ssw-news-popover-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
    .ssw-news-status {
      margin-top: 10px;
      padding: 8px 10px;
      border-radius: 8px;
      font-size: 12px;
      background: rgb(255 255 255 / 0.08);
      color: #f7f7f2;
    }
    .ssw-news-status[hidden] { display: none; }
    .ssw-news-status--ok {
      background: rgb(79 99 70 / 0.35);
      border: 1px solid #758568;
      color: #e4f0db;
    }
    .ssw-news-status--err {
      background: rgb(185 28 28 / 0.28);
      border: 1px solid rgb(248 113 113 / 0.5);
      color: #fecaca;
    }
    .ssw-news-status a {
      color: inherit;
      text-decoration: underline;
      font-weight: 600;
    }
  `;
  document.head.append(style);

  const bar = document.createElement("div");
  bar.className = "ssw-news-bar";
  bar.hidden = true;

  const popover = document.createElement("div");
  popover.className = "ssw-news-popover";
  popover.hidden = true;
  popover.innerHTML = `
    <h3>Send preview email</h3>
    <p>Sends the latest saved version of this newsletter to your inbox. Leave blank to use the default test address.</p>
    <input type="email" autocomplete="email" placeholder="Default test email (optional override)" />
    <div class="ssw-news-popover-actions">
      <button type="button" class="ssw-news-btn" data-cancel>Close</button>
      <button type="button" class="ssw-news-btn ssw-news-btn--primary" data-confirm>Send preview</button>
    </div>
    <div class="ssw-news-status" hidden data-status></div>
  `;

  document.body.append(bar, popover);

  const emailInput = popover.querySelector("input");
  const cancelBtn = popover.querySelector("[data-cancel]");
  const confirmBtn = popover.querySelector("[data-confirm]");
  const statusEl = popover.querySelector("[data-status]");

  let currentSlug = null;

  const getGitHubToken = () => {
    try {
      const raw = localStorage.getItem("sveltia-cms.user");
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed?.token || null;
    } catch {
      return null;
    }
  };

  const setStatus = (message, kind = "") => {
    if (!message) {
      statusEl.hidden = true;
      statusEl.textContent = "";
      statusEl.className = "ssw-news-status";
      return;
    }
    statusEl.hidden = false;
    statusEl.className = `ssw-news-status${kind ? ` ssw-news-status--${kind}` : ""}`;
    statusEl.innerHTML = message;
  };

  const escapeHtml = (str) =>
    String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");

  const parseRoute = () => {
    const hash = decodeURIComponent(location.hash || "");
    const entryMatch = hash.match(
      /^#\/collections\/news\/entries\/(.+?)(?:\?|$)/,
    );
    if (entryMatch) {
      const slug = entryMatch[1].split("/")[0];
      return { view: "entry", slug };
    }
    if (/^#\/collections\/news\/new(?:\?|$)/.test(hash)) {
      return { view: "new", slug: null };
    }
    if (/^#\/collections\/news(?:\/|\?|$)/.test(hash)) {
      return { view: "list", slug: null };
    }
    return { view: "other", slug: null };
  };

  const sendPreview = async () => {
    if (!currentSlug) return;
    const token = getGitHubToken();
    if (!token) {
      setStatus(
        "Please sign in with GitHub in the CMS first (preview sending does not work in local-repository mode).",
        "err",
      );
      return;
    }

    const to = emailInput.value.trim();
    if (to) sessionStorage.setItem("ssw-preview-email", to);
    else sessionStorage.removeItem("ssw-preview-email");

    confirmBtn.disabled = true;
    setStatus("Sending preview email…");

    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ slug: currentSlug, to: to || undefined }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus(
          escapeHtml(data.error || `Request failed (${res.status}).`),
          "err",
        );
        return;
      }

      const emailLink = data.emailPreviewUrl
        ? ` <a href="${escapeHtml(data.emailPreviewUrl)}" target="_blank" rel="noopener">Open in browser ↗</a>`
        : "";
      setStatus(
        `Preview sent to <strong>${escapeHtml(data.to)}</strong>.${emailLink}`,
        "ok",
      );
    } catch {
      setStatus(
        "Could not reach the preview service. Check your connection and try again.",
        "err",
      );
    } finally {
      confirmBtn.disabled = false;
    }
  };

  const openEmailPreview = async (button) => {
    if (!currentSlug) return;
    const fallbackUrl = `/news/${encodeURIComponent(currentSlug)}/email.html`;
    const token = getGitHubToken();

    if (!token) {
      window.open(fallbackUrl, "_blank", "noopener");
      return;
    }

    const prevText = button.textContent;
    button.disabled = true;
    button.textContent = "Finding preview…";

    try {
      const res = await fetch(
        `${ENDPOINT}?slug=${encodeURIComponent(currentSlug)}&resolve=1`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.emailPreviewUrl) {
        window.open(data.emailPreviewUrl, "_blank", "noopener");
      } else {
        popover.hidden = false;
        setStatus(
          escapeHtml(
            data.error ||
              "Preview is not ready yet. Save the draft and wait ~30 seconds for Netlify to build it.",
          ),
          "err",
        );
      }
    } catch {
      window.open(fallbackUrl, "_blank", "noopener");
    } finally {
      button.disabled = false;
      button.textContent = prevText;
    }
  };

  const renderBar = () => {
    if (!RESEND_BROADCASTS_URL) return;
    const route = parseRoute();
    if (route.view === "other") {
      bar.hidden = true;
      popover.hidden = true;
      currentSlug = null;
      return;
    }

    bar.hidden = false;

    if (route.view === "entry" && route.slug) {
      if (currentSlug !== route.slug) {
        popover.hidden = true;
        setStatus("");
      }
      currentSlug = route.slug;
      bar.innerHTML = `
        <button type="button" class="ssw-news-btn ssw-news-btn--primary" data-open-send>Send preview email</button>
        <button type="button" class="ssw-news-btn" data-open-preview>Email preview ↗</button>
        <a href="${RESEND_BROADCASTS_URL}" target="_blank" rel="noopener" class="ssw-news-link">Resend Broadcasts ↗</a>
      `;
      bar.querySelector("[data-open-send]").addEventListener("click", () => {
        const opening = popover.hidden;
        popover.hidden = !opening;
        if (opening) {
          emailInput.value = sessionStorage.getItem("ssw-preview-email") || "";
          setStatus("");
          emailInput.focus();
        }
      });
      bar
        .querySelector("[data-open-preview]")
        .addEventListener("click", (e) => {
          openEmailPreview(e.currentTarget);
        });
      return;
    }

    currentSlug = null;
    popover.hidden = true;
    const hint =
      route.view === "new"
        ? '<span class="ssw-news-hint">Save draft to automatically send a test email</span>'
        : "";
    bar.innerHTML = `
      ${hint}
      <a href="${RESEND_BROADCASTS_URL}" target="_blank" rel="noopener" class="ssw-news-link">Resend Broadcasts ↗</a>
    `;
  };

  cancelBtn.addEventListener("click", () => {
    popover.hidden = true;
  });
  confirmBtn.addEventListener("click", sendPreview);
  emailInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") sendPreview();
    if (e.key === "Escape") popover.hidden = true;
  });

  window.addEventListener("hashchange", renderBar);
  // Sveltia updates the hash via history/routing; poll briefly on load and observe clicks
  window.addEventListener("popstate", renderBar);
  setInterval(renderBar, 800);
  renderBar();
})();

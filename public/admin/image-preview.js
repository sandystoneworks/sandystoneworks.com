// Click an image thumbnail in the editor to see a large preview.
// Sveltia CMS only shows 512px thumbnails, so the full-size file is loaded from the repo when possible.
(() => {
  let RAW_BASE = "";
  fetch("/admin/preview-config.json")
    .then((res) => (res.ok ? res.json() : {}))
    .then((config) => {
      RAW_BASE = config.rawBase || "";
    })
    .catch(() => {});
  // Keep in sync with the `folder` of collections in config.yml that store photos next to each entry
  const COLLECTION_FOLDERS = {
    projects: "src/content/projects",
    news: "src/content/news",
  };

  const style = document.createElement("style");
  style.textContent = `
    div:has(> div > .path) > .preview.tile img { cursor: zoom-in; }
    .ssw-lightbox {
      position: fixed; inset: 0; z-index: 2147483647;
      display: flex; align-items: center; justify-content: center;
      background: rgb(0 0 0 / 0.88); cursor: zoom-out;
      font-family: system-ui, sans-serif;
    }
    .ssw-lightbox img {
      max-width: calc(100vw - 32px); max-height: calc(100vh - 80px);
      object-fit: contain; box-shadow: 0 8px 40px rgb(0 0 0 / 0.5); background: #222;
    }
    .ssw-lightbox button {
      position: absolute; border: 0; border-radius: 999px;
      background: rgb(255 255 255 / 0.15); color: #fff; cursor: pointer;
      width: 48px; height: 48px; font-size: 28px; line-height: 1;
    }
    .ssw-lightbox button:hover { background: rgb(255 255 255 / 0.3); }
    .ssw-lightbox .ssw-close { top: 16px; right: 16px; }
    .ssw-lightbox .ssw-prev { left: 16px; top: 50%; transform: translateY(-50%); }
    .ssw-lightbox .ssw-next { right: 16px; top: 50%; transform: translateY(-50%); }
    .ssw-lightbox .ssw-caption {
      position: absolute; bottom: 16px; left: 50%; transform: translateX(-50%);
      color: #ddd; font-size: 14px; white-space: nowrap;
    }
  `;
  document.head.append(style);

  /** Find the file field item (thumbnail + path + buttons) that an element belongs to. */
  const getItem = (el) => {
    const item = el.closest(".preview.tile")?.parentElement;

    return item?.querySelector(":scope > div > .path") ? item : null;
  };

  /** Work out the URL of the full-size image from the stored field value. */
  const getFullSizeURL = (value) => {
    if (!value || value.startsWith("blob:")) return null;
    if (/^https?:/.test(value)) return value;
    if (value.startsWith("/")) return RAW_BASE ? RAW_BASE + value.slice(1) : null;

    // Entry-relative path, e.g. `01.webp`, stored in the entry's own folder
    const match = decodeURIComponent(location.hash).match(
      /^#\/collections\/([^/]+)\/entries\/(.+?)(?:\?|$)/,
    );
    const folder = match && COLLECTION_FOLDERS[match[1]];

    if (!folder || !RAW_BASE) return null;

    const entryDir = match[2].split("/").slice(0, -1).join("/");

    return (
      RAW_BASE +
      [folder, entryDir, value.replace(/^\.\//, "")].filter(Boolean).join("/")
    );
  };

  const getItemInfo = (item) => {
    const thumb = item.querySelector(".preview.tile img");
    const value =
      item.querySelector('.path [role="textbox"]')?.textContent.trim() ?? "";

    return {
      thumbSrc: thumb?.currentSrc || thumb?.src,
      value,
      fullSrc: getFullSizeURL(value),
    };
  };

  let overlay = null;
  let items = [];
  let index = 0;

  const show = () => {
    const { thumbSrc, value, fullSrc } = getItemInfo(items[index]);
    const img = overlay.querySelector("img");
    const caption = overlay.querySelector(".ssw-caption");

    img.src = thumbSrc || "";
    caption.textContent =
      items.length > 1 ? `${value}  ·  ${index + 1} of ${items.length}` : value;
    overlay.querySelector(".ssw-prev").hidden = items.length < 2;
    overlay.querySelector(".ssw-next").hidden = items.length < 2;

    if (fullSrc) {
      const shown = index;
      const full = new Image();

      full.onload = () => {
        if (overlay && shown === index) img.src = fullSrc;
      };
      full.src = fullSrc;
    }
  };

  const move = (step) => {
    index = (index + step + items.length) % items.length;
    show();
  };

  const close = () => {
    overlay?.remove();
    overlay = null;
    document.removeEventListener("keydown", onKeyDown, true);
  };

  const onKeyDown = (event) => {
    const actions = {
      Escape: close,
      ArrowLeft: () => move(-1),
      ArrowRight: () => move(1),
    };

    if (actions[event.key]) {
      event.preventDefault();
      event.stopPropagation();
      actions[event.key]();
    }
  };

  const open = (item) => {
    // Step through the other photos in the same field, e.g. all project photos
    const list = item.parentElement?.closest(".item-list");

    items = list
      ? [...list.querySelectorAll(".preview.tile img")]
          .map(getItem)
          .filter(Boolean)
      : [item];
    index = Math.max(0, items.indexOf(item));

    overlay = document.createElement("div");
    overlay.className = "ssw-lightbox";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-label", "Image preview");
    overlay.innerHTML = `
      <img alt="" />
      <button type="button" class="ssw-close" aria-label="Close">×</button>
      <button type="button" class="ssw-prev" aria-label="Previous photo">‹</button>
      <button type="button" class="ssw-next" aria-label="Next photo">›</button>
      <div class="ssw-caption"></div>
    `;
    overlay.addEventListener("click", (event) => {
      if (event.target.closest(".ssw-prev")) move(-1);
      else if (event.target.closest(".ssw-next")) move(1);
      else close();
    });
    document.body.append(overlay);
    document.addEventListener("keydown", onKeyDown, true);
    overlay.querySelector(".ssw-close").focus();
    show();
  };

  document.addEventListener(
    "click",
    (event) => {
      if (overlay || !(event.target instanceof HTMLImageElement)) return;

      const item = getItem(event.target);

      if (item) {
        event.preventDefault();
        event.stopPropagation();
        open(item);
      }
    },
    true,
  );
})();

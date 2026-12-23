// Live custom preview templates for Sveltia CMS (`news` and `projects`).
// Uses Sveltia's bundled React 19 (`CMS.React`) and HTM (`window.html`) — no build step needed.
//
// Styles come from /admin/preview.css (src/pages/admin/preview.css.ts), which compiles the site's
// own Tailwind stylesheet plus the email rules in src/lib/email-styles.ts. The website markup
// below mirrors the Astro pages/components using the same classes, so keep them in sync:
//   PageHero.astro, Gallery.astro, ProjectCard.astro, CardOverlay.astro,
//   pages/portfolio/[id].astro, pages/news/[id]/index.astro, lib/newsletter-email.ts
(() => {
  if (typeof CMS === "undefined" || typeof html === "undefined") return;

  const { useState, useEffect, Fragment } = CMS.React;

  // Shared values come from /admin/preview-config.json (src/pages/admin/preview-config.json.ts).
  let rawBase = "";
  let previewConfigPromise;

  const loadPreviewConfig = () => {
    previewConfigPromise ??= fetch("/admin/preview-config.json")
      .then((res) => (res.ok ? res.json() : {}))
      .then((config) => {
        rawBase = config.rawBase || "";
        return config;
      })
      .catch(() => ({}));
    return previewConfigPromise;
  };

  const usePreviewConfig = () => {
    const [config, setConfig] = useState(null);
    useEffect(() => {
      let active = true;
      loadPreviewConfig().then((loaded) => {
        if (active) setConfig(loaded);
      });
      return () => {
        active = false;
      };
    }, []);
    return config;
  };

  const toArray = (value) => {
    if (!value) return [];
    if (typeof value.toJS === "function") {
      const js = value.toJS();
      return Array.isArray(js) ? js : [];
    }
    return Array.isArray(value) ? value : [];
  };

  const isRemote = (path) => /^(?:https?:|blob:|data:)/i.test(path);

  const resolveAssetUrl = (path, getAsset) => {
    if (!path || typeof path !== "string") return "";
    if (isRemote(path)) return path;
    try {
      const asset = getAsset(path);
      if (asset?.url) return asset.url;
      if (typeof asset?.toString === "function") {
        const str = asset.toString();
        if (str && str !== "[object Object]") return str;
      }
    } catch {
      // Fall through to raw path.
    }
    return path;
  };

  const resolveProjectCoverUrl = (project, getAsset) => {
    if (!project) return "";
    const slug = project.get("slug");
    const cover = project.getIn(["data", "cover"]);
    const photos = toArray(project.getIn(["data", "photos"]));
    const file = cover || photos[0];
    if (!file || typeof file !== "string") return "";
    if (isRemote(file)) return file;
    if (file.startsWith("/")) {
      return (
        resolveAssetUrl(file, getAsset) ||
        (rawBase ? rawBase + file.slice(1) : "")
      );
    }
    const repoPath = `src/content/projects/${slug}/${file.replace(/^\.\//, "")}`;
    const asset = getAsset(`/${repoPath}`);
    if (asset?.url && asset.url.startsWith("blob:")) return asset.url;
    return rawBase ? rawBase + repoPath : "";
  };

  const formatDate = (raw, withDay = true) => {
    const options = {
      year: "numeric",
      month: "long",
      ...(withDay ? { day: "numeric" } : {}),
    };
    if (!raw) return new Date().toLocaleDateString("en-CA", options);
    const str =
      typeof raw === "string"
        ? raw
        : raw instanceof Date
          ? raw.toISOString()
          : String(raw);
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(str) ? `${str}T12:00:00Z` : str;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return str;
    return d.toLocaleDateString("en-CA", { ...options, timeZone: "UTC" });
  };

  const getGalleryItems = (entry, getAsset) => {
    const captions = new Map();
    for (const item of toArray(entry.getIn(["data", "captions"]))) {
      if (item && typeof item.photo === "string" && item.caption)
        captions.set(item.photo, item.caption);
    }
    return toArray(entry.getIn(["data", "photos"]))
      .map((path, index) => ({
        url: resolveAssetUrl(path, getAsset),
        caption: captions.get(path) || "",
        index,
      }))
      .filter((item) => item.url);
  };

  const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

  const placeholder = (text) =>
    html`<span className="text-stone-500 italic">${text}</span>`;

  // ---------------------------------------------------------------------------
  // Website building blocks (mirror the Astro components)
  // ---------------------------------------------------------------------------

  // PageHero.astro
  const PageHero = ({
    title,
    titlePlaceholder,
    image,
    position,
    compact,
    badges,
    children,
  }) => html`
    <section
      className=${
        compact
          ? "relative isolate mb-section flex items-end overflow-hidden bg-stone-900 text-white min-h-[clamp(16rem,75vw,24rem)]"
          : "relative isolate mb-section flex items-end overflow-hidden bg-stone-900 text-white min-h-[22rem] sm:min-h-[28rem]"
      }
      data-key-path="cover"
    >
      <div className="absolute inset-0 -z-10">
        ${
          image &&
          html`<img
            src=${image}
            alt=""
            className="absolute top-0 left-0 size-full object-cover"
            style=${{ objectPosition: position }}
          />`
        }
      </div>
      <div
        className="absolute inset-0 -z-10 bg-gradient-to-t from-stone-950/85 via-stone-950/40 to-stone-950/30"
      ></div>
      <div
        className=${compact ? "container-page pt-16 pb-4 sm:pt-20 sm:pb-6" : "container-page pt-28 pb-12 sm:pb-16"}
      >
        ${badges}
        <h1
          className=${
            compact
              ? "text-4xl text-stone-200 leading-tight sm:text-6xl"
              : "text-4xl text-stone-200 leading-tight sm:text-6xl max-w-3xl"
          }
          data-key-path="title"
          tabIndex="0"
        >
          ${title || placeholder(titlePlaceholder)}
        </h1>
        ${children}
      </div>
    </section>
  `;

  const HeroBadges = ({ items }) =>
    items.length > 0 &&
    html`<div className="mb-3 flex flex-wrap gap-2">
      ${items.map(
        (item) =>
          html`<span
            key=${item.key}
            data-key-path=${item.key}
            className=${
              item.warn
                ? "rounded-full bg-amber-700 px-2.5 py-0.5 text-xs font-semibold tracking-wide uppercase text-white"
                : "rounded-full bg-moss-600 px-2.5 py-0.5 text-xs font-semibold tracking-wide uppercase text-white"
            }
          >
            ${item.label}
          </span>`,
      )}
    </div>`;

  // Gallery.astro
  const Gallery = ({ items, title }) => html`
    <div
      className="columns-1 gap-4 sm:columns-2 lg:columns-3"
      data-key-path="photos"
    >
      ${items.map(
        (item) => html`
          <a
            key=${item.index}
            className="group mb-4 block break-inside-avoid overflow-hidden rounded-lg bg-stone-200"
          >
            <img
              src=${item.url}
              alt=${item.caption || `${title}, photo ${item.index + 1} of ${items.length}`}
              className="w-full transition duration-500 group-hover:scale-[1.03] group-hover:opacity-90"
            />
            ${
              item.caption &&
              html`<span
                className="block px-3 py-2 text-sm text-stone-600"
                data-key-path="captions"
                >${item.caption}</span
              >`
            }
          </a>
        `,
      )}
    </div>
  `;

  // ProjectCard.astro + CardOverlay.astro
  const ProjectCard = ({ project }) => html`
    <article
      className="@container relative overflow-hidden rounded-xl bg-stone-900 shadow-md"
    >
      <a className="group block">
        ${
          project.coverUrl
            ? html`<img
                src=${project.coverUrl}
                alt=""
                className="aspect-4/5 w-full object-cover"
              />`
            : html`<div className="aspect-4/5 w-full"></div>`
        }
        <div
          className="absolute inset-0 bg-linear-to-t from-stone-950/90 via-stone-950/20 to-transparent transition-colors duration-400 group-hover:bg-stone-950/35"
        ></div>
        <div className="absolute inset-x-0 bottom-0 text-white p-5 sm:p-6">
          <h3 className="mt-1 text-2xl">${project.title}</h3>
          <p className="mt-1 text-sm text-white/75">
            ${project.location}${project.location && " · "}${plural(project.photoCount, "photo")}
          </p>
          ${
            project.summary &&
            html`<div
              className="grid grid-rows-[0fr] opacity-0 transition-[grid-template-rows,opacity] duration-400 ease-out group-hover:grid-rows-[1fr] group-hover:opacity-100"
            >
              <div className="overflow-hidden">
                <p className="pt-3 text-sm leading-relaxed">
                  ${project.summary}
                </p>
              </div>
            </div>`
          }
        </div>
      </a>
    </article>
  `;

  // ---------------------------------------------------------------------------
  // News & Newsletter (Email view + Website /news/ view)
  // ---------------------------------------------------------------------------
  const NewsWebPreview = ({
    data,
    coverPath,
    coverUrl,
    galleryItems,
    featuredProjects,
    bodyWidget,
    config,
  }) => {
    const localCover = coverUrl && !/^https?:/i.test(coverPath) ? coverUrl : "";
    const remoteCover = /^https?:/i.test(coverPath) ? coverPath : "";
    const projectCount = featuredProjects.length;

    return html`
      <div className="min-h-screen bg-stone-200 text-stone-900">
        <${PageHero}
          title=${data.title}
          titlePlaceholder="Newsletter title…"
          image=${localCover || config?.portfolioBannerUrl || ""}
          position=${config?.bannerCropPositions?.[data.bannerCrop]}
          compact=${!localCover}
          badges=${html`<${HeroBadges}
            items=${data.draft ? [{ key: "draft", label: "Hidden from /news/", warn: true }] : []}
          />`}
        >
          <dl
            className="mt-6 flex flex-wrap gap-x-8 gap-y-2 text-sm text-white/80"
          >
            <div>
              <dd data-key-path="date" tabIndex="0">
                ${formatDate(data.date)}
              </dd>
            </div>
            ${galleryItems.length > 0 && html`<div><dd>${plural(galleryItems.length, "photo")}</dd></div>`}
          </dl>
        <//>

        <article className="mb-section">
          <div className="container-page max-w-3xl">
            ${
              remoteCover &&
              html`<img
                src=${remoteCover}
                alt=${data.title}
                className="mb-8 w-full rounded-2xl bg-stone-200 shadow-sm"
              />`
            }
            <div
              className="prose prose-lg prose-stone max-w-none prose-headings:font-serif prose-a:text-moss-700 prose-a:underline-offset-2 hover:prose-a:text-moss-600"
            >
              ${data.summary && html`<p className="lead" data-key-path="summary" tabIndex="0">${data.summary}</p>`}
              <div data-cms-body data-key-path="body">${bodyWidget}</div>
            </div>
          </div>

          ${
            projectCount > 0 &&
            html`
              <section
                className="container-page mt-14 max-w-5xl border-t border-stone-300 pt-10"
                data-key-path="featuredProjects"
              >
                <h2 className="text-3xl sm:text-4xl">Featured Projects</h2>
                <div
                  className=${
                    projectCount === 1
                      ? "mt-6 grid gap-5 max-w-md"
                      : projectCount === 2
                        ? "mt-6 grid gap-5 sm:grid-cols-2"
                        : "mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
                  }
                >
                  ${featuredProjects.map((project) => html`<${ProjectCard} key=${project.slug} project=${project} />`)}
                </div>
              </section>
            `
          }
          ${
            galleryItems.length > 0 &&
            html`
              <section
                className="container-page mt-14 max-w-5xl border-t border-stone-300 pt-10"
              >
                <h2 className="mb-6 text-3xl sm:text-4xl">Photo Gallery</h2>
                <${Gallery} items=${galleryItems} title=${data.title} />
              </section>
            `
          }

          <div
            className="container-page mt-14 max-w-3xl border-t border-stone-300 pt-8"
          >
            <a className="font-semibold text-moss-600 hover:text-moss-700"
              >← All news & updates</a
            >
          </div>
        </article>
      </div>
    `;
  };

  // Mirrors the document built in src/lib/newsletter-email.ts (styles from email-styles.ts).
  const NewsEmailPreview = ({
    data,
    coverUrl,
    galleryItems,
    featuredProjects,
    bodyWidget,
    contact,
  }) => html`
    <div className="ssw-email">
      <div className="ssw-email-container">
        <div className="ssw-email-card">
          <div className="ssw-email-masthead">
            <img
              className="ssw-email-wordmark"
              src="/admin/wordmark-white.webp"
              alt=${contact.siteName || "Sandy Stoneworks"}
            />
            <p className="ssw-email-dateline" data-key-path="date" tabIndex="0">
              ${formatDate(data.date)} · ${contact.location}
            </p>
          </div>

          ${
            coverUrl &&
            html`<div data-key-path="cover" tabIndex="0">
              <img
                className="ssw-email-cover"
                src=${coverUrl}
                alt=${data.title}
              />
            </div>`
          }

          <div className="ssw-email-content">
            <h1 className="ssw-email-title" data-key-path="title" tabIndex="0">
              ${data.title || placeholder("Subject / Title…")}
            </h1>
            ${
              data.summary &&
              html`<p
                className="ssw-email-summary"
                data-key-path="summary"
                tabIndex="0"
              >
                ${data.summary}
              </p>`
            }
            <div className="ssw-email-body" data-cms-body data-key-path="body">
              ${bodyWidget}
            </div>
          </div>

          ${
            featuredProjects.length > 0 &&
            html`
              <div
                className="ssw-email-section"
                data-key-path="featuredProjects"
              >
                <h2 className="ssw-email-section-heading">Featured Projects</h2>
                ${featuredProjects.map(
                  (project) => html`
                    <div key=${project.slug} className="ssw-email-project">
                      ${
                        project.coverUrl &&
                        html`<img
                          className="ssw-email-project-image"
                          src=${project.coverUrl}
                          alt=${project.title}
                        />`
                      }
                      <div className="ssw-email-project-body">
                        <h3 className="ssw-email-project-title">
                          <a>${project.title}</a>
                        </h3>
                        ${project.location && html`<p className="ssw-email-project-location">${project.location}</p>`}
                        <p className="ssw-email-project-summary">
                          ${project.summary}
                        </p>
                        <a className="ssw-email-button">View project →</a>
                      </div>
                    </div>
                  `,
                )}
              </div>
            `
          }
          ${
            galleryItems.length > 0 &&
            html`
              <div className="ssw-email-section" data-key-path="photos">
                <h2 className="ssw-email-section-heading">Photos</h2>
                ${galleryItems.map(
                  (item) => html`
                    <figure
                      key=${item.index}
                      className="ssw-email-gallery-item"
                    >
                      <img
                        className="ssw-email-photo"
                        src=${item.url}
                        alt=${item.caption || data.title}
                      />
                      ${item.caption && html`<figcaption data-key-path="captions">${item.caption}</figcaption>`}
                    </figure>
                  `,
                )}
              </div>
            `
          }

          <div className="ssw-email-cta-wrap">
            <div className="ssw-email-cta">
              <div className="ssw-email-cta-text">
                <strong
                  >Have a project in mind, or know someone who does?</strong
                ><br />
                Simply reply to this email, call <a>${contact.phone}</a>, or
                visit <a>${contact.siteHost}/contact</a>.
              </div>
            </div>
          </div>
        </div>

        <div className="ssw-email-footer">
          <p>
            <a>View this update on the website</a> · <a>Portfolio</a> ·
            <a>Contact</a>
          </p>
          <p>
            ${contact.siteName} · ${contact.serviceArea}<br />
            ${contact.mailingAddress} · ${contact.phone}
          </p>
          <p style=${{ margin: 0 }}>
            You’re receiving this occasional update as a past client or contact
            of ${contact.siteName}.<br />
            <a>Unsubscribe (active in real broadcast)</a>
          </p>
        </div>
      </div>
    </div>
  `;

  const NewsPreview = ({ entry, widgetFor, getAsset, getCollection }) => {
    const [mode, setMode] = useState("email");
    const [projectsBySlug, setProjectsBySlug] = useState({});
    const config = usePreviewConfig();

    useEffect(() => {
      let active = true;
      getCollection("projects")
        .then((items) => {
          if (!active || !items) return;
          const map = {};
          items.forEach((item) => {
            const rawSlug = item.get("slug") || "";
            map[rawSlug.replace(/\/index$/, "")] = item;
            map[rawSlug] = item;
          });
          setProjectsBySlug(map);
        })
        .catch(() => {});

      return () => {
        active = false;
      };
    }, []);

    const data = {
      title: entry.getIn(["data", "title"]) || "",
      date: entry.getIn(["data", "date"]) || "",
      summary: entry.getIn(["data", "summary"]) || "",
      bannerCrop: entry.getIn(["data", "bannerCrop"]) || "center",
      draft: Boolean(entry.getIn(["data", "draft"])),
    };
    const coverPath = entry.getIn(["data", "cover"]) || "";
    const coverUrl = resolveAssetUrl(coverPath, getAsset);
    const galleryItems = getGalleryItems(entry, getAsset);

    const featuredProjects = toArray(entry.getIn(["data", "featuredProjects"]))
      .map((slug) => {
        const clean = String(slug).replace(/\/index$/, "");
        const project = projectsBySlug[clean] || projectsBySlug[slug];
        if (!project) return null;
        return {
          slug: clean,
          title: project.getIn(["data", "title"]) || clean,
          location: project.getIn(["data", "location"]) || "",
          summary: project.getIn(["data", "summary"]) || "",
          photoCount: toArray(project.getIn(["data", "photos"])).length,
          coverUrl: resolveProjectCoverUrl(project, getAsset),
        };
      })
      .filter(Boolean);

    const contact = {
      siteName: config?.contact?.siteName || "",
      siteHost: (config?.siteUrl || "").replace(/^https?:\/\//, ""),
      phone: config?.contact?.phone || "",
      location: config?.contact?.location || "",
      serviceArea: config?.contact?.serviceArea || "",
      mailingAddress: config?.contact?.mailingAddress || "",
    };

    const props = {
      data,
      coverPath,
      coverUrl,
      galleryItems,
      featuredProjects,
      contact,
      config,
      bodyWidget: widgetFor("body"),
    };

    const switchMode = (next) => (event) => {
      event.preventDefault();
      event.stopPropagation();
      setMode(next);
    };

    return html`<${Fragment}>
      <div className="cms-mode-bar">
        <div
          className="inline-flex gap-0.5 rounded-full bg-white/10 p-0.5"
          role="group"
          aria-label="Preview view"
        >
          <button
            type="button"
            className="cms-mode-tab"
            aria-pressed=${mode === "email"}
            onClick=${switchMode("email")}
          >
            Email preview
          </button>
          <button
            type="button"
            className="cms-mode-tab"
            aria-pressed=${mode === "web"}
            onClick=${switchMode("web")}
          >
            Web post (/news)
          </button>
        </div>
        <span className="whitespace-nowrap text-stone-300">
          ${data.draft ? "Hidden draft" : "Live preview · click any section to jump to it"}
        </span>
      </div>
      ${mode === "web" ? html`<${NewsWebPreview} ...${props} />` : html`<${NewsEmailPreview} ...${props} />`}
    <//>`;
  };

  // ---------------------------------------------------------------------------
  // Projects (matches /portfolio/<slug>/)
  // ---------------------------------------------------------------------------
  const ProjectPreview = ({ entry, widgetFor, getAsset, getCollection }) => {
    const [serviceNames, setServiceNames] = useState({});
    const config = usePreviewConfig();

    useEffect(() => {
      let active = true;
      getCollection("pages", "services")
        .then((servicesEntry) => {
          if (!active || !servicesEntry) return;
          const map = {};
          for (const s of toArray(servicesEntry.getIn(["data", "services"]))) {
            if (s?.slug) map[s.slug] = s.name || s.slug;
          }
          setServiceNames(map);
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, []);

    const title = entry.getIn(["data", "title"]) || "";
    const location = entry.getIn(["data", "location"]) || "";
    const summary = entry.getIn(["data", "summary"]) || "";
    const services = toArray(entry.getIn(["data", "services"]));
    const bannerCrop = entry.getIn(["data", "bannerCrop"]) || "center";
    const galleryItems = getGalleryItems(entry, getAsset);
    const coverUrl =
      resolveAssetUrl(entry.getIn(["data", "cover"]), getAsset) ||
      galleryItems[0]?.url ||
      "";

    const badges = [];
    if (entry.getIn(["data", "featured"]))
      badges.push({ key: "featured", label: "★ Shown on home page" });
    if (entry.getIn(["data", "draft"]))
      badges.push({ key: "draft", label: "Hidden from portfolio", warn: true });

    return html`<${Fragment}>
      <div className="cms-mode-bar">
        <strong>Portfolio page preview</strong>
        <span className="whitespace-nowrap text-stone-300"
          >Banner crop: ${bannerCrop} · click any section to jump to it</span
        >
      </div>

      <div className="min-h-screen bg-stone-200 text-stone-900">
        <${PageHero}
          title=${title}
          titlePlaceholder="Project title…"
          image=${coverUrl}
          position=${config?.bannerCropPositions?.[bannerCrop]}
          badges=${html`<${HeroBadges} items=${badges} />`}
        >
          <dl
            className="mt-6 flex flex-wrap gap-x-8 gap-y-2 text-sm text-white/80"
          >
            ${location && html`<div><dd data-key-path="location" tabIndex="0">${location}</dd></div>`}
            <div>
              <dd data-key-path="date" tabIndex="0">
                ${formatDate(entry.getIn(["data", "date"]), false)}
              </dd>
            </div>
            <div><dd>${galleryItems.length} photos</dd></div>
          </dl>
        <//>

        <article className="mb-section">
          <div
            className="container-page grid gap-10 lg:grid-cols-[1fr_18rem] lg:gap-16"
          >
            <div
              className="prose prose-lg prose-stone max-w-none prose-headings:font-serif"
            >
              <p className="lead mb-15" data-key-path="summary" tabIndex="0">
                ${summary || placeholder("Short summary…")}
              </p>
              <div data-cms-body data-key-path="body">${widgetFor("body")}</div>
            </div>
            ${
              services.length > 0 &&
              html`
                <aside data-key-path="services" tabIndex="0">
                  <h2
                    className="text-sm font-semibold tracking-wider text-stone-500 uppercase"
                  >
                    Services
                  </h2>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    ${services.map(
                      (slug) =>
                        html`<li key=${slug}>
                          <a className="service-tag"
                            >${serviceNames[slug] || slug}</a
                          >
                        </li>`,
                    )}
                  </ul>
                </aside>
              `
            }
          </div>

          <div className="container-page mt-12">
            <${Gallery} items=${galleryItems} title=${title} />
          </div>
        </article>
      </div>
    <//>`;
  };

  CMS.registerPreviewStyle("/admin/preview.css", { collection: "news" });
  CMS.registerPreviewStyle("/admin/preview.css", { collection: "projects" });
  CMS.registerPreviewTemplate("news", NewsPreview);
  CMS.registerPreviewTemplate("projects", ProjectPreview);
})();

// Live custom preview templates for Sveltia CMS (`news` and `projects`).
// Uses Sveltia's bundled React 19 (`CMS.React`) and HTM (`window.html`) — no build step needed.
(() => {
  if (typeof CMS === 'undefined' || typeof html === 'undefined') return;

  const { useState, useEffect } = CMS.React;
  const RAW_BASE = 'https://raw.githubusercontent.com/sandystoneworks/sandystoneworks.com/main/';

  const CROP_POSITIONS = {
    top: 'center 0%',
    upper: 'center 25%',
    center: 'center 50%',
    lower: 'center 75%',
    bottom: 'center 100%',
  };

  const toArray = (value) => {
    if (!value) return [];
    if (typeof value.toJS === 'function') {
      const js = value.toJS();
      return Array.isArray(js) ? js : [];
    }
    return Array.isArray(value) ? value : [];
  };

  const resolveAssetUrl = (path, getAsset) => {
    if (!path || typeof path !== 'string') return '';
    if (/^(?:https?:|blob:|data:)/i.test(path)) return path;
    try {
      const asset = getAsset(path);
      if (asset?.url) return asset.url;
      if (typeof asset?.toString === 'function') {
        const str = asset.toString();
        if (str && str !== '[object Object]') return str;
      }
    } catch {
      // Fall through to raw path.
    }
    return path;
  };

  const resolveProjectCoverUrl = (project, getAsset) => {
    if (!project) return '';
    const slug = project.get('slug');
    const cover = project.getIn(['data', 'cover']);
    const photos = toArray(project.getIn(['data', 'photos']));
    const file = cover || photos[0];
    if (!file || typeof file !== 'string') return '';
    if (/^(?:https?:|blob:|data:)/i.test(file)) return file;
    if (file.startsWith('/')) {
      return resolveAssetUrl(file, getAsset) || RAW_BASE + file.slice(1);
    }
    const repoPath = `src/content/projects/${slug}/${file.replace(/^\.\//, '')}`;
    const asset = getAsset(`/${repoPath}`);
    if (asset?.url && asset.url.startsWith('blob:')) return asset.url;
    return RAW_BASE + repoPath;
  };

  const formatDate = (raw, withDay = true) => {
    if (!raw) {
      return new Date().toLocaleDateString('en-CA', {
        year: 'numeric',
        month: 'long',
        ...(withDay ? { day: 'numeric' } : {}),
      });
    }
    const str = typeof raw === 'string' ? raw : raw instanceof Date ? raw.toISOString() : String(raw);
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(str) ? `${str}T12:00:00Z` : str;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return str;
    return d.toLocaleDateString('en-CA', {
      year: 'numeric',
      month: 'long',
      ...(withDay ? { day: 'numeric' } : {}),
      timeZone: 'UTC',
    });
  };

  const buildCaptionMap = (captionsList) => {
    const map = new Map();
    for (const item of captionsList) {
      if (item && typeof item.photo === 'string' && item.caption) {
        map.set(item.photo, item.caption);
      }
    }
    return map;
  };

  // =========================================================================
  // News & Newsletter Live Preview (Email View + Website /news/ View)
  // =========================================================================
  const NewsPreview = ({ entry, widgetFor, getAsset, getCollection }) => {
    const [mode, setMode] = useState('email');
    const [projectsBySlug, setProjectsBySlug] = useState({});
    const [siteSettings, setSiteSettings] = useState(null);

    const title = entry.getIn(['data', 'title']) || '';
    const date = entry.getIn(['data', 'date']) || '';
    const summary = entry.getIn(['data', 'summary']) || '';
    const coverPath = entry.getIn(['data', 'cover']) || '';
    const bannerCrop = entry.getIn(['data', 'bannerCrop']) || 'center';
    const draft = Boolean(entry.getIn(['data', 'draft']));
    const featuredSlugs = toArray(entry.getIn(['data', 'featuredProjects']));
    const photoPaths = toArray(entry.getIn(['data', 'photos']));
    const captionsMap = buildCaptionMap(toArray(entry.getIn(['data', 'captions'])));

    useEffect(() => {
      let active = true;
      getCollection('projects')
        .then((items) => {
          if (!active || !items) return;
          const map = {};
          items.forEach((item) => {
            const rawSlug = item.get('slug') || '';
            const cleanSlug = rawSlug.replace(/\/index$/, '');
            map[cleanSlug] = item;
            map[rawSlug] = item;
          });
          setProjectsBySlug(map);
        })
        .catch(() => {});

      getCollection('pages', 'settings')
        .then((settingsEntry) => {
          if (!active || !settingsEntry) return;
          setSiteSettings(settingsEntry.get('data')?.toJS?.() ?? null);
        })
        .catch(() => {});

      return () => {
        active = false;
      };
    }, []);

    const coverUrl = resolveAssetUrl(coverPath, getAsset);
    const galleryItems = photoPaths
      .map((path, index) => ({
        path,
        url: resolveAssetUrl(path, getAsset),
        caption: captionsMap.get(path) || '',
        index,
      }))
      .filter((item) => item.url);

    const featuredProjects = featuredSlugs
      .map((slug) => {
        const clean = String(slug).replace(/\/index$/, '');
        const project = projectsBySlug[clean] || projectsBySlug[slug];
        if (!project) return null;
        return {
          slug: clean,
          title: project.getIn(['data', 'title']) || clean,
          location: project.getIn(['data', 'location']) || '',
          summary: project.getIn(['data', 'summary']) || '',
          coverUrl: resolveProjectCoverUrl(project, getAsset),
        };
      })
      .filter(Boolean);

    const phone = siteSettings?.contact?.phone || '250-589-6513';
    const location = siteSettings?.contact?.location || 'Victoria, BC';
    const serviceArea = siteSettings?.contact?.serviceArea || 'Greater Victoria and Pender Island';
    const mailingAddress = siteSettings?.newsletter?.mailingAddress || 'Victoria, BC, Canada';
    const formattedDate = formatDate(date, true);
    const bodyWidget = widgetFor('body');

    const switchMode = (next) => (event) => {
      event.preventDefault();
      event.stopPropagation();
      setMode(next);
    };

    const modeBar = html`
      <div class="ssw-mode-bar">
        <div class="ssw-mode-tabs" role="group" aria-label="Preview view">
          <button
            type="button"
            class="ssw-mode-tab"
            aria-pressed=${mode === 'email' ? 'true' : 'false'}
            onClick=${switchMode('email')}
          >
            Email preview
          </button>
          <button
            type="button"
            class="ssw-mode-tab"
            aria-pressed=${mode === 'web' ? 'true' : 'false'}
            onClick=${switchMode('web')}
          >
            Web post (/news)
          </button>
        </div>
        <span class="ssw-mode-meta">
          ${draft ? 'Hidden draft' : 'Live preview · click any section to jump to it'}
        </span>
      </div>
    `;

    if (mode === 'web') {
      const heroImg = coverUrl || galleryItems[0]?.url || '';
      const position = CROP_POSITIONS[bannerCrop] || 'center 50%';

      return html`
        ${modeBar}
        <div class="ssw-web-canvas">
          <section class="ssw-hero ${heroImg ? '' : 'ssw-hero--compact'}" data-key-path="cover">
            ${
              heroImg &&
              html`<img
                class="ssw-hero-img"
                src=${heroImg}
                alt=""
                style="object-position: ${position}"
              />`
            }
            <div class="ssw-hero-scrim"></div>
            <div class="ssw-hero-inner">
              ${
                draft &&
                html`<div class="ssw-hero-badges">
                  <span class="ssw-badge ssw-badge--warn" data-key-path="draft">Hidden from /news/</span>
                </div>`
              }
              <h1 class="ssw-hero-title" data-key-path="title" tabindex="0">
                ${title || html`<span class="ssw-placeholder">Newsletter title…</span>`}
              </h1>
              <ul class="ssw-hero-meta">
                <li data-key-path="date" tabindex="0">${formattedDate}</li>
                ${
                  galleryItems.length > 0 &&
                  html`<li>${galleryItems.length} ${galleryItems.length === 1 ? 'photo' : 'photos'}</li>`
                }
              </ul>
            </div>
          </section>

          <div class="ssw-web-container">
            ${
              summary &&
              html`<p class="ssw-web-lead" data-key-path="summary" tabindex="0">${summary}</p>`
            }
            <div class="ssw-rich-body" data-key-path="body">${bodyWidget}</div>

            ${
              featuredProjects.length > 0 &&
              html`
                <section class="ssw-web-section" data-key-path="featuredProjects">
                  <h2>Featured Projects</h2>
                  <div class="ssw-web-project-grid">
                    ${featuredProjects.map(
                      (project) => html`
                        <article key=${project.slug} class="ssw-web-project-card">
                          ${project.coverUrl && html`<img src=${project.coverUrl} alt="" />`}
                          <div class="ssw-web-project-card-overlay">
                            <h3>${project.title}</h3>
                            ${project.location && html`<p>${project.location}</p>`}
                          </div>
                        </article>
                      `,
                    )}
                  </div>
                </section>
              `
            }

            ${
              galleryItems.length > 0 &&
              html`
                <section class="ssw-web-section" data-key-path="photos">
                  <h2>Photo Gallery</h2>
                  <div class="ssw-web-gallery">
                    ${galleryItems.map(
                      (item) => html`
                        <figure key=${item.index} class="ssw-web-gallery-item">
                          <img src=${item.url} alt=${item.caption || title} />
                          ${
                            item.caption &&
                            html`<figcaption data-key-path="captions">${item.caption}</figcaption>`
                          }
                        </figure>
                      `,
                    )}
                  </div>
                </section>
              `
            }
          </div>
        </div>
      `;
    }

    // Default: Email Preview
    return html`
      ${modeBar}
      <div class="ssw-email-canvas">
        <div class="ssw-email-card">
          <header class="ssw-email-masthead">
            <img class="ssw-email-wordmark" src="/admin/wordmark-white.webp" alt="Sandy Stoneworks" />
            <p class="ssw-email-date" data-key-path="date" tabindex="0">
              ${formattedDate} · ${location}
            </p>
          </header>

          ${
            coverUrl &&
            html`
              <div data-key-path="cover" tabindex="0">
                <img class="ssw-email-cover" src=${coverUrl} alt=${title} />
              </div>
            `
          }

          <div class="ssw-email-body">
            <h1 class="ssw-email-title" data-key-path="title" tabindex="0">
              ${title || html`<span class="ssw-placeholder">Subject / Title…</span>`}
            </h1>
            ${
              summary &&
              html`<p class="ssw-email-summary" data-key-path="summary" tabindex="0">${summary}</p>`
            }
            <div class="ssw-rich-body" data-key-path="body">${bodyWidget}</div>
          </div>

          ${
            featuredProjects.length > 0 &&
            html`
              <section class="ssw-email-section" data-key-path="featuredProjects">
                <h2 class="ssw-email-section-heading">Featured Projects</h2>
                ${featuredProjects.map(
                  (project) => html`
                    <div key=${project.slug} class="ssw-email-project">
                      ${project.coverUrl && html`<img src=${project.coverUrl} alt=${project.title} />`}
                      <div class="ssw-email-project-body">
                        <h3 class="ssw-email-project-title">${project.title}</h3>
                        ${project.location && html`<p class="ssw-email-project-loc">${project.location}</p>`}
                        ${project.summary && html`<p class="ssw-email-project-summary">${project.summary}</p>`}
                        <span class="ssw-pill-btn">View project →</span>
                      </div>
                    </div>
                  `,
                )}
              </section>
            `
          }

          ${
            galleryItems.length > 0 &&
            html`
              <section class="ssw-email-section" data-key-path="photos">
                <h2 class="ssw-email-section-heading">Photos</h2>
                ${galleryItems.map(
                  (item) => html`
                    <figure key=${item.index} class="ssw-email-gallery-item">
                      <img src=${item.url} alt=${item.caption || title} />
                      ${
                        item.caption &&
                        html`<figcaption data-key-path="captions">${item.caption}</figcaption>`
                      }
                    </figure>
                  `,
                )}
              </section>
            `
          }

          <div class="ssw-email-cta">
            <strong>Have a project in mind, or know someone who does?</strong>
            <br />
            Simply reply to this email, call <strong>${phone}</strong>, or visit sandystoneworks.com/contact.
          </div>
        </div>

        <footer class="ssw-email-footer">
          <div>View this update on the website · Portfolio · Contact</div>
          <div>Sandy Stoneworks · ${serviceArea}</div>
          <div>${mailingAddress} · ${phone}</div>
          <div>Unsubscribe (added automatically by Resend)</div>
        </footer>
      </div>
    `;
  };

  // =========================================================================
  // Projects Live Preview (matches /portfolio/<slug>/)
  // =========================================================================
  const ProjectPreview = ({ entry, widgetFor, getAsset, getCollection }) => {
    const [serviceNames, setServiceNames] = useState({});

    const title = entry.getIn(['data', 'title']) || '';
    const date = entry.getIn(['data', 'date']) || '';
    const location = entry.getIn(['data', 'location']) || '';
    const summary = entry.getIn(['data', 'summary']) || '';
    const services = toArray(entry.getIn(['data', 'services']));
    const photoPaths = toArray(entry.getIn(['data', 'photos']));
    const coverPath = entry.getIn(['data', 'cover']) || photoPaths[0] || '';
    const bannerCrop = entry.getIn(['data', 'bannerCrop']) || 'center';
    const featured = Boolean(entry.getIn(['data', 'featured']));
    const draft = Boolean(entry.getIn(['data', 'draft']));
    const captionsMap = buildCaptionMap(toArray(entry.getIn(['data', 'captions'])));

    useEffect(() => {
      let active = true;
      getCollection('pages', 'services')
        .then((servicesEntry) => {
          if (!active || !servicesEntry) return;
          const list = toArray(servicesEntry.getIn(['data', 'services']));
          const map = {};
          for (const s of list) {
            if (s?.slug) map[s.slug] = s.name || s.slug;
          }
          setServiceNames(map);
        })
        .catch(() => {});

      return () => {
        active = false;
      };
    }, []);

    const coverUrl = resolveAssetUrl(coverPath, getAsset);
    const position = CROP_POSITIONS[bannerCrop] || 'center 50%';
    const galleryItems = photoPaths
      .map((path, index) => ({
        path,
        url: resolveAssetUrl(path, getAsset),
        caption: captionsMap.get(path) || '',
        index,
      }))
      .filter((item) => item.url);

    const bodyWidget = widgetFor('body');

    return html`
      <div class="ssw-mode-bar">
        <span><strong>Portfolio Page Preview</strong></span>
        <span class="ssw-mode-meta">Banner crop: ${bannerCrop} · click any section to jump to it</span>
      </div>

      <div class="ssw-web-canvas">
        <section class="ssw-hero ${coverUrl ? '' : 'ssw-hero--compact'}" data-key-path="cover">
          ${
            coverUrl &&
            html`<img
              class="ssw-hero-img"
              src=${coverUrl}
              alt=""
              style="object-position: ${position}"
            />`
          }
          <div class="ssw-hero-scrim"></div>
          <div class="ssw-hero-inner">
            ${
              (featured || draft) &&
              html`
                <div class="ssw-hero-badges">
                  ${
                    featured &&
                    html`<span class="ssw-badge" data-key-path="featured">★ Shown on home page</span>`
                  }
                  ${
                    draft &&
                    html`<span class="ssw-badge ssw-badge--warn" data-key-path="draft">Hidden from portfolio</span>`
                  }
                </div>
              `
            }
            <h1 class="ssw-hero-title" data-key-path="title" tabindex="0">
              ${title || html`<span class="ssw-placeholder">Project title…</span>`}
            </h1>
            <ul class="ssw-hero-meta">
              ${location && html`<li data-key-path="location" tabindex="0">${location}</li>`}
              <li data-key-path="date" tabindex="0">${formatDate(date, false)}</li>
              <li>${galleryItems.length} ${galleryItems.length === 1 ? 'photo' : 'photos'}</li>
            </ul>
          </div>
        </section>

        <div class="ssw-web-container">
          <div class="ssw-project-layout">
            <div>
              ${
                summary &&
                html`<p class="ssw-web-lead" data-key-path="summary" tabindex="0">${summary}</p>`
              }
              <div class="ssw-rich-body" data-key-path="body">${bodyWidget}</div>
            </div>

            ${
              services.length > 0 &&
              html`
                <aside data-key-path="services" tabindex="0">
                  <h2 class="ssw-services-heading">Services</h2>
                  <ul class="ssw-service-chips">
                    ${services.map(
                      (slug) => html`<li key=${slug} class="ssw-service-chip">${serviceNames[slug] || slug}</li>`,
                    )}
                  </ul>
                </aside>
              `
            }
          </div>

          ${
            galleryItems.length > 0 &&
            html`
              <section class="ssw-web-section" data-key-path="photos">
                <h2>Gallery</h2>
                <div class="ssw-web-gallery">
                  ${galleryItems.map(
                    (item) => html`
                      <figure key=${item.index} class="ssw-web-gallery-item">
                        <img src=${item.url} alt=${item.caption || title} />
                        ${
                          item.caption &&
                          html`<figcaption data-key-path="captions">${item.caption}</figcaption>`
                        }
                      </figure>
                    `,
                  )}
                </div>
              </section>
            `
          }
        </div>
      </div>
    `;
  };

  CMS.registerPreviewStyle('/admin/previews.css', { collection: 'news' });
  CMS.registerPreviewStyle('/admin/previews.css', { collection: 'projects' });
  CMS.registerPreviewTemplate('news', NewsPreview);
  CMS.registerPreviewTemplate('projects', ProjectPreview);
})();

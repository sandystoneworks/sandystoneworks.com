/**
 * Shared newsletter email markup tree.
 *
 * Used by:
 * - `src/lib/newsletter-email.ts` (server HTML serializer + inline styles)
 * - `public/admin/previews.js` (CMS live preview React renderer, loaded from /admin/email-template.js)
 *
 * Keep this file browser-safe: no imports, no Node APIs. Styling comes from `email-styles.ts`
 * via the node's `style` name (server) or `className` (preview CSS).
 */

const TABLE_ATTRS = {
  role: "presentation",
  width: "100%",
  cellpadding: "0",
  cellspacing: "0",
  border: "0",
};

const clean = (children) => {
  const list = Array.isArray(children) ? children : [children];
  return list
    .flat(Infinity)
    .filter((child) => child !== null && child !== undefined && child !== false);
};

const node = (tag, props = {}, children = []) => ({
  tag,
  ...props,
  children: clean(children),
});

const table = (props = {}, children = []) =>
  node("table", { attrs: TABLE_ATTRS, ...props }, children);

const tr = (children) => node("tr", {}, children);
const td = (props, children) => node("td", props, children);
const p = (props, children) => node("p", props, children);
const a = (props, children) => node("a", props, children);
const img = (props) => node("img", props);
const strong = (props, children) => node("strong", props, children);
const br = () => node("br");

const linkAttrs = (href) => (href ? { href } : {});

function previewBanner(model) {
  return table(
    { style: "previewBanner", key: "preview-banner" },
    [
      tr(
        td(
          { style: "previewBannerText" },
          [
            strong({ style: "previewBannerStrong" }, ["Test Preview"]),
            " — This preview was sent automatically from your draft.",
            br(),
            a(
              {
                style: "previewBannerLink",
                attrs: linkAttrs(model.previewWebUrl),
              },
              ["View web preview"],
            ),
            "\u00a0·\u00a0",
            a(
              {
                style: "previewBannerLink",
                attrs: linkAttrs(model.resendBroadcastsUrl),
              },
              ["Open Resend Broadcasts →"],
            ),
          ],
        ),
      ),
    ],
  );
}

function masthead(model) {
  const { contact, wordmarkUrl, formattedDate, widths, homeUrl } = model;
  return tr(
    td(
      {
        attrs: { align: "center" },
        style: "masthead",
        className: "ssw-email-masthead",
      },
      [
        a(
          {
            style: "inlineBlockLink",
            className: "ssw-email-inline-link",
            attrs: linkAttrs(homeUrl),
          },
          [
            img({
              style: "wordmark",
              className: "ssw-email-wordmark",
              attrs: {
                src: wordmarkUrl,
                alt: contact.siteName,
                width: widths?.wordmark,
              },
            }),
          ],
        ),
        p(
          {
            style: "dateline",
            className: "ssw-email-dateline",
            keyPath: "date",
            focusable: true,
          },
          [`${formattedDate} · ${contact.location}`],
        ),
      ],
    ),
  );
}

function coverRow(model) {
  if (!model.coverUrl) return null;
  return tr(
    td(
      {
        style: "flush",
        className: "ssw-email-flush",
        keyPath: "cover",
        focusable: true,
      },
      [
        img({
          style: "cover",
          className: "ssw-email-cover",
          attrs: {
            src: model.coverUrl,
            alt: model.title,
            width: model.widths?.email,
          },
        }),
      ],
    ),
  );
}

function projectCard(project, model, index) {
  const key = project.key ?? project.slug ?? index;
  const href = project.url || "";
  return table(
    {
      style: "project",
      className: "ssw-email-project",
      key,
    },
    [
      project.coverUrl
        ? tr(
            td({ style: "flush", className: "ssw-email-flush" }, [
              a(
                {
                  style: "blockLink",
                  className: "ssw-email-block-link",
                  attrs: linkAttrs(href),
                },
                [
                  img({
                    style: "projectImage",
                    className: "ssw-email-project-image",
                    attrs: {
                      src: project.coverUrl,
                      alt: project.title,
                      width: model.widths?.projectImage,
                    },
                  }),
                ],
              ),
            ]),
          )
        : null,
      tr(
        td(
          { style: "projectBody", className: "ssw-email-project-body" },
          [
            node(
              "h3",
              { style: "projectTitle", className: "ssw-email-project-title" },
              [
                a(
                  { style: "projectTitleLink", attrs: linkAttrs(href) },
                  [project.title],
                ),
              ],
            ),
            project.location
              ? p(
                  {
                    style: "projectLocation",
                    className: "ssw-email-project-location",
                  },
                  [project.location],
                )
              : null,
            p(
              {
                style: "projectSummary",
                className: "ssw-email-project-summary",
              },
              [project.summary],
            ),
            a(
              {
                style: "button",
                className: "ssw-email-button",
                attrs: linkAttrs(href),
              },
              ["View project →"],
            ),
          ],
        ),
      ),
    ],
  );
}

function galleryItem(item, model, index) {
  const key = item.key ?? item.index ?? index;
  return table(
    {
      style: "galleryItem",
      className: "ssw-email-gallery-item",
      key,
    },
    [
      tr(
        td({ style: "flush", className: "ssw-email-flush" }, [
          a(
            {
              style: "blockLink",
              className: "ssw-email-block-link",
              attrs: linkAttrs(model.galleryUrl),
            },
            [
              img({
                style: "photo",
                className: "ssw-email-photo",
                attrs: {
                  src: item.url,
                  alt: item.caption || `${model.title}, photo ${index + 1}`,
                  width: item.width,
                },
              }),
            ],
          ),
          item.caption
            ? p(
                {
                  style: "caption",
                  className: "ssw-email-caption",
                  keyPath: "captions",
                },
                [item.caption],
              )
            : null,
        ]),
      ),
    ],
  );
}

function card(model) {
  const { title, summary, contact, projects = [], gallery = [] } = model;
  return table(
    {
      style: "card",
      className: "ssw-email-card",
      key: "card",
    },
    [
      masthead(model),
      coverRow(model),
      tr(
        td(
          { style: "content", className: "ssw-email-content" },
          [
            node(
              "h1",
              {
                style: "title",
                className: "ssw-email-title",
                keyPath: "title",
                focusable: true,
              },
              [title],
            ),
            summary
              ? p(
                  {
                    style: "summary",
                    className: "ssw-email-summary",
                    keyPath: "summary",
                    focusable: true,
                  },
                  [summary],
                )
              : null,
            node(
              "div",
              {
                className: "ssw-email-body",
                keyPath: "body",
                editorBody: true,
              },
              [{ slot: "body" }],
            ),
          ],
        ),
      ),
      projects.length > 0
        ? tr(
            td(
              {
                style: "section",
                className: "ssw-email-section",
                keyPath: "featuredProjects",
              },
              [
                node(
                  "h2",
                  {
                    style: "sectionHeading",
                    className: "ssw-email-section-heading",
                  },
                  ["Featured Projects"],
                ),
                ...projects.map((project, index) =>
                  projectCard(project, model, index),
                ),
              ],
            ),
          )
        : null,
      gallery.length > 0
        ? tr(
            td(
              {
                style: "section",
                className: "ssw-email-section",
                keyPath: "photos",
              },
              [
                node(
                  "h2",
                  {
                    style: "sectionHeading",
                    className: "ssw-email-section-heading",
                  },
                  ["Photos"],
                ),
                ...gallery.map((item, index) => galleryItem(item, model, index)),
              ],
            ),
          )
        : null,
      tr(
        td(
          { style: "ctaWrap", className: "ssw-email-cta-wrap" },
          [
            table(
              { style: "cta", className: "ssw-email-cta" },
              [
                tr(
                  td(
                    { style: "ctaText", className: "ssw-email-cta-text" },
                    [
                      strong({ style: "ctaStrong" }, [
                        "Have a project in mind, or know someone who does?",
                      ]),
                      br(),
                      "Simply reply to this email, call ",
                      a(
                        {
                          style: "link",
                          attrs: linkAttrs(
                            contact.phone ? `tel:${contact.phone}` : "",
                          ),
                        },
                        [contact.phone],
                      ),
                      ", or visit ",
                      a(
                        {
                          style: "link",
                          attrs: linkAttrs(model.contactUrl),
                        },
                        [model.contactLabel],
                      ),
                      ".",
                    ],
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    ],
  );
}

function footer(model) {
  const { contact, footerWebUrl, portfolioUrl, contactUrl, unsubscribeHref } =
    model;
  const separator = "\u00a0·\u00a0";
  return table({ key: "footer" }, [
    tr(
      td(
        {
          attrs: { align: "center" },
          style: "footer",
          className: "ssw-email-footer",
        },
        [
          p({ style: "footerParagraph" }, [
            a(
              { style: "footerLink", attrs: linkAttrs(footerWebUrl) },
              ["View this update on the website"],
            ),
            separator,
            a(
              { style: "footerLink", attrs: linkAttrs(portfolioUrl) },
              ["Portfolio"],
            ),
            separator,
            a({ style: "footerLink", attrs: linkAttrs(contactUrl) }, [
              "Contact",
            ]),
          ]),
          p({ style: "footerParagraph" }, [
            `${contact.siteName} · ${contact.serviceArea}`,
            br(),
            `${contact.mailingAddress} · ${contact.phone}`,
          ]),
          p({ style: "footerParagraphLast" }, [
            `You’re receiving this occasional update as a past client or contact of ${contact.siteName}.`,
            br(),
            a(
              { style: "footerLink", attrs: linkAttrs(unsubscribeHref) },
              [model.unsubscribeLabel],
            ),
          ]),
        ],
      ),
    ),
  ]);
}

/**
 * Build the newsletter email markup tree.
 *
 * @param {object} model
 * @returns {object} root table node
 */
export function buildEmail(model) {
  const children = [];
  if (model.mode === "preview") children.push(previewBanner(model));
  children.push(card(model), footer(model));

  return table(
    {
      style: "container",
      className: "ssw-email-container",
      key: "container",
    },
    [
      tr(
        td(
          { style: "flush", className: "ssw-email-flush" },
          children,
        ),
      ),
    ],
  );
}

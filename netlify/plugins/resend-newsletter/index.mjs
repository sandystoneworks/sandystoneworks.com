import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import siteConfig from "../../../src/data/site-config.json" with { type: "json" };
import emailTokens from "../../../src/data/email-tokens.json" with { type: "json" };

const RESEND_API = "https://api.resend.com";
const RESEND_BROADCASTS_URL = siteConfig.resendBroadcastsUrl;
const c = emailTokens.colors;
const f = emailTokens.fonts;

async function resendRequest(
  apiKey,
  path,
  { method = "GET", body, headers = {} } = {},
) {
  const res = await fetch(`${RESEND_API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let json = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { message: text };
  }

  if (!res.ok) {
    throw new Error(
      `Resend ${method} ${path} failed (${res.status}): ${json.message || text}`,
    );
  }
  return json;
}

function extractNewsSlugs(paths) {
  const slugs = new Set();
  for (const file of paths) {
    const normalized = String(file).replace(/\\/g, "/").replace(/^\.\//, "");
    const match = normalized.match(/^src\/content\/news\/([^/]+)\//);
    if (match && match[1] && !match[1].startsWith(".")) {
      slugs.add(match[1]);
    }
  }
  return [...slugs];
}

function getChangedNewsSlugs(utils, context) {
  const commitRef = process.env.COMMIT_REF;
  const cachedRef = process.env.CACHED_COMMIT_REF;

  // Avoid re-sending on manual redeploys with no new commits.
  if (commitRef && cachedRef && commitRef === cachedRef) {
    console.log(
      "[resend-newsletter] Manual redeploy of same commit; skipping.",
    );
    return [];
  }

  const gitFiles = [
    ...(utils.git?.createdFiles ?? []),
    ...(utils.git?.modifiedFiles ?? []),
  ];
  const fromUtils = extractNewsSlugs(gitFiles);
  if (fromUtils.length > 0) return fromUtils;

  // Fallback for initial Deploy Previews where Netlify has no cached commit yet.
  if (context === "deploy-preview" || !cachedRef) {
    const candidates = ["origin/main...HEAD", "HEAD~1..HEAD"];
    for (const range of candidates) {
      try {
        const out = execSync(`git diff --name-only ${range}`, {
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
        });
        const found = extractNewsSlugs(out.split(/\r?\n/).filter(Boolean));
        if (found.length > 0) return found;
      } catch {
        // Try next fallback range.
      }
    }
  }

  return [];
}

async function listAllBroadcasts(apiKey) {
  const data = await resendRequest(apiKey, "/broadcasts");
  return Array.isArray(data?.data) ? data.data : [];
}

async function sendReadyNotification(
  apiKey,
  { from, replyTo, to, payload, broadcastId },
) {
  const broadcastUrl = broadcastId
    ? `${RESEND_BROADCASTS_URL}/${broadcastId}`
    : RESEND_BROADCASTS_URL;

  const html = `<!doctype html>
<html lang="en">
<body style="margin:0;padding:24px;background:${c.bg};font-family:${f.sans};color:${c.text};">
  <div style="max-width:560px;margin:0 auto;background:${c.card};border:1px solid ${c.border};border-radius:12px;padding:28px;">
    <h1 style="margin:0 0 12px 0;font-family:${f.serif};font-size:24px;color:${c.text};">Newsletter ready to send</h1>
    <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:${c.textMuted};">
      <strong>${payload.title}</strong> is now live on the website and a draft broadcast has been created in Resend.
    </p>
    <p style="margin:0 0 22px 0;">
      <a href="${broadcastUrl}" style="display:inline-block;padding:11px 20px;border-radius:999px;background:${c.moss};color:${c.card};font-size:14px;font-weight:600;text-decoration:none;">Open in Resend Broadcasts &rarr;</a>
    </p>
    <p style="margin:0;font-size:13px;line-height:1.6;color:${c.textSubtle};">
      Website post: <a href="${payload.webUrl}" style="color:${c.moss};">${payload.webUrl}</a>
    </p>
  </div>
</body>
</html>`;

  const text = [
    `Newsletter ready to send: ${payload.title}`,
    "",
    `Your post is now live on the website: ${payload.webUrl}`,
    `Review and send your draft broadcast in Resend: ${broadcastUrl}`,
  ].join("\n");

  await resendRequest(apiKey, "/emails", {
    method: "POST",
    body: {
      from,
      to: [to],
      reply_to: replyTo,
      subject: `[Ready to Send] ${payload.subject}`,
      html,
      text,
    },
  });
}

export const onPreBuild = async ({ constants, utils }) => {
  if (constants.IS_LOCAL) return;
  const restored = await utils.cache.restore("node_modules/.astro");
  console.log(
    `[resend-newsletter] Astro asset cache ${restored ? "restored" : "not found (cold build)"}.`,
  );
};

export const onPostBuild = async ({ constants, utils }) => {
  if (constants.IS_LOCAL) return;
  await utils.cache.save("node_modules/.astro");
};

export const onSuccess = async ({ constants, utils }) => {
  if (constants.IS_LOCAL) {
    return;
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.log("[resend-newsletter] RESEND_API_KEY not set; skipping.");
    return;
  }

  const context = process.env.CONTEXT || "production";
  const changedSlugs = getChangedNewsSlugs(utils, context);

  if (changedSlugs.length === 0) {
    console.log(
      "[resend-newsletter] No changes under src/content/news/; skipping.",
    );
    return;
  }

  console.log(
    `[resend-newsletter] Context=${context}, changed news slugs: ${changedSlugs.join(", ")}`,
  );

  const summaryLines = [];

  try {
    let broadcasts = null;

    for (const slug of changedSlugs) {
      const jsonPath = join(constants.PUBLISH_DIR, "news", slug, "email.json");
      if (!existsSync(jsonPath)) {
        console.log(
          `[resend-newsletter] No built email.json for "${slug}" (draft or removed); skipping.`,
        );
        continue;
      }

      const payload = JSON.parse(readFileSync(jsonPath, "utf8"));
      const from = process.env.NEWSLETTER_FROM || payload.from;
      const replyTo = process.env.NEWSLETTER_REPLY_TO || payload.replyTo;
      const testEmail =
        process.env.NEWSLETTER_TEST_EMAIL || payload.defaultTestEmail;

      if (context === "production") {
        const segmentId =
          process.env.RESEND_SEGMENT_ID || process.env.RESEND_AUDIENCE_ID;
        if (!segmentId) {
          summaryLines.push(
            `Skipped broadcast for "${slug}": set RESEND_SEGMENT_ID in Netlify environment variables.`,
          );
          continue;
        }

        broadcasts ??= await listAllBroadcasts(apiKey);
        const tag = `[${slug}]`;
        const broadcastName = `${payload.title} ${tag}`;
        const existing = broadcasts.find(
          (b) => typeof b.name === "string" && b.name.endsWith(tag),
        );

        if (existing) {
          if (existing.status === "draft") {
            await resendRequest(apiKey, `/broadcasts/${existing.id}`, {
              method: "PATCH",
              body: {
                name: broadcastName,
                segment_id: segmentId,
                from,
                reply_to: replyTo,
                subject: payload.subject,
                html: payload.broadcastHtml,
                text: payload.text,
              },
            });
            summaryLines.push(
              `Updated draft broadcast in Resend for "${slug}" (${existing.id}).`,
            );
          } else {
            summaryLines.push(
              `Skipped "${slug}": Resend broadcast (${existing.id}) already has status "${existing.status}". Website post updated only.`,
            );
          }
        } else {
          const created = await resendRequest(apiKey, "/broadcasts", {
            method: "POST",
            body: {
              name: broadcastName,
              segment_id: segmentId,
              from,
              reply_to: replyTo,
              subject: payload.subject,
              html: payload.broadcastHtml,
              text: payload.text,
              send: false,
            },
          });
          summaryLines.push(
            `Created draft broadcast in Resend for "${slug}" (${created.id}).`,
          );

          if (testEmail) {
            try {
              await sendReadyNotification(apiKey, {
                from,
                replyTo,
                to: testEmail,
                payload,
                broadcastId: created.id,
              });
              summaryLines.push(
                `Sent ready-to-send notification email to ${testEmail}.`,
              );
            } catch (notifyErr) {
              console.warn(
                "[resend-newsletter] Ready notification failed:",
                notifyErr.message,
              );
            }
          }
        }
      } else {
        // Deploy preview / branch deploy: automatically send a preview test email!
        if (!testEmail) {
          summaryLines.push(
            `Skipped preview email for "${slug}": no NEWSLETTER_TEST_EMAIL or settings testEmail configured.`,
          );
          continue;
        }

        const commitRef = (
          process.env.COMMIT_REF || Date.now().toString()
        ).slice(0, 12);
        await resendRequest(apiKey, "/emails", {
          method: "POST",
          headers: {
            "Idempotency-Key": `news-preview-${commitRef}-${slug}`,
          },
          body: {
            from,
            to: [testEmail],
            reply_to: replyTo,
            subject: `[Preview] ${payload.subject}`,
            html: payload.previewHtml,
            text: payload.previewTextBody,
          },
        });
        summaryLines.push(
          `Sent draft preview email for "${slug}" to ${testEmail}.`,
        );
      }
    }

    if (summaryLines.length > 0) {
      utils.status.show({
        title: "Resend Newsletter",
        summary: summaryLines[0],
        text: summaryLines.join("\n"),
      });
    }
  } catch (error) {
    // Report plugin error without blocking or failing the website deploy itself.
    utils.build.failPlugin(`Resend newsletter sync failed: ${error.message}`, {
      error,
    });
  }
};

import siteConfig from "../../src/data/site-config.json" with { type: "json" };

const REPO = siteConfig.repo;
const RESEND_API = "https://api.resend.com";
const GITHUB_API = "https://api.github.com";

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

async function githubFetch(path, token) {
  const res = await fetch(`${GITHUB_API}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "sandystoneworks-newsletter-preview",
    },
  });
  return res;
}

async function verifyRepoWriteAccess(token) {
  const res = await githubFetch(`/repos/${REPO}`, token);
  if (!res.ok) return false;
  const repo = await res.json();
  return Boolean(repo?.permissions?.push || repo?.permissions?.admin);
}

/**
 * Look for an open Sveltia draft PR for `slug` and return its Netlify Deploy Preview origin
 * (or `{ pending: true }` if the PR exists and Netlify is still building).
 */
async function findDraftPreviewOrigin(slug, token) {
  const pullsRes = await githubFetch(
    `/repos/${REPO}/pulls?state=open&per_page=30`,
    token,
  );
  if (!pullsRes.ok) return null;
  const pulls = await pullsRes.json();
  if (!Array.isArray(pulls) || pulls.length === 0) return null;

  // Sveltia preview branches usually contain `news` and the slug; check branch name first, then files.
  let matchingPr = pulls.find((pr) => {
    const ref = String(pr?.head?.ref || "").toLowerCase();
    return ref.includes("news") && ref.includes(slug.toLowerCase());
  });

  if (!matchingPr) {
    for (const pr of pulls) {
      const filesRes = await githubFetch(
        `/repos/${REPO}/pulls/${pr.number}/files?per_page=50`,
        token,
      );
      if (!filesRes.ok) continue;
      const files = await filesRes.json();
      if (
        Array.isArray(files) &&
        files.some((f) =>
          String(f.filename || "").startsWith(`src/content/news/${slug}/`),
        )
      ) {
        matchingPr = pr;
        break;
      }
    }
  }

  if (!matchingPr) return null;

  const sha = matchingPr.head?.sha;
  if (!sha) return { pending: true };

  // Check GitHub commit statuses for Netlify's deploy preview URL.
  const statusRes = await githubFetch(
    `/repos/${REPO}/commits/${sha}/status`,
    token,
  );
  if (statusRes.ok) {
    const combined = await statusRes.json();
    const statuses = Array.isArray(combined?.statuses) ? combined.statuses : [];
    const netlifyStatus = statuses.find(
      (s) =>
        String(s.context || "")
          .toLowerCase()
          .includes("deploy/netlify") ||
        String(s.target_url || "").includes("deploy-preview-"),
    );

    if (netlifyStatus?.target_url && netlifyStatus.state === "success") {
      try {
        return {
          origin: new URL(netlifyStatus.target_url).origin,
          pending: false,
        };
      } catch {
        // Continue to fallback below.
      }
    }
    if (netlifyStatus && netlifyStatus.state === "pending") {
      return { pending: true };
    }
  }

  // Fallback: Netlify Deploy Preview URL convention if site subdomain is known.
  const siteUrl = process.env.URL || "";
  const netlifyAppMatch = siteUrl.match(/^https:\/\/([^.]+)\.netlify\.app/i);
  const netlifySiteName = process.env.SITE_NAME || netlifyAppMatch?.[1];
  if (netlifySiteName && matchingPr.number) {
    return {
      origin: `https://deploy-preview-${matchingPr.number}--${netlifySiteName}.netlify.app`,
      pending: false,
    };
  }

  return { pending: true };
}

async function resolveEmailPayload(slug, token, requestOrigin) {
  const draft = await findDraftPreviewOrigin(slug, token);
  if (draft?.pending) {
    return {
      error:
        "Your latest draft is still building on Netlify (usually ~30 seconds after saving). Wait a moment and try again.",
      status: 409,
    };
  }

  const candidateOrigins = [];
  if (draft?.origin)
    candidateOrigins.push({ origin: draft.origin, source: "draft" });
  candidateOrigins.push({ origin: requestOrigin, source: "live" });

  for (const candidate of candidateOrigins) {
    const jsonUrl = `${candidate.origin}/news/${encodeURIComponent(slug)}/email.json`;
    const res = await fetch(jsonUrl, {
      headers: { Accept: "application/json" },
    });
    if (res.ok) {
      const payload = await res.json();
      return {
        payload,
        source: candidate.source,
        emailPreviewUrl: `${candidate.origin}/news/${encodeURIComponent(slug)}/email.html`,
        webPreviewUrl: `${candidate.origin}/news/${encodeURIComponent(slug)}/`,
      };
    }
  }

  return {
    error:
      "Could not find a built preview for this newsletter yet. Click Save in the CMS, wait ~30 seconds for Netlify to finish building, and try again.",
    status: 404,
  };
}

export default async (req) => {
  if (req.method !== "GET" && req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  if (!token) {
    return jsonResponse(
      { error: "Missing GitHub sign-in token. Please sign in to the CMS." },
      401,
    );
  }

  const hasAccess = await verifyRepoWriteAccess(token);
  if (!hasAccess) {
    return jsonResponse(
      {
        error:
          "Your GitHub account does not have write access to this repository.",
      },
      403,
    );
  }

  const url = new URL(req.url);
  const requestOrigin = url.origin;

  if (req.method === "GET") {
    const slug = (url.searchParams.get("slug") || "").trim();
    if (!/^[a-z0-9-]+$/i.test(slug)) {
      return jsonResponse({ error: "Invalid newsletter slug." }, 400);
    }

    const resolved = await resolveEmailPayload(slug, token, requestOrigin);
    if (resolved.error) {
      return jsonResponse({ error: resolved.error }, resolved.status);
    }

    return jsonResponse({
      ok: true,
      source: resolved.source,
      emailPreviewUrl: resolved.emailPreviewUrl,
      webPreviewUrl: resolved.webPreviewUrl,
    });
  }

  // POST: send preview email via Resend
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return jsonResponse(
      {
        error:
          "RESEND_API_KEY is not configured in Netlify environment variables yet.",
      },
      500,
    );
  }

  let body = {};
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON request body." }, 400);
  }

  const slug = String(body.slug || "").trim();
  if (!/^[a-z0-9-]+$/i.test(slug)) {
    return jsonResponse({ error: "Invalid newsletter slug." }, 400);
  }

  const resolved = await resolveEmailPayload(slug, token, requestOrigin);
  if (resolved.error) {
    return jsonResponse({ error: resolved.error }, resolved.status);
  }

  const { payload, source, emailPreviewUrl, webPreviewUrl } = resolved;
  const to = String(
    body.to ||
      process.env.NEWSLETTER_TEST_EMAIL ||
      payload.defaultTestEmail ||
      "",
  ).trim();

  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return jsonResponse(
      {
        error:
          "Please enter a valid recipient email address (or set NEWSLETTER_TEST_EMAIL).",
      },
      400,
    );
  }

  const from = process.env.NEWSLETTER_FROM || payload.from;
  const replyTo = process.env.NEWSLETTER_REPLY_TO || payload.replyTo;

  const sendRes = await fetch(`${RESEND_API}/emails`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      reply_to: replyTo,
      subject: `[Preview] ${payload.subject}`,
      html: payload.previewHtml,
      text: payload.previewTextBody,
    }),
  });

  const sendData = await sendRes.json().catch(() => ({}));
  if (!sendRes.ok) {
    return jsonResponse(
      {
        error: `Resend could not send the preview: ${sendData.message || sendRes.statusText}`,
      },
      502,
    );
  }

  return jsonResponse({
    ok: true,
    id: sendData.id,
    to,
    subject: `[Preview] ${payload.subject}`,
    source,
    emailPreviewUrl,
    webPreviewUrl,
  });
};

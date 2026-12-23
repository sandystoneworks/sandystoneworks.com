import type { APIRoute, GetStaticPaths } from "astro";
import { getNews, type NewsPost } from "../../../lib/news";
import { buildNewsletterEmail } from "../../../lib/newsletter-email";

export const getStaticPaths: GetStaticPaths = async () => {
  const posts = await getNews();
  return posts.map((post) => ({
    params: { id: post.id },
    props: { post },
  }));
};

export const GET: APIRoute = async ({ props, site }) => {
  const { post } = props as { post: NewsPost };
  const email = await buildNewsletterEmail(post, site);
  return new Response(JSON.stringify(email), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};

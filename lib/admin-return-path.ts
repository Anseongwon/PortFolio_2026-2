const fallbackPath = "/projects/manage";
const siteOrigin = "https://portfolio.invalid";
const sitePage = /^\/(?:about|guestbook|(?:projects|issues)(?:\/[a-z\d-]+)?|projects\/manage\/[a-z\d-]+|admin\/issues(?:\/(?:new|[a-z\d-]+\/edit))?)?\/?$/i;

export function getAdminReturnPath(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || /[\s\\]/.test(value)) {
    return fallbackPath;
  }

  const url = new URL(value, siteOrigin);
  if (url.origin !== siteOrigin || url.pathname.startsWith("//") || !sitePage.test(url.pathname)) return fallbackPath;
  return `${url.pathname}${url.search}${url.hash}`;
}

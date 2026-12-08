"use client";
import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

/**
 * Vercel Web Analytics: cookieless page-view counts, served and sent through
 * this site's own origin (/_vercel/insights). Only the page path is reported:
 * query strings and fragments are dropped, and no custom events are sent, so
 * no file names, file contents or tool input can reach it.
 */
function stripUrl(event: BeforeSendEvent): BeforeSendEvent {
  const url = new URL(event.url);
  return { ...event, url: `${url.origin}${url.pathname}` };
}

export function SiteAnalytics() {
  return <Analytics beforeSend={stripUrl} />;
}

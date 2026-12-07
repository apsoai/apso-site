"use client";

import { useEffect } from "react";
import { decorateAppUrl, getStoredAttribution } from "./attribution";
import { initPostHog, trackEvent } from "./posthog";

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    initPostHog();

    const handleAppLinkClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor) return;

      const originalHref = anchor.getAttribute("href");
      if (!originalHref) return;

      const attrs = getStoredAttribution();
      const decorated = decorateAppUrl(anchor.href, attrs);
      if (decorated !== anchor.href) {
        anchor.href = decorated;
      }

      if (anchor.href.startsWith("https://app.apso.cloud")) {
        trackEvent("app_cta_clicked", {
          href: anchor.href,
          label: anchor.textContent?.trim().slice(0, 80) || undefined,
          ...attrs,
        });
      }
    };

    document.addEventListener("click", handleAppLinkClick, { capture: true });
    document.addEventListener("auxclick", handleAppLinkClick, { capture: true });
    return () => {
      document.removeEventListener("click", handleAppLinkClick, { capture: true });
      document.removeEventListener("auxclick", handleAppLinkClick, { capture: true });
    };
  }, []);

  return <>{children}</>;
}

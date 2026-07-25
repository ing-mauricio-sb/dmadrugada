import Link from "next/link";
import { Logo } from "./Logo";
import { CONTAINER, CONTAINER_PAD } from "@/lib/layout";
import { SITE, IG_URL, TIKTOK_URL, FB_URL, waLink } from "@/lib/site";
import { AUTHOR, PRIVACY_PATH } from "@/lib/legal";

const SOCIALS = [
  { label: "Instagram", href: IG_URL },
  { label: "TikTok", href: TIKTOK_URL },
  { label: "Facebook", href: FB_URL },
] as const;

/**
 * Site footer.
 *
 * A Server Component with no interactivity — it costs zero JavaScript, which
 * matters on a page whose whole point is to render the menu fast.
 *
 * Night background on purpose: it is the one token the design system reserves
 * for this block (globals.css), and it draws a hard line under the catalogue so
 * the legal text never reads as another product card.
 *
 * The bottom padding clears the sticky CartBar, which is `fixed` and therefore
 * out of flow: without it the credit line sits underneath the cart pill on
 * phones. `lg` drops the allowance because CartBar is hidden there — CartPanel
 * takes over inside the grid.
 */
export function SiteFooter() {
  // Resolved when the page is rendered. The menu is statically generated, so in
  // practice this is the year of the last deploy, which is close enough for a
  // copyright line and avoids shipping a client component to read a clock.
  const year = new Date().getFullYear();

  return (
    <footer className="mt-10 border-t-4 border-blue bg-night text-paper">
      <div
        className={`${CONTAINER} ${CONTAINER_PAD} pt-8 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-10`}
      >
        <div className="flex flex-col gap-8 sm:flex-row sm:justify-between">
          <div>
            <Logo tone="paper" />
            <p className="mt-2 max-w-xs text-sm text-paper/80">
              {SITE.tagline} · Delivery nocturno en {SITE.city},{" "}
              {SITE.region}.
            </p>
            <p className="mt-1 text-sm font-bold text-paper">
              Todos los días, {SITE.hoursText}
            </p>
          </div>

          <nav aria-label="Enlaces del pie de página">
            <ul className="flex flex-col gap-1">
              <li>
                <FooterLink href={PRIVACY_PATH}>
                  Aviso de privacidad
                </FooterLink>
              </li>
              <li>
                <FooterLink href={waLink()} external>
                  Pedir por WhatsApp
                </FooterLink>
              </li>
              {SOCIALS.map((social) => (
                <li key={social.label}>
                  <FooterLink href={social.href} external>
                    {social.label}
                  </FooterLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-8 flex flex-col gap-1 border-t border-paper/20 pt-5 text-sm text-paper/80 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {SITE.name}. Todos los derechos reservados.
          </p>
          <p>
            Creado por{" "}
            <a
              href={AUTHOR.url}
              target="_blank"
              rel="noopener noreferrer"
              // `inline-block py-1` gives the credit a 27px target. As a link
              // inside a sentence it falls under WCAG 2.2's inline exception to
              // SC 2.5.8, so 24px is not required — but a bare inline link is
              // 19px, and this one is the only way to reach the author.
              className="inline-block py-1 font-bold text-paper underline decoration-amber decoration-2 underline-offset-4 hover:decoration-paper"
            >
              {AUTHOR.name}
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}

/**
 * Footer link. `min-h-11` keeps every target at the 44px floor the design
 * system sets, which a bare inline link in a tight list would miss.
 */
function FooterLink({
  href,
  external = false,
  children,
}: {
  href: string;
  external?: boolean;
  children: React.ReactNode;
}) {
  const className =
    "inline-flex min-h-11 items-center font-bold text-paper underline decoration-paper/40 underline-offset-4 hover:decoration-amber";

  if (external) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        {children}
      </a>
    );
  }

  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

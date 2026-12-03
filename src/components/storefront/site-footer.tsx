import Link from "next/link";
import { ArrowUp, Mail, Phone, MessageCircle } from "lucide-react";
import { Suspense, type SVGProps } from "react";
import { getPublicStoreWhatsAppNumber } from "@/features/content/server/homepage";
import styles from "./site-footer.module.css";

function Instagram({ size = 20, ...props }: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      {...props}
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function Facebook({ size = 20, ...props }: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M14 21v-8h2.7l.4-3H14V8c0-.9.3-1.5 1.6-1.5H17V3.8a19 19 0 0 0-2.3-.1c-2.3 0-3.8 1.4-3.8 4V10H8.3v3h2.6v8H14Z" />
    </svg>
  );
}

// Owner-requested placeholders. Replace these with the store's account URLs before release.
const socialLinks = [
  {
    label: "Instagram (placeholder account)",
    href: "https://www.instagram.com/your_store_handle/",
    Icon: Instagram,
  },
  {
    label: "Facebook (placeholder account)",
    href: "https://www.facebook.com/your_store_handle/",
    Icon: Facebook,
  },
];

async function WhatsAppContact() {
  const number = await getPublicStoreWhatsAppNumber();
  const whatsapp = number && /^[1-9]\d{7,14}$/.test(number) ? "https://wa.me/" + number : null;
  return whatsapp ? (
    <a href={whatsapp} target="_blank" rel="noopener noreferrer">
      <MessageCircle size={17} aria-hidden="true" />
      <span>Chat on WhatsApp</span>
    </a>
  ) : null;
}

export function SiteFooter() {
  return (
    <footer className={styles.footer} id="site-footer" data-home-tone="dark">
      <div className={styles.inner}>
        <div className={styles.grid}>
          <div className={styles.brandBlock}>
            <Link href="/" className={styles.brand}>
              Lacora<span>A romance in the circles</span>
            </Link>
            <p>
              Handcrafted lac bangles.
              <br />
              Colour, craft and character.
            </p>
            <nav className={styles.socials} aria-label="Social media">
              {socialLinks.map(({ label, href, Icon }) => (
                <a
                  key={label}
                  href={href}
                  aria-label={label}
                  title={label}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Icon size={20} aria-hidden="true" />
                </a>
              ))}
            </nav>
          </div>
          <nav className={styles.links} aria-label="Shop and help">
            <h2>Shop & help</h2>
            <Link href="/shop">Shop all designs</Link>
            <Link href="/collections">Collections</Link>
            <Link href="/size-guide">Size guide</Link>
          </nav>
          <div className={styles.contact} id="footer-contact">
            <h2>Contact us</h2>
            <a href="mailto:dinoshan.theiventhiran@gmail.com">
              <Mail size={17} aria-hidden="true" />
              <span>dinoshan.theiventhiran@gmail.com</span>
            </a>
            <a href="tel:+94779028812">
              <Phone size={17} aria-hidden="true" />
              <span>077 902 8812</span>
            </a>
            <Suspense fallback={null}>
              <WhatsAppContact />
            </Suspense>
          </div>
        </div>
        <div className={styles.bottom}>
          <p>© {new Date().getFullYear()} Lacora</p>
          <nav aria-label="Store policies">
            <Link href="/policies/returns">Returns</Link>
            <Link href="/policies/privacy">Privacy</Link>
            <Link href="/policies/terms">Terms</Link>
          </nav>
          <a href="#page-top" className={styles.backTop}>
            Back to top{" "}
            <span>
              <ArrowUp size={18} aria-hidden="true" />
            </span>
          </a>
        </div>
      </div>
    </footer>
  );
}

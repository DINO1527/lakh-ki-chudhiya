import Link from "next/link";
import { ArrowUpRight, ArrowUp } from "lucide-react";
import styles from "./site-footer.module.css";
export function SiteFooter() {
  return (
    <footer className={styles.footer} id="site-footer" data-home-tone="dark">
      <div className={styles.inner}>
        <div className={styles.invitation}>
          <div>
            <p className={styles.eyebrow}>THE NEXT CHAPTER IS YOURS</p>
            <h2>
              A little colour.
              <br />
              <em>A little more you.</em>
            </h2>
          </div>
          <Link
            href="/shop"
            className={styles.roundLink}
            aria-label="Explore the Lacora collection"
          >
            <ArrowUpRight size={34} strokeWidth={1} />
          </Link>
        </div>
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
          </div>
          <nav aria-label="Shop links">
            <h3>Discover</h3>
            <Link href="/shop">All designs</Link>
            <Link href="/collections">Our collections</Link>
            <Link href="/#home-catalogue">The latest edit</Link>
          </nav>
          <nav aria-label="Customer care links">
            <h3>A little guidance</h3>
            <Link href="/size-guide">Find your size</Link>
            <Link href="/account">Your account</Link>
            <Link href="/cart">Your shopping bag</Link>
          </nav>
          <nav aria-label="Story and contact links">
            <h3>Behind the circle</h3>
            <Link href="/#craftsmanship">Our craftsmanship</Link>
            <Link href="/#sculpture-chapter">The art of lac</Link>
          </nav>
          <nav aria-label="Policy links">
            <h3>Policies</h3>
            <Link href="/policies/returns">Returns & refunds</Link>
            <Link href="/policies/privacy">Privacy policy</Link>
            <Link href="/policies/terms">Terms & conditions</Link>
          </nav>
        </div>
        <div className={styles.signature} aria-hidden="true">
          LACORA<span>✳</span>
        </div>
        <div className={styles.bottom}>
          <p>© {new Date().getFullYear()} Lacora</p>
          <span>Made by hand. Made to feel like you.</span>
          <a href="#main-content" className={styles.backTop}>
            Back to top <ArrowUp size={15} />
          </a>
        </div>
      </div>
    </footer>
  );
}

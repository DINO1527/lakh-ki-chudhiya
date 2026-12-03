import stylingSubject from "../../../../public/images/home/lacora-styling-subject.webp";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Ruler, Sparkles } from "lucide-react";
import { HomeEditorialVectors } from "./home-editorial-vectors";
import styles from "./home-style-story.module.css";
export function HomeStyleStory() {
  return (
    <section
      className={styles.section}
      data-home-tone="light"
      data-nav-surface="#fcfcfd"
      data-section-chapter="06"
      aria-labelledby="style-story-title"
    >
      <HomeEditorialVectors variant="styling" className={styles.vectors} />
      <div className={styles.copy}>
        <p className={styles.eyebrow}>06 / WEAR IT YOUR WAY</p>
        <h2 id="style-story-title">
          The finishing touch.
          <br />
          <em>The feeling is yours.</em>
        </h2>
        <p className={styles.intro}>
          A quiet detail for every day. A little colour for a celebration. Find the circles that
          feel right with your style, your moment, your story.
        </p>
        <div className={styles.guidance}>
          <Link href="/size-guide">
            <Ruler size={21} strokeWidth={1.2} aria-hidden="true" />
            <div>
              <h3>Comfort comes first.</h3>
              <p>Use our measuring guide to find your size before choosing a design.</p>
            </div>
            <ArrowUpRight size={20} aria-hidden="true" />
          </Link>
          <Link href="/shop">
            <Sparkles size={21} strokeWidth={1.2} aria-hidden="true" />
            <div>
              <h3>Make the look your own.</h3>
              <p>Explore the available colours, details and sets in the collection.</p>
            </div>
            <ArrowUpRight size={20} aria-hidden="true" />
          </Link>
        </div>
        <Link className={styles.primary} href="/collections">
          Discover your next circle <ArrowUpRight size={18} aria-hidden="true" />
        </Link>
        <p className={styles.caption}>STYLING INSPIRATION / THE BURGUNDY & WHITE EDIT</p>
      </div>
      <div className={styles.art} data-editorial-art data-editorial-cutout>
        <Image
          src={stylingSubject}
          width={948}
          height={896}
          unoptimized
          sizes="(max-width:900px) 120vw, 74vw"
          alt="Styling inspiration: burgundy and white bangles worn with a burgundy embroidered outfit"
        />
      </div>
    </section>
  );
}

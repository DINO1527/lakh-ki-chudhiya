"use client";
import Link from "next/link";
import { ArrowUpRight, ArrowDown, MoveUpRight } from "lucide-react";
import { useCinematicScene } from "./cinematic-context";
import { BanglePoster } from "./bangle-poster";
import styles from "./home-hero.module.css";
type HomeHeroProps = {
  eyebrow: string;
  title: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
};
export function HomeHero({ eyebrow, title, body, ctaLabel, ctaHref }: HomeHeroProps) {
  const { ready } = useCinematicScene();
  return (
    <>
      <section
        className={styles.hero}
        data-cinematic-hero
        data-home-tone="dark"
        data-nav-surface="#500d1b"
        aria-labelledby="home-title"
      >
        <div className={styles.topline}>
          <span>{eyebrow}</span>
          <span>
            COLOUR / CRAFT / CHARACTER <MoveUpRight size={14} aria-hidden="true" />
          </span>
        </div>
        <div className={styles.copy} data-hero-copy>
          <p className={styles.kicker} data-hero-enter>
            A romance in the circles
          </p>
          <h1 id="home-title" className={styles.title}>
            {title.split(" ").map((word, index) => (
              <span className={styles.word} key={index}>
                <span data-hero-word>{word} </span>
              </span>
            ))}
          </h1>
          <p className={styles.description} data-hero-enter>
            {body}
          </p>
          <div className={styles.actions} data-hero-enter>
            <Link className={styles.primary} href={ctaHref}>
              {ctaLabel}
              <ArrowUpRight size={19} aria-hidden="true" />
            </Link>
            <Link className={styles.storyLink} href="#sculpture-chapter">
              The art of the circle <ArrowDown size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div className={styles.art} data-scene-ready={ready}>
          <BanglePoster className={styles.poster} />
        </div>
        <div className={styles.heroBottom}>
          <span className={styles.edition}>
            A STUDY IN COLOUR & FORM
            <br />
            <small>3D illustration · not an exact product preview</small>
          </span>
        </div>
      </section>
      <section
        className={styles.chapter}
        id="sculpture-chapter"
        data-cinematic-chapter
        data-home-tone="dark"
        data-nav-surface="#500d1b"
        aria-labelledby="sculpture-title"
      >
        <div className={styles.chapterBreak} data-hero-break aria-hidden="true">
          <span>THE NEXT CHAPTER</span>
          <span>01 / COLOUR IN MOTION</span>
        </div>
        <div className={styles.chapterHeading}>
          <p className={styles.kicker}>01 / THE ART OF THE CIRCLE</p>
          <h2 id="sculpture-title" data-chapter-title>
            Extraordinary.
            <br />
            <em>From every angle.</em>
          </h2>
        </div>
        <span className={styles.chapterOutline} aria-hidden="true">
          LACORA
        </span>
        {!ready && <BanglePoster className={styles.chapterPoster} />}
        <div className={styles.chapterNotes}>
          <p>
            <span>01 — COLOUR</span>Deep burgundy.
            <br />
            Luminous white.
          </p>
          <p>
            <span>02 — FORM</span>Five circles.
            <br />
            Endless expression.
          </p>
        </div>
        <Link href="#home-catalogue" className={styles.chapterLink}>
          Find your colour <ArrowDown size={17} aria-hidden="true" />
        </Link>
      </section>
    </>
  );
}

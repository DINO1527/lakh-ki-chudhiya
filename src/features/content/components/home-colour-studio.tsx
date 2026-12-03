import bangleRear from "../../../../public/images/home/lacora-bangle-rear.webp";
import bangleFront from "../../../../public/images/home/lacora-bangle-front.webp";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { HomeEditorialVectors } from "./home-editorial-vectors";
import styles from "./home-colour-studio.module.css";
export function HomeColourStudio() {
  return (
    <section
      className={styles.section}
      data-home-tone="light"
      data-nav-surface="#f7f1f3"
      data-section-chapter="04"
      aria-labelledby="colour-studio-title"
    >
      <HomeEditorialVectors variant="bangles" className={styles.vectors} />
      <div className={styles.copy}>
        <p className={styles.eyebrow}>04 / THE COLOUR STUDIO</p>
        <h2 id="colour-studio-title">
          A circle of colour.
          <br />
          <em>A world of possibility.</em>
        </h2>
        <p className={styles.intro}>
          Deep burgundy. Luminous white. Wear a single shade, or bring them together in a
          combination that feels entirely your own.
        </p>
        <Link className={styles.primary} href="/collections">
          Find your colour <ArrowUpRight size={18} aria-hidden="true" />
        </Link>
        <div className={styles.details}>
          <div>
            <h3>One shade, beautifully simple.</h3>
            <p>
              Let your favourite colour lead. Explore the collections to find your starting point.
            </p>
          </div>
          <div>
            <h3>More circles. More character.</h3>
            <p>Mix colour and detail. Check each design for the set and sizes available.</p>
          </div>
        </div>
        <Link className={styles.secondary} href="/shop">
          Explore the designs <ArrowUpRight size={18} aria-hidden="true" />
        </Link>
      </div>
      <div className={styles.art} data-editorial-art data-editorial-cutout>
        <Image
          className={styles.rear}
          src={bangleRear}
          width={560}
          height={552}
          unoptimized
          sizes="(max-width:900px) 48vw, 24vw"
          alt=""
        />
        <Image
          className={styles.front}
          src={bangleFront}
          width={680}
          height={660}
          unoptimized
          sizes="(max-width:900px) 68vw, 32vw"
          alt="Styling illustration of burgundy and white bangles"
        />
      </div>
      <p className={styles.caption}>BURGUNDY / WHITE / YOUR EXPRESSION</p>
    </section>
  );
}

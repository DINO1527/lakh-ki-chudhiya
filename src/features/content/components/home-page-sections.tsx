import workshop from "../../../../public/images/home/handcrafted-lac-bangle-workshop.webp";
import workshopMobile from "../../../../public/images/home/handcrafted-lac-bangle-workshop-mobile.webp";
import craftDetail from "../../../../public/images/home/lacora-craft-detail.webp";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ProductGrid } from "@/features/products/components/product-card";
import type { PublicProduct, PublicHomeCatalogue } from "@/features/products/domain/catalogue";
import type { PublicQueryResult } from "@/features/products/server/public-catalogue";
import { CatalogueNotice } from "@/features/products/components/catalogue-notice";
import { ScrollReveal } from "@/components/shared/scroll-reveal";
import { HomeRail } from "./home-rail";
import { HomeOffers } from "./home-offers";
import { HomeColourStudio } from "./home-colour-studio";
import { HomeStyleStory } from "./home-style-story";
import styles from "./home-page-sections.module.css";

export function HomePageSections({
  catalogueResult,
  arrivals,
}: {
  arrivals: PublicQueryResult<readonly PublicProduct[]>;
  catalogueResult: PublicQueryResult<PublicHomeCatalogue>;
}) {
  const catalogue = catalogueResult.status === "ready" ? catalogueResult.data : null;
  return (
    <>
      <section
        className={styles.collections}
        data-home-tone="light"
        id="home-catalogue"
        data-section-chapter="01"
        aria-labelledby="collections-title"
      >
        <div className={styles.sectionHeading}>
          <ScrollReveal>
            <p className={styles.eyebrow}>01 / FIND YOUR COLOUR</p>
            <h2 id="collections-title">Our collections.</h2>
            <p className={styles.intro}>A world of colour, a style of your own.</p>
          </ScrollReveal>
          <Link className={styles.textLink} href="/collections">
            All collections <ArrowUpRight aria-hidden="true" size={18} />
          </Link>
        </div>
        {catalogueResult.status !== "ready" ? (
          <CatalogueNotice state={catalogueResult.status} />
        ) : catalogue?.collections.length ? (
          <HomeRail label="collections">
            {catalogue.collections.map((collection, index) => (
              <ScrollReveal delayMs={Math.min(index, 3) * 70} key={collection.id}>
                <Link
                  className={styles.collectionCard}
                  data-cinematic-card
                  href={`/collections/${encodeURIComponent(collection.slug)}`}
                >
                  <div className={styles.collectionImage}>
                    {collection.images[0] ? (
                      <Image
                        src={collection.images[0].url}
                        alt={collection.images[0].altText}
                        fill
                        unoptimized
                        sizes="(max-width: 600px) 85vw, 33vw"
                      />
                    ) : (
                      <span className={styles.monogram} aria-hidden="true">
                        L
                      </span>
                    )}
                  </div>
                  <h3>
                    {collection.name}
                    <ArrowUpRight aria-hidden="true" size={20} />
                  </h3>
                </Link>
              </ScrollReveal>
            ))}
          </HomeRail>
        ) : (
          <p className={styles.empty}>
            New collections will appear here when published.{" "}
            <Link href="/shop">
              Explore the shop <ArrowUpRight size={16} />
            </Link>
          </p>
        )}
      </section>
      <section
        className={styles.arrivals}
        data-home-tone="light"
        data-section-chapter="02"
        aria-labelledby="arrivals-title"
      >
        <div className={styles.sectionHeading}>
          <ScrollReveal>
            <p className={styles.eyebrow}>02 / THE LATEST EDIT</p>
            <h2 id="arrivals-title">Latest arrivals.</h2>
            <p className={styles.intro}>Discover the newest additions to the collection.</p>
          </ScrollReveal>
          <Link className={styles.textLink} href="/shop">
            Explore the shop <ArrowUpRight aria-hidden="true" size={18} />
          </Link>
        </div>
        {arrivals.status !== "ready" ? (
          <CatalogueNotice state={arrivals.status} />
        ) : arrivals.data.length ? (
          <ScrollReveal>
            <ProductGrid products={arrivals.data} ariaLabel="Latest arrivals" />
          </ScrollReveal>
        ) : (
          <p className={styles.empty}>New designs will appear here when published.</p>
        )}
      </section>
      <section
        className={styles.story}
        data-home-tone="dark"
        id="craftsmanship"
        data-section-chapter="03"
        aria-labelledby="craftsmanship-title"
      >
        <ScrollReveal className={styles.storyImages}>
          <div className={styles.storyLarge} data-cinematic-image>
            <picture>
              <source media="(max-width: 768px)" srcSet={workshopMobile.src} />
              <Image
                src={workshop}
                alt="Lac bangles being shaped by hand at a workshop bench"
                fill
                unoptimized
                sizes="(max-width: 768px) 90vw, 50vw"
              />
            </picture>
          </div>
          <div className={styles.storyDetail}>
            <Image
              src={craftDetail}
              alt="Hands finishing the surface of a patterned lac bangle"
              fill
              unoptimized
              sizes="35vw"
            />
          </div>
        </ScrollReveal>
        <ScrollReveal className={styles.storyCopy}>
          <p className={styles.eyebrow}>03 / THE ART OF LAC</p>
          <h2 id="craftsmanship-title">
            Made with
            <br />
            <em>intention.</em>
          </h2>
          <p>
            From shaping coloured lac to finishing intricate details, discover the artistry behind
            traditional lac bangles. A celebration of colour, texture and the beauty in small
            things.
          </p>
          <Link href="/shop">
            Find your own story <ArrowUpRight size={19} />
          </Link>
        </ScrollReveal>
      </section>
      <HomeColourStudio />
      {catalogue && <HomeOffers offers={catalogue.offers} />}
      <HomeStyleStory />
    </>
  );
}

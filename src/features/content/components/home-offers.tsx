import Image from "next/image";
import Link from "next/link";
import { HomeOfferCarousel } from "./home-offer-carousel";
import { describeOfferTerms, type PublicStorefrontOffer } from "../../products/domain/catalogue";
import styles from "./home-offers.module.css";
export function HomeOffers({ offers }: { offers: readonly PublicStorefrontOffer[] }) {
  if (!offers.length) return null;
  const cards = offers.map((offer) => (
    <figure className={styles.slide} key={offer.id}>
      <Link
        className={styles.card}
        aria-label={offer.name}
        href={
          offer.targetType === "product"
            ? "/products/" + encodeURIComponent(offer.targetSlug)
            : "/shop?collection=" + encodeURIComponent(offer.targetSlug)
        }
      >
        <Image
          fill
          unoptimized
          sizes="(max-width: 900px) 90vw, 80vw"
          src={offer.bannerImage?.url ?? "/brand/lacora-home-burgundy-story.webp"}
          alt={offer.bannerImage?.altText ?? offer.name}
        />
      </Link>
      <figcaption className={styles.caption}>
        <span>{describeOfferTerms(offer)}</span>
        {offer.endsAt && (
          <span>
            {"Until " +
              new Intl.DateTimeFormat("en-LK", {
                dateStyle: "medium",
                timeZone: "Asia/Colombo",
              }).format(new Date(offer.endsAt))}
          </span>
        )}
      </figcaption>
    </figure>
  ));
  return (
    <section
      className={styles.offers}
      data-home-tone="dark"
      data-nav-surface="#500d1b"
      aria-labelledby="offers-title"
      data-section-chapter="05"
    >
      <div className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>05 / THE OFFER EDIT</p>
          <h2 id="offers-title">
            More to
            <br />
            <em>fall for.</em>
          </h2>
        </div>
        <p>
          A little extra on selected designs.
          <br />
          Find an offer that feels like you.
        </p>
      </div>
      <HomeOfferCarousel>{cards}</HomeOfferCarousel>
    </section>
  );
}

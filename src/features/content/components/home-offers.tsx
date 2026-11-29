import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Tag } from "lucide-react";
import { HomeRail } from "./home-rail";
import { describeOfferTerms, type PublicStorefrontOffer } from "../../products/domain/catalogue";
import { getHomeOfferLayout } from "../domain/home-offer-layout";
import styles from "./home-offers.module.css";
export function HomeOffers({ offers }: { offers: readonly PublicStorefrontOffer[] }) {
  if (!offers.length) return null;
  const layout = getHomeOfferLayout(offers.length);
  const cards = offers.map((offer) => (
    <Link
      className={styles.card}
      data-cinematic-card
      key={offer.id}
      href={
        offer.targetType === "product"
          ? "/products/" + encodeURIComponent(offer.targetSlug)
          : "/shop?collection=" + encodeURIComponent(offer.targetSlug)
      }
    >
      <Image
        fill
        unoptimized
        sizes={layout === "single" ? "90vw" : "(max-width:900px) 90vw, 44vw"}
        src={offer.bannerImage?.url ?? "/brand/lacora-home-burgundy-story.webp"}
        alt={offer.bannerImage?.altText ?? ""}
      />
      <span className={styles.tag}>
        <Tag size={12} aria-hidden="true" /> {offer.discountBasisPoints / 100}% OFF
      </span>
      <div className={styles.content}>
        <p className={styles.label}>THE OFFER EDIT</p>
        <h3>{offer.name}</h3>
        <p className={styles.terms}>{describeOfferTerms(offer)}</p>
        <div className={styles.footer}>
          <span>
            {offer.endsAt
              ? "Until " +
                new Intl.DateTimeFormat("en-LK", {
                  dateStyle: "medium",
                  timeZone: "Asia/Colombo",
                }).format(new Date(offer.endsAt))
              : "Explore the details"}
          </span>
          <span className={styles.arrow}>
            <ArrowUpRight size={20} aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  ));
  return (
    <section
      className={styles.offers}
      data-home-tone="light"
      aria-labelledby="offers-title"
      data-section-chapter="03"
    >
      <div className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>03 / THE OFFER EDIT</p>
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
      {layout === "rail" ? (
        <HomeRail label="offers">{cards}</HomeRail>
      ) : (
        <div className={styles.grid} data-offer-layout={layout}>
          {cards}
        </div>
      )}
    </section>
  );
}

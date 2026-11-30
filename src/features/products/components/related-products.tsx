import Link from "next/link";
import type { PublicProduct } from "../domain/catalogue";
import { getRelatedPublicProducts } from "../server/public-catalogue";
import { ProductGrid } from "./product-card";
import styles from "./shop-experience.module.css";

export async function RelatedProducts({ product }: { product: PublicProduct }) {
  const related = await getRelatedPublicProducts(product);
  if (related.length === 0) return null;
  return (
    <section aria-labelledby="related-designs" className={styles.related}>
      <header>
        <div>
          <p className="eyebrow">Keep exploring</p>
          <h2 id="related-designs">You may also love</h2>
        </div>
        <Link href="/shop">View all designs →</Link>
      </header>
      <ProductGrid ariaLabel="Suggested designs" products={related} />
    </section>
  );
}

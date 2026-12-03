import styles from "../loading.module.css";
export default function Loading() {
  return (
    <main id="main-content" className={styles.loading} aria-busy="true">
      <div className={styles.top}>
        <span>LACORA</span>
        <span>COLOUR / CRAFT / CHARACTER</span>
      </div>
      <div role="status" className={styles.center}>
        <span className={styles.wordmark}>Lacora</span>
        <p>A romance in the circles</p>
        <div className={styles.dots} aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <span className={styles.label}>Preparing your experience</span>
      </div>
      <div className={styles.base} aria-hidden="true" />
    </main>
  );
}

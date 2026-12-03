import Image from "next/image";

/** Official Google sign-in mark; keep its colours and proportions unchanged. */
export function GoogleMark() {
  return (
    <Image alt="" aria-hidden="true" height={20} width={20} src="/brand/google-g.png" unoptimized />
  );
}

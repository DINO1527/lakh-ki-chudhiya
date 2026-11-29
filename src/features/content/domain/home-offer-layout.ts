export function getHomeOfferLayout(count: number): "single" | "pair" | "rail" {
  return count <= 1 ? "single" : count === 2 ? "pair" : "rail";
}

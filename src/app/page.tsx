import { getRestaurants } from "@/lib/data";
import LandingShowcase from "@/components/LandingShowcase";

export default async function Home() {
  const restaurants = await getRestaurants();
  const demo = restaurants[0];
  return <LandingShowcase demoSlug={demo?.slug} />;
}

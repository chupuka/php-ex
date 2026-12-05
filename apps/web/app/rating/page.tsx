import { NxRating } from "@/components/nx/nx-rating";
import "../styles/app-learn-rating.css";

/** Период читается на клиенте из URL — страница остаётся статической. */
export default function RatingPage() {
  return <NxRating />;
}

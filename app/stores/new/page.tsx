import { parseCoordinates } from "@/lib/coordinates";
import { todayInKyiv } from "@/lib/schedule/today";
import { emptyFormState } from "../_components/form-state";
import StoreForm from "../_components/StoreForm";

export const dynamic = "force-dynamic";

/** ?at=lat,lng comes from a place held on the stores map. */
export default async function NewStorePage({ searchParams }: { searchParams: Promise<{ at?: string | string[] }> }) {
  const { at } = await searchParams;
  const point = typeof at === "string" ? parseCoordinates(at) : null;
  const placed = typeof at === "string" && point !== null && point !== "invalid";
  return (
    <StoreForm
      title="Новий магазин"
      back={placed ? "/?view=map" : "/stores"}
      today={todayInKyiv(new Date())}
      initial={placed ? { ...emptyFormState(), coordinates: at } : undefined}
    />
  );
}

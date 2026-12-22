import { todayInKyiv } from "@/lib/schedule/today";
import StoreForm from "../_components/StoreForm";

export const dynamic = "force-dynamic";

export default function NewStorePage() {
  return <StoreForm title="Новий магазин" back="/stores" today={todayInKyiv(new Date())} />;
}

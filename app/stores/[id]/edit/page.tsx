import { notFound } from "next/navigation";
import { currentUserId } from "@/lib/db/auth";
import { getStore } from "@/lib/db/stores";
import { todayInKyiv } from "@/lib/schedule/today";
import { isUuid } from "@/lib/uuid";
import { formStateFromStore } from "../../_components/form-state";
import StoreForm from "../../_components/StoreForm";

export const dynamic = "force-dynamic";

export default async function EditStorePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [store, userId] = await Promise.all([getStore(id), currentUserId()]);
  if (!store) notFound();

  return (
    <StoreForm
      title="Редагувати магазин"
      back={`/stores/${store.id}`}
      today={todayInKyiv(new Date())}
      initial={formStateFromStore(store)}
      canDelete={userId !== null && userId === store.createdBy}
    />
  );
}

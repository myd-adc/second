"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import Icon from "@/app/_components/Icon";

const FIELDS = ["Назва", "Адреса", "Коли завіз", "Години роботи"];

/** The form's frame, at once after the tap; the fields need fresh data, or an old copy could overwrite a friend's edit. */
export default function EditStoreLoading() {
  const { id } = useParams<{ id: string }>();
  return (
    <main className="form-page" aria-busy="true">
      <div className="form-map" />
      <div className="panel form">
        <header className="form-head">
          <Link href={`/stores/${id}`} className="icon-btn" aria-label="Назад">
            <Icon name="back" />
          </Link>
          <h1>Редагувати магазин</h1>
        </header>
        <div className="form-body">
          {FIELDS.map((name) => (
            <div key={name}>
              <span className="label">{name}</span>
              <span className="placeholder" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

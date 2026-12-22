import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page narrow">
      <h1>Сторінку не знайдено</h1>
      <p className="lead">Можливо, магазин видалили або посилання неповне.</p>
      <div className="btn-row">
        <Link href="/" className="btn btn-solid">
          До завозів
        </Link>
      </div>
    </main>
  );
}

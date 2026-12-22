"use client";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="page narrow">
      <h1>Не вдалося завантажити</h1>
      <p className="lead">Перевір з’єднання і спробуй ще раз.</p>
      <div className="btn-row">
        <button type="button" className="btn btn-solid" onClick={reset}>
          Спробувати ще раз
        </button>
      </div>
      {error.digest && <p className="fine">Код помилки: {error.digest}</p>}
    </main>
  );
}

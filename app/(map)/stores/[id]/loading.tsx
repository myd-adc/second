const BLOCKS = ["Наступні завози", "Журнал", "Години роботи"];

export default function StoreLoading() {
  return (
    <div className="store-loading" aria-busy="true">
      {BLOCKS.map((title) => (
        <section key={title} className="block">
          <h2>{title}</h2>
          <span className="placeholder" />
        </section>
      ))}
    </div>
  );
}

import { trustText, type Trust } from "@/lib/schedule/trust";

export default function TrustLine({ trust }: { trust: Trust }) {
  return (
    <span className="trust">
      {trust.kind === "score" && (
        <span className="pips" aria-hidden="true">
          {Array.from({ length: trust.checked }, (_, i) => (
            <i key={i} className={i < trust.matched ? "on" : undefined} />
          ))}
        </span>
      )}
      {trustText(trust)}
    </span>
  );
}

"use client";

import { useId, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "@/app/_components/Icon";
import { DESKTOP, useMedia } from "@/app/_components/useMedia";
import { formatCoordinates, parseCoordinates } from "@/lib/coordinates";
import { splitLabel, type GeocodeResult } from "@/lib/geocode";
import { searchAddressAction } from "../geocode-action";
import PickerMap from "./PickerMap";

type Props = {
  address: string;
  onAddress: (address: string) => void;
  /** Raw "lat, lng" text kept in the form state (empty = no place). */
  coordinates: string;
  onCoordinates: (coordinates: string) => void;
  /** Where the map goes on a wide screen: behind the form panel. */
  slot: HTMLElement | null;
};

type Search =
  | { phase: "idle" }
  | { phase: "loading" }
  | { phase: "found"; results: GeocodeResult[] }
  | { phase: "error"; message: string };

const round = (n: number) => Math.round(n * 1e6) / 1e6;

export default function LocationPicker({ address, onAddress, coordinates, onCoordinates, slot }: Props) {
  const uid = useId();
  const desktop = useMedia(DESKTOP);
  const [search, setSearch] = useState<Search>({ phase: "idle" });
  const [undo, setUndo] = useState<string | null>(null);
  // the address the pin was last checked against
  const [checkedAddress, setCheckedAddress] = useState(address.trim());
  const parsed = parseCoordinates(coordinates);
  const point = parsed !== null && parsed !== "invalid" ? parsed : null;
  const stale = point !== null && address.trim() !== checkedAddress;

  function place(next: string, previous: string | null) {
    onCoordinates(next);
    setUndo(previous);
    setCheckedAddress(address.trim());
  }

  async function find() {
    if (search.phase === "loading") return;
    setSearch({ phase: "loading" });
    try {
      const res = await searchAddressAction(address);
      setSearch(res.ok ? { phase: "found", results: res.results } : { phase: "error", message: res.error });
    } catch {
      setSearch({ phase: "error", message: "Не вдалося знайти адресу. Спробуй ще раз." });
    }
  }

  const map = desktop !== null && (
    <PickerMap
      lat={point?.lat ?? null}
      lng={point?.lng ?? null}
      wide={desktop}
      onPlace={(lat, lng) => place(formatCoordinates(round(lat), round(lng)), null)}
      onDrag={(lat, lng) => place(formatCoordinates(round(lat), round(lng)), coordinates)}
    />
  );

  return (
    <>
      <div className="field">
        <label htmlFor={`${uid}-address`}>Адреса</label>
        <div className="input-row">
          <input
            id={`${uid}-address`}
            type="text"
            enterKeyHint="search"
            maxLength={300}
            value={address}
            onChange={(e) => onAddress(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              e.preventDefault(); // Enter looks the address up instead of saving the store
              void find();
            }}
          />
          <button type="button" className="btn" onClick={find} disabled={search.phase === "loading"} aria-busy={search.phase === "loading"}>
            {search.phase === "loading" ? "Шукаємо…" : "Знайти"}
          </button>
        </div>
        <div role="status">
          {search.phase === "error" && <p className="error-text">{search.message}</p>}
          {search.phase === "found" && search.results.length === 0 && (
            <p className="hint">Нічого не знайдено. Уточни місто, вулицю й номер або постав мітку на карті.</p>
          )}
        </div>
        {search.phase === "found" && search.results.length > 0 && (
          <ul className="geo-results">
            {search.results.map((r) => {
              const { title, place: where } = splitLabel(r.label);
              const value = formatCoordinates(r.lat, r.lng);
              return (
                <li key={r.label + value}>
                  <button type="button" aria-pressed={coordinates === value} onClick={() => place(value, null)}>
                    <span>
                      {title}
                      <small>{where}</small>
                    </span>
                    {coordinates === value && <Icon name="check" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="field">
        {desktop ? slot && createPortal(map, slot) : <div className="picker-slot">{map}</div>}
        {stale && (
          <p className="notice-line" role="status">
            <span className="with-icon">
              <Icon name="alert" size={18} /> Адресу змінено, перевір мітку
            </span>
            <button type="button" className="text-btn" onClick={() => setCheckedAddress(address.trim())}>
              Мітка правильна
            </button>
          </p>
        )}
        <p className="hint" role="status">
          {point ? "Перетягни мітку, якщо місце неточне" : "Знайди адресу або постав мітку на карті"}
        </p>
        <div className="link-row">
          {undo !== null && (
            <button
              type="button"
              className="text-btn"
              onClick={() => {
                onCoordinates(undo);
                setUndo(null);
              }}
            >
              Повернути
            </button>
          )}
          {point && (
            <button type="button" className="text-btn" onClick={() => place("", coordinates)}>
              Прибрати мітку
            </button>
          )}
        </div>
        <details className="more">
          <summary>
            Ввести координати <Icon name="chevron" size={18} />
          </summary>
          <label htmlFor={`${uid}-coords`}>Широта, довгота</label>
          <input
            id={`${uid}-coords`}
            type="text"
            autoComplete="off"
            placeholder="50.4501, 30.5234"
            value={coordinates}
            onChange={(e) => onCoordinates(e.target.value)}
          />
          {parsed === "invalid" && <p className="error-text">Потрібні два числа через кому: 50.4501, 30.5234</p>}
        </details>
      </div>
    </>
  );
}

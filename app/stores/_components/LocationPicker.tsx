"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useGeo } from "@/app/_components/GeoProvider";
import Icon from "@/app/_components/Icon";
import { DESKTOP, useMedia } from "@/app/_components/useMedia";
import { formatCoordinates, parseCoordinates, roundCoordinate } from "@/lib/coordinates";
import { splitLabel, type GeocodeResult } from "@/lib/geocode";
import { addressAtAction, searchAddressAction } from "../geocode-action";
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

export default function LocationPicker({ address, onAddress, coordinates, onCoordinates, slot }: Props) {
  const uid = useId();
  const desktop = useMedia(DESKTOP);
  const [search, setSearch] = useState<Search>({ phase: "idle" });
  const { position, request } = useGeo();
  const [here, setHere] = useState<"idle" | "loading" | "denied">("idle");
  const [undo, setUndo] = useState<string | null>(null);
  // the address the pin was last checked against
  const [checkedAddress, setCheckedAddress] = useState(address.trim());
  const parsed = parseCoordinates(coordinates);
  const point = parsed !== null && parsed !== "invalid" ? parsed : null;
  const [naming, setNaming] = useState<"idle" | "loading" | "failed">("idle");
  const typed = useRef(address);
  const filled = useRef<string | null>(null); // the address the pin gave, free to be replaced by the next one
  const asked = useRef(0);
  useEffect(() => {
    typed.current = address;
  }, [address]);
  const stale = point !== null && address.trim() !== checkedAddress;

  function placeHere() {
    setHere("loading");
    request((at) => {
      setHere(at ? "idle" : "denied");
      if (at) placeAt(at.lat, at.lng);
    }, true);
  }

  function placeAt(lat: number, lng: number) {
    place(formatCoordinates(roundCoordinate(lat), roundCoordinate(lng)), coordinates || null);
  }

  function place(next: string, previous: string | null) {
    onCoordinates(next);
    setUndo(previous);
    setCheckedAddress(address.trim());
    void nameThePlace(next);
  }

  /** Fills the address from the pin, unless a person has written one. */
  async function nameThePlace(at: string) {
    const free = () => typed.current.trim() === "" || typed.current === filled.current;
    const turn = ++asked.current;
    setNaming("idle");
    if (!free()) return;
    const p = parseCoordinates(at);
    if (p === "invalid") return;
    let found: string | null = "";
    if (p) {
      setNaming("loading");
      found = await addressAtAction(p.lat, p.lng).catch(() => null);
      if (turn !== asked.current) return; // the pin has moved on
      setNaming(found === null ? "failed" : "idle");
      if (!free()) return;
    }
    filled.current = found ?? "";
    onAddress(filled.current);
    setCheckedAddress(filled.current);
  }

  // a form opened from a place held on the stores map has its pin already
  useEffect(() => {
    if (coordinates !== "" && address === "") void nameThePlace(coordinates);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      me={position}
      onPlace={placeAt}
    />
  );

  return (
    <>
      <div className="field">
        <h2>Де магазин</h2>
        <p className="hint" role="status">
          {point
            ? "Не там? Натисни в іншому місці або перетягни мітку."
            : `Натисни на карту там, де магазин.${desktop ? "" : " Рухай її двома пальцями."}`}
        </p>
        <button type="button" className="btn" onClick={placeHere} disabled={here === "loading"} aria-busy={here === "loading"}>
          <Icon name="locate" size={18} /> {here === "loading" ? "Шукаємо тебе…" : "Я зараз тут"}
        </button>
        {here === "denied" && (
          <p className="error-text" role="alert">
            Не вдалося дізнатись, де ти. Дозволь геолокацію для цього сайту або постав мітку на карті.
          </p>
        )}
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
        <div className="link-row">
          {undo !== null && (
            <button
              type="button"
              className="text-btn"
              onClick={() => {
                place(undo, null);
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

      <div className="field">
        <label htmlFor={`${uid}-address`}>Адреса, необов’язково</label>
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
          {naming === "loading" && <p className="hint">Дізнаємось адресу за міткою…</p>}
          {naming === "failed" && <p className="hint">Адресу за міткою не знайшли. Впиши її або лиши порожньою.</p>}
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
    </>
  );
}

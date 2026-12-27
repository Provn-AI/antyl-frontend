"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown, X, Search, MapPin, Plus, Check } from "lucide-react";
import { CITIES, normalizeCity } from "@/lib/cities";

interface CitySelectProps {
  mode: "single" | "multi";
  value: string | string[];
  onChange: (value: string | string[]) => void;
  placeholder?: string;
  disabled?: boolean;
}

// Looks for the picker. It matches the Antyl UI kit form fields (52px tall,
// white, thin grey border, dark focus ring). Colours and font come from the
// kit, with fallbacks.
const CITY_SELECT_CSS = `
  .cs, .cs * { font-family: var(--font, 'Bricolage Grotesque', system-ui, -apple-system, sans-serif); box-sizing: border-box; }
  .cs { position: relative; width: 100%; }

  .cs-field { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; min-height: 52px; padding: 8px 14px 8px 16px; border: 0; border-radius: 16px;
    background: #fff; box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF); color: var(--ink, #1A1A1A); font-family: inherit; font-size: 16px; font-weight: 600; text-align: left;
    cursor: pointer; transition: box-shadow .2s, background .2s; }
  .cs-field:hover { box-shadow: inset 0 0 0 1.5px var(--gray3, #B0A89E); }
  .cs-field:focus-visible, .cs-field.is-open { outline: none; box-shadow: inset 0 0 0 2px var(--ink, #1A1A1A), 0 0 0 4px rgba(26,26,26,.07); }
  .cs-field:disabled { background: var(--gray1, #F8F5F0); box-shadow: inset 0 0 0 1.5px var(--gray2, #E8E4DF); color: var(--gray3, #B0A89E); cursor: not-allowed; }
  .cs-vals { display: flex; flex: 1; flex-wrap: wrap; align-items: center; gap: 6px; min-width: 0; }
  .cs-ph, .cs-one { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .cs-ph { color: var(--gray4, #6B6560); opacity: .75; font-weight: 400; }
  .cs-one span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cs-pin { width: 17px; height: 17px; flex: none; color: var(--coral, #FF6B4D); }
  .cs-ph .cs-pin { color: var(--gray3, #B0A89E); }
  .cs-field:disabled .cs-pin { color: var(--gray3, #B0A89E); }
  .cs-chip { display: inline-flex; align-items: center; gap: 4px; min-height: 30px; padding: 0 6px 0 11px; border-radius: 99px; background: var(--ink, #1A1A1A); color: #fff;
    font-size: 14px; font-weight: 600; animation: csChip .3s cubic-bezier(.34, 1.56, .64, 1); }
  .cs-field:disabled .cs-chip { background: var(--gray2, #E8E4DF); color: var(--gray4, #6B6560); }
  .cs-chip-x { width: 20px; height: 20px; padding: 3px; flex: none; border-radius: 50%; cursor: pointer; transition: background .2s; }
  .cs-chip-x:hover { background: rgba(255,255,255,.22); }
  .cs-chev { width: 18px; height: 18px; flex: none; color: var(--gray4, #6B6560); transition: transform .25s cubic-bezier(.22, 1, .36, 1); }
  .cs-field.is-open .cs-chev { transform: rotate(180deg); }

  /* Dropdown */
  .cs-pop { position: absolute; z-index: 20; left: 0; right: 0; top: 100%; margin-top: 8px; overflow: hidden; border-radius: 20px; background: #fff;
    box-shadow: 0 0 0 1px rgba(17,17,26,.05), 0 2px 6px rgba(17,17,26,.08), 0 28px 56px -22px rgba(17,17,26,.38); transform-origin: top center; animation: csDrop .22s cubic-bezier(.22, 1, .36, 1); }
  .cs-search-wrap { padding: 8px; box-shadow: inset 0 -1px 0 var(--gray1, #F1ECE6); }
  .cs-search { display: flex; align-items: center; gap: 9px; height: 44px; padding: 0 14px; border-radius: 14px; background: var(--gray1, #F8F5F0); transition: box-shadow .2s, background .2s; }
  .cs-search:focus-within { background: #fff; box-shadow: inset 0 0 0 2px var(--ink, #1A1A1A); }
  .cs-search svg { width: 16px; height: 16px; flex: none; color: var(--gray4, #6B6560); }
  .cs-search input { width: 100%; min-width: 0; border: 0; outline: none; background: transparent; color: var(--ink, #1A1A1A); font-family: inherit; font-size: 16px; font-weight: 500; }
  .cs-search input::placeholder { color: var(--gray4, #6B6560); opacity: .7; }
  .cs-list { max-height: 248px; overflow-y: auto; overscroll-behavior: contain; padding: 6px; }
  .cs-opt { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; min-height: 44px; padding: 0 12px; border: 0; border-radius: 12px; background: none;
    color: var(--ink, #1A1A1A); font-family: inherit; font-size: 15.5px; font-weight: 500; text-align: left; cursor: pointer; transition: background .15s; }
  .cs-opt:hover { background: var(--gray1, #F8F5F0); }
  .cs-opt.on { background: var(--gray1, #F8F5F0); font-weight: 700; }
  .cs-tick { display: grid; place-items: center; width: 22px; height: 22px; flex: none; border-radius: 50%; background: var(--ink, #1A1A1A); color: #fff; animation: csChip .3s cubic-bezier(.34, 1.56, .64, 1); }
  .cs-tick svg { width: 13px; height: 13px; }
  .cs-add { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 48px; margin-top: 4px; padding: 0 12px; border: 0; border-radius: 12px; background: #FFF8ED;
    box-shadow: inset 0 0 0 1px #F7E6DA; color: var(--gray4, #6B6560); font-family: inherit; font-size: 15px; text-align: left; cursor: pointer; transition: background .15s; }
  .cs-add:hover { background: #FFF1E3; }
  .cs-add-ico { display: grid; place-items: center; width: 26px; height: 26px; flex: none; border-radius: 50%; background: var(--coral, #FF6B4D); color: #fff; }
  .cs-add-ico svg { width: 15px; height: 15px; }
  .cs-add-t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cs-add-t b { color: var(--ink, #1A1A1A); font-weight: 700; }
  .cs-note { padding: 22px 16px; font-size: 14.5px; line-height: 1.5; text-align: center; color: var(--gray4, #6B6560); }

  @keyframes csDrop { from { opacity: 0; transform: translateY(-6px) scale(.98); } }
  @keyframes csChip { from { opacity: 0; transform: scale(.6); } }
  @media (prefers-reduced-motion: reduce) { .cs, .cs * { animation: none !important; } }
`;

const MAX_CITY_LENGTH = 50;
const CITY_PATTERN = /^[A-Za-z][A-Za-z .'-]*$/;

export default function CitySelect({
  mode,
  value,
  onChange,
  placeholder = "Select city",
  disabled = false,
}: CitySelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const selectedValues =
    mode === "multi" ? (value as string[]) : value ? [value as string] : [];

  const filtered = CITIES.filter((c) =>
    c.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  // Custom city option: shown when the typed text is a plausible city name
  // that is not already in the list and not already selected.
  const typed = query.trim().replace(/\s+/g, " ");
  const customCandidate =
    typed && typed.length <= MAX_CITY_LENGTH && CITY_PATTERN.test(typed)
      ? normalizeCity(typed)
      : "";
  const isKnownCity = CITIES.some(
    (c) => c.value.toLowerCase() === customCandidate.toLowerCase()
  );
  const isAlreadySelected = selectedValues.some(
    (v) => v.toLowerCase() === customCandidate.toLowerCase()
  );
  const showCustomOption = !!customCandidate && !isKnownCity && !isAlreadySelected;

  const typedIsInvalid =
    typed.length > 0 &&
    (typed.length > MAX_CITY_LENGTH || !CITY_PATTERN.test(typed));

  function handleSelect(cityValue: string) {
    if (mode === "single") {
      onChange(cityValue);
      setOpen(false);
      setQuery("");
    } else {
      const current = value as string[];
      if (current.includes(cityValue)) {
        onChange(current.filter((v) => v !== cityValue));
      } else {
        onChange([...current, cityValue]);
      }
    }
  }

  function handleAddCustom() {
    if (!customCandidate) return;
    if (mode === "single") {
      onChange(customCandidate);
      setOpen(false);
    } else {
      const current = value as string[];
      if (!current.some((v) => v.toLowerCase() === customCandidate.toLowerCase())) {
        onChange([...current, customCandidate]);
      }
    }
    setQuery("");
  }

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setOpen(false);
      setQuery("");
      return;
    }
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (!typed) return;

    const exact = CITIES.find(
      (c) => c.value.toLowerCase() === typed.toLowerCase()
    );
    if (exact) {
      handleSelect(exact.value);
      if (mode === "multi") setQuery("");
    } else if (filtered.length > 0) {
      handleSelect(filtered[0].value);
    } else if (showCustomOption) {
      handleAddCustom();
    }
  }

  function removeChip(cityValue: string) {
    const current = value as string[];
    onChange(current.filter((v) => v !== cityValue));
  }

  return (
    <div className="cs" ref={ref}>
      <style>{CITY_SELECT_CSS}</style>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open && !disabled}
        className={`cs-field${open && !disabled ? " is-open" : ""}`}
      >
        <span className="cs-vals">
          {selectedValues.length === 0 ? (
            <span className="cs-ph">
              <MapPin className="cs-pin" />
              {placeholder}
            </span>
          ) : mode === "single" ? (
            <span className="cs-one">
              <MapPin className="cs-pin" />
              <span>{selectedValues[0]}</span>
            </span>
          ) : (
            selectedValues.map((v) => (
              <span
                key={v}
                className="cs-chip"
              >
                {v}
                <X
                  className="cs-chip-x"
                  aria-label={`Remove ${v}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    removeChip(v);
                  }}
                />
              </span>
            ))
          )}
        </span>
        <ChevronDown className="cs-chev" />
      </button>

      {open && !disabled && (
        <div className="cs-pop">
          <div className="cs-search-wrap">
            <div className="cs-search">
              <Search />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search or type a city..."
                maxLength={MAX_CITY_LENGTH + 10}
                aria-label="Search or type a city"
              />
            </div>
          </div>

          <div className="cs-list" role="listbox" aria-multiselectable={mode === "multi"}>
            {filtered.map((city) => {
              const active = selectedValues.includes(city.value);
              return (
                <button
                  key={city.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => handleSelect(city.value)}
                  className={`cs-opt${active ? " on" : ""}`}
                >
                  {city.label}
                  {active && mode === "multi" && (
                    <span className="cs-tick" aria-hidden="true">
                      <Check strokeWidth={3.2} />
                    </span>
                  )}
                </button>
              );
            })}

            {showCustomOption && (
              <button
                type="button"
                onClick={handleAddCustom}
                className="cs-add"
              >
                <span className="cs-add-ico" aria-hidden="true">
                  <Plus />
                </span>
                <span className="cs-add-t">
                  Use{" "}
                  <b>
                    &ldquo;{customCandidate}&rdquo;
                  </b>{" "}
                  as typed
                </span>
              </button>
            )}

            {filtered.length === 0 && !showCustomOption && (
              <p className="cs-note">
                {typedIsInvalid
                  ? "City names can only use letters, spaces, dots, hyphens and apostrophes."
                  : query.trim()
                  ? `"${typed}" is already selected`
                  : "No cities available"}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
"use client";

import { useAtom } from "jotai";
import type { RefObject } from "react";
import { Icon } from "./icons";
import { queryAtom } from "./state";

export function SearchField({ inputRef, onBlurEmpty }: { inputRef: RefObject<HTMLInputElement>; onBlurEmpty?: () => void }) {
  const [q, setQ] = useAtom(queryAtom);
  return (
    <label className="searchfield">
      <Icon n="search" size={20} />
      <input
        ref={inputRef}
        type="search"
        enterKeyHint="search"
        autoCorrect="off"
        placeholder="동영상, 채널, 플레이리스트"
        aria-label="검색"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onBlur={() => !q && onBlurEmpty?.()}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
      {q && (
        <button
          type="button"
          aria-label="지우기"
          onClick={() => {
            setQ("");
            inputRef.current?.focus();
          }}
        >
          <Icon n="clear" size={18} />
        </button>
      )}
    </label>
  );
}

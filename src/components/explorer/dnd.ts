import { copyKey } from "@/lib/keys";
import type { Playlist, PlaylistItem } from "@/lib/types";

export type DragPayload =
  | { kind: "videos"; items: PlaylistItem[]; sourceId: string; sourceReadOnly: boolean }
  | { kind: "playlists"; playlists: Playlist[] };

let current: DragPayload | null = null;

export const dnd = {
  set(p: DragPayload | null) {
    current = p;
  },
  get() {
    return current;
  },
};

export const DND_MIME = "application/x-ytpm";

/** 드롭 효과 결정: 같은 '드라이브'(내 플레이리스트끼리)면 이동, Ctrl(macOS는 ⌥)이면 복사 */
export function dropEffectFor(
  payload: DragPayload | null,
  targetId: string,
  e: { ctrlKey: boolean; shiftKey: boolean; metaKey?: boolean; altKey?: boolean },
): "move" | "copy" | "none" {
  if (!payload) return "copy";
  if (payload.kind === "playlists") {
    return payload.playlists.some((p) => p.id === targetId) ? "none" : "copy";
  }
  if (payload.sourceId === targetId) return "none";
  if (copyKey(e)) return "copy";
  if (payload.sourceReadOnly) return "copy";
  return "move";
}

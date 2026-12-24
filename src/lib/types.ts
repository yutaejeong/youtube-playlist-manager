export type Privacy = "public" | "unlisted" | "private";

export interface UserInfo {
  channelId: string;
  name: string;
  avatar?: string;
  likesPlaylistId?: string;
}

export interface Playlist {
  id: string;
  title: string;
  description: string;
  privacy: Privacy;
  itemCount: number;
  thumbnail?: string;
  publishedAt: string;
  channelId: string;
  channelTitle: string;
  /** 다른 채널의 플레이리스트이거나 좋아요 목록처럼 수정할 수 없는 폴더 */
  readOnly?: boolean;
  special?: "likes";
}

/** 동영상 자체의 정보 (플레이리스트와 무관) */
export interface VideoInfo {
  videoId: string;
  title: string;
  channelTitle: string;
  channelId?: string;
  thumbnail?: string;
  videoPublishedAt?: string;
  durationSec?: number;
  viewCount?: number;
  likeCount?: number;
  description?: string;
  unavailable?: boolean;
}

/** 플레이리스트 안의 항목 */
export interface PlaylistItem extends VideoInfo {
  id: string;
  playlistId: string;
  position: number;
  addedAt: string;
  unavailable: boolean;
}

export type Loc =
  | { kind: "home" }
  | { kind: "library" }
  | { kind: "playlist"; id: string }
  | { kind: "recycle" };

export type Entry =
  | { kind: "playlist"; key: string; playlist: Playlist }
  | { kind: "video"; key: string; item: PlaylistItem }
  | { kind: "bin"; key: string; bin: BinEntry };

export type BinEntry =
  | {
      id: string;
      kind: "video";
      deletedAt: number;
      item: PlaylistItem;
      fromTitle: string;
    }
  | {
      id: string;
      kind: "playlist";
      deletedAt: number;
      playlist: Playlist;
      items: VideoInfo[];
    };

export type ViewMode = "details" | "tiles" | "large" | "medium";

export type SortKey =
  | "position"
  | "title"
  | "channel"
  | "duration"
  | "addedAt"
  | "published"
  | "views"
  | "count"
  | "privacy"
  | "created"
  | "deletedAt"
  | "location";

export interface SortState {
  key: SortKey;
  dir: "asc" | "desc";
}

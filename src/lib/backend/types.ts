import type { Playlist, PlaylistItem, Privacy, UserInfo, VideoInfo } from "../types";

export interface PlaylistInput {
  title: string;
  description?: string;
  privacy: Privacy;
}

export interface Backend {
  mode: "google" | "demo";
  getMe(): Promise<UserInfo>;
  listPlaylists(): Promise<Playlist[]>;
  getPlaylist(id: string): Promise<Playlist | null>;
  listItems(playlistId: string): Promise<PlaylistItem[]>;
  lookupVideos(ids: string[]): Promise<VideoInfo[]>;
  createPlaylist(input: PlaylistInput): Promise<Playlist>;
  updatePlaylist(id: string, input: PlaylistInput): Promise<Playlist>;
  deletePlaylist(id: string): Promise<void>;
  /** position을 생략하면 맨 끝에 추가 */
  insertItem(playlistId: string, video: VideoInfo, position?: number): Promise<PlaylistItem>;
  deleteItem(item: PlaylistItem): Promise<void>;
  moveItem(item: PlaylistItem, position: number): Promise<void>;
}

export class ApiError extends Error {
  status: number;
  reason?: string;
  constructor(message: string, status: number, reason?: string) {
    super(message);
    this.status = status;
    this.reason = reason;
  }
}

export function friendlyError(e: unknown): string {
  if (e instanceof ApiError) {
    switch (e.reason) {
      case "quotaExceeded":
        return "오늘의 YouTube API 할당량을 모두 사용했습니다. 태평양 시간 자정(한국 시간 오후 4~5시)에 초기화됩니다.";
      case "playlistNotFound":
        return "플레이리스트를 찾을 수 없습니다. 삭제되었거나 접근 권한이 없습니다.";
      case "playlistItemNotFound":
        return "항목을 찾을 수 없습니다. 이미 삭제되었을 수 있습니다.";
      case "videoNotFound":
        return "동영상을 찾을 수 없습니다.";
      case "manualSortRequired":
        return "이 플레이리스트는 YouTube에서 '수동' 정렬로 설정되어 있어야 순서를 바꿀 수 있습니다.";
      case "playlistContainsMaximumNumberOfVideos":
        return "플레이리스트에 담을 수 있는 최대 동영상 수(5,000개)를 넘었습니다.";
      case "forbidden":
      case "insufficientPermissions":
        return "이 작업을 수행할 권한이 없습니다.";
      case "authError":
        return "로그인이 만료되었습니다. 다시 로그인해 주세요.";
    }
    if (e.status === 401) return "로그인이 만료되었습니다. 다시 로그인해 주세요.";
    return e.message;
  }
  if (e instanceof TypeError && /fetch|network/i.test(e.message)) {
    return "YouTube 서버에 연결하지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.";
  }
  if (e instanceof Error) return e.message;
  return String(e);
}

import { SignedOutError } from "../auth";
import { parseIsoDuration } from "../format";
import { QUOTA_COST, addQuota } from "../quota";
import type { Playlist, PlaylistItem, Privacy, UserInfo, VideoInfo } from "../types";
import { ApiError, type Backend, type PlaylistInput } from "./types";

const API = "https://www.googleapis.com/youtube/v3";

type Params = Record<string, string | number | boolean | undefined>;



function pickThumb(thumbs: any): string | undefined {
  return thumbs?.medium?.url || thumbs?.high?.url || thumbs?.default?.url;
}

function toPlaylist(r: any, myChannelId?: string): Playlist {
  return {
    id: r.id,
    title: r.snippet?.title ?? "(제목 없음)",
    description: r.snippet?.description ?? "",
    privacy: (r.status?.privacyStatus as Privacy) ?? "private",
    itemCount: r.contentDetails?.itemCount ?? 0,
    thumbnail: pickThumb(r.snippet?.thumbnails),
    publishedAt: r.snippet?.publishedAt,
    channelId: r.snippet?.channelId,
    channelTitle: r.snippet?.channelTitle ?? "",
    readOnly: myChannelId ? r.snippet?.channelId !== myChannelId : false,
  };
}

const UNAVAILABLE_TITLES = new Set(["Deleted video", "Private video", "삭제된 동영상", "비공개 동영상"]);

function toItem(r: any): PlaylistItem {
  const sn = r.snippet ?? {};
  const title: string = sn.title ?? "";
  return {
    id: r.id,
    playlistId: sn.playlistId,
    videoId: sn.resourceId?.videoId ?? r.contentDetails?.videoId,
    title,
    channelTitle: sn.videoOwnerChannelTitle ?? "",
    channelId: sn.videoOwnerChannelId,
    thumbnail: pickThumb(sn.thumbnails),
    position: sn.position ?? 0,
    addedAt: sn.publishedAt,
    videoPublishedAt: r.contentDetails?.videoPublishedAt,
    description: sn.description,
    unavailable: UNAVAILABLE_TITLES.has(title) || r.status?.privacyStatus === "privacyStatusUnspecified",
  };
}

function toVideo(v: any): VideoInfo {
  return {
    videoId: v.id,
    title: v.snippet?.title ?? "",
    channelTitle: v.snippet?.channelTitle ?? "",
    channelId: v.snippet?.channelId,
    thumbnail: pickThumb(v.snippet?.thumbnails),
    videoPublishedAt: v.snippet?.publishedAt,
    durationSec: parseIsoDuration(v.contentDetails?.duration),
    viewCount: v.statistics?.viewCount ? Number(v.statistics.viewCount) : undefined,
    likeCount: v.statistics?.likeCount ? Number(v.statistics.likeCount) : undefined,
    description: v.snippet?.description,
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class GoogleBackend implements Backend {
  mode = "google" as const;
  private myChannelId?: string;
  private likesId?: string;

  constructor(
    private getToken: (rejected?: string) => Promise<string>,
    private onAuthError: () => void,
  ) {}

  private async req(
    method: "GET" | "POST" | "PUT" | "DELETE",
    path: string,
    params: Params,
    body?: unknown,
    cost: number = method === "GET" ? QUOTA_COST.list : QUOTA_COST.write,
  ): Promise<any> {
    const url = new URL(API + path);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined) url.searchParams.set(k, String(v));
    }
    let attempt = 0;
    let rejected: string | undefined;
    for (;;) {
      let token: string;
      try {
        token = await this.getToken(rejected);
      } catch (err) {
        if (!(err instanceof SignedOutError)) throw err;
        this.onAuthError();
        throw new ApiError(err.message, 401, "authError");
      }
      let res: Response;
      try {
        res = await fetch(url.toString(), {
          method,
          headers: {
            Authorization: `Bearer ${token}`,
            ...(body ? { "Content-Type": "application/json" } : {}),
          },
          body: body ? JSON.stringify(body) : undefined,
        });
      } catch (err) {
        // 일시적인 네트워크 오류: 읽기 요청만 다시 시도 (쓰기는 중복 실행 위험)
        if (method === "GET" && attempt < 2) {
          attempt++;
          await sleep(800 * attempt);
          continue;
        }
        throw err;
      }
      addQuota(cost);
      if (res.status === 204) return null;
      const json = await res.json().catch(() => null);
      if (res.ok) return json;

      const reason: string | undefined = json?.error?.errors?.[0]?.reason;
      const message: string = json?.error?.message ?? `요청 실패 (${res.status})`;
      if (res.status === 401) {
        // 요청이 처리되지 않았으므로 쓰기도 새 토큰으로 한 번 더 보내도 된다
        if (!rejected) {
          rejected = token;
          continue;
        }
        this.onAuthError();
        throw new ApiError(message, 401, "authError");
      }
      const retryable =
        res.status >= 500 ||
        (method !== "GET" && (res.status === 409 || reason === "rateLimitExceeded"));
      if (retryable && attempt < 3) {
        attempt++;
        await sleep(600 * 2 ** attempt);
        continue;
      }
      throw new ApiError(message.replace(/<[^>]+>/g, ""), res.status, reason);
    }
  }

  async getMe(): Promise<UserInfo> {
    const r = await this.req("GET", "/channels", { part: "snippet,contentDetails", mine: true });
    const ch = r?.items?.[0];
    if (!ch) {
      throw new ApiError(
        "이 Google 계정에는 YouTube 채널이 없습니다. YouTube에서 채널을 만든 뒤 다시 로그인해 주세요.",
        404,
        "noChannel",
      );
    }
    this.myChannelId = ch.id;
    this.likesId = ch.contentDetails?.relatedPlaylists?.likes || undefined;
    return {
      channelId: ch.id,
      name: ch.snippet?.title ?? "사용자",
      avatar: ch.snippet?.thumbnails?.default?.url,
      likesPlaylistId: this.likesId,
    };
  }

  async listPlaylists(): Promise<Playlist[]> {
    const out: Playlist[] = [];
    let pageToken: string | undefined;
    do {
      const r = await this.req("GET", "/playlists", {
        part: "snippet,contentDetails,status",
        mine: true,
        maxResults: 50,
        pageToken,
      });
      for (const it of r.items ?? []) out.push(toPlaylist(it));
      pageToken = r.nextPageToken;
    } while (pageToken);
    return out;
  }

  async getPlaylist(id: string): Promise<Playlist | null> {
    const r = await this.req("GET", "/playlists", {
      part: "snippet,contentDetails,status",
      id,
    });
    const it = r?.items?.[0];
    if (!it) return null;
    const p = toPlaylist(it, this.myChannelId);
    if (this.likesId && id === this.likesId) {
      return { ...p, title: "좋아요 표시한 동영상", readOnly: true, special: "likes" };
    }
    return p;
  }

  async lookupVideos(ids: string[]): Promise<VideoInfo[]> {
    const out: VideoInfo[] = [];
    for (let i = 0; i < ids.length; i += 50) {
      const chunk = ids.slice(i, i + 50);
      const r = await this.req("GET", "/videos", {
        part: "snippet,contentDetails,statistics",
        id: chunk.join(","),
        maxResults: 50,
      });
      for (const v of r.items ?? []) out.push(toVideo(v));
    }
    return out;
  }

  async listItems(playlistId: string): Promise<PlaylistItem[]> {
    const items: PlaylistItem[] = [];
    let pageToken: string | undefined;
    do {
      const r = await this.req("GET", "/playlistItems", {
        part: "snippet,contentDetails,status",
        playlistId,
        maxResults: 50,
        pageToken,
      });
      for (const it of r.items ?? []) items.push(toItem(it));
      pageToken = r.nextPageToken;
    } while (pageToken);

    // 길이·조회수 등 상세 정보 보강 (50개당 1단위)
    const ids = Array.from(new Set(items.filter((i) => !i.unavailable).map((i) => i.videoId)));
    const details = new Map<string, VideoInfo>();
    for (let i = 0; i < ids.length; i += 50) {
      const r = await this.req("GET", "/videos", {
        part: "contentDetails,statistics",
        id: ids.slice(i, i + 50).join(","),
        maxResults: 50,
      });
      for (const v of r.items ?? []) details.set(v.id, toVideo(v));
    }
    return items
      .map((it) => {
        const d = details.get(it.videoId);
        if (!d) return { ...it, unavailable: true };
        return {
          ...it,
          durationSec: d.durationSec,
          viewCount: d.viewCount,
          likeCount: d.likeCount,
        };
      })
      .sort((a, b) => a.position - b.position);
  }

  async createPlaylist(input: PlaylistInput): Promise<Playlist> {
    const r = await this.req(
      "POST",
      "/playlists",
      { part: "snippet,status,contentDetails" },
      {
        snippet: { title: input.title, description: input.description ?? "" },
        status: { privacyStatus: input.privacy },
      },
    );
    return toPlaylist(r);
  }

  async updatePlaylist(id: string, input: PlaylistInput): Promise<Playlist> {
    const r = await this.req(
      "PUT",
      "/playlists",
      { part: "snippet,status" },
      {
        id,
        snippet: { title: input.title, description: input.description ?? "" },
        status: { privacyStatus: input.privacy },
      },
    );
    return toPlaylist(r);
  }

  async deletePlaylist(id: string): Promise<void> {
    await this.req("DELETE", "/playlists", { id });
  }

  async insertItem(playlistId: string, video: VideoInfo, position?: number): Promise<PlaylistItem> {
    const body = (pos?: number) => ({
      snippet: {
        playlistId,
        resourceId: { kind: "youtube#video", videoId: video.videoId },
        ...(pos !== undefined ? { position: pos } : {}),
      },
    });
    let r;
    try {
      r = await this.req("POST", "/playlistItems", { part: "snippet,contentDetails,status" }, body(position));
    } catch (e) {
      if (e instanceof ApiError && e.reason === "manualSortRequired" && position !== undefined) {
        r = await this.req("POST", "/playlistItems", { part: "snippet,contentDetails,status" }, body());
      } else throw e;
    }
    const item = toItem(r);
    return {
      ...video,
      ...item,
      title: video.title || item.title,
      channelTitle: video.channelTitle || item.channelTitle,
      thumbnail: video.thumbnail || item.thumbnail,
      unavailable: !!video.unavailable,
    };
  }

  async deleteItem(item: PlaylistItem): Promise<void> {
    await this.req("DELETE", "/playlistItems", { id: item.id });
  }

  async moveItem(item: PlaylistItem, position: number): Promise<void> {
    await this.req(
      "PUT",
      "/playlistItems",
      { part: "snippet" },
      {
        id: item.id,
        snippet: {
          playlistId: item.playlistId,
          resourceId: { kind: "youtube#video", videoId: item.videoId },
          position,
        },
      },
    );
  }
}

import { uid } from "../format";
import { QUOTA_COST, addQuota } from "../quota";
import type { Playlist, PlaylistItem, UserInfo, VideoInfo } from "../types";
import { demoLikes, demoPlaylists, demoVideos } from "./demoData";
import { ApiError, type Backend, type PlaylistInput } from "./types";

const KEY = "ytpm-demo-db-v1";
const CHANNEL_ID = "UCdemo-channel";
const LIKES_ID = "LLdemo-likes";

interface DB {
  playlists: Playlist[];
  items: Record<string, PlaylistItem[]>;
}

const delay = (min = 60, max = 220) =>
  new Promise((r) => setTimeout(r, min + Math.random() * (max - min)));

function makeItem(playlistId: string, v: VideoInfo, position: number, addedAt: string): PlaylistItem {
  return {
    ...v,
    id: "PLI" + uid(),
    playlistId,
    position,
    addedAt,
    unavailable: !!v.unavailable,
  };
}

function seed(): DB {
  const db: DB = { playlists: [], items: {} };
  const now = Date.now();
  demoPlaylists.forEach((p, idx) => {
    const id = "PLdemo" + idx + uid().slice(0, 6);
    const created = new Date(now - (idx + 2) * 86400_000 * 9).toISOString();
    db.items[id] = p.videos.map((v, i) => {
      const info = typeof v === "string" ? demoVideos[v] : v;
      return makeItem(id, info, i, new Date(new Date(created).getTime() + i * 3600_000 * 7).toISOString());
    });
    db.playlists.push({
      id,
      title: p.title,
      description: p.description,
      privacy: p.privacy,
      itemCount: p.videos.length,
      publishedAt: created,
      channelId: CHANNEL_ID,
      channelTitle: "데모 사용자",
    });
  });
  db.items[LIKES_ID] = demoLikes.map((v, i) =>
    makeItem(LIKES_ID, demoVideos[v], i, new Date(now - i * 86400_000).toISOString()),
  );
  return db;
}

export function resetDemoData() {
  localStorage.removeItem(KEY);
}

export class DemoBackend implements Backend {
  mode = "demo" as const;
  private db: DB;

  constructor() {
    let db: DB | null = null;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) db = JSON.parse(raw);
    } catch {}
    this.db = db ?? seed();
    this.save();
  }

  private save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.db));
    } catch {}
  }

  private decorate(p: Playlist): Playlist {
    const items = this.db.items[p.id] ?? [];
    const first = items.find((i) => !i.unavailable);
    return { ...p, itemCount: items.length, thumbnail: first?.thumbnail };
  }

  private renumber(id: string) {
    (this.db.items[id] ?? []).forEach((it, i) => (it.position = i));
  }

  private find(id: string) {
    const p = this.db.playlists.find((p) => p.id === id);
    if (!p) throw new ApiError("플레이리스트를 찾을 수 없습니다.", 404, "playlistNotFound");
    return p;
  }

  async getMe(): Promise<UserInfo> {
    await delay();
    addQuota(QUOTA_COST.list, "demo");
    return { channelId: CHANNEL_ID, name: "데모 사용자", likesPlaylistId: LIKES_ID };
  }

  async listPlaylists(): Promise<Playlist[]> {
    await delay(200, 500);
    addQuota(QUOTA_COST.list, "demo");
    return this.db.playlists.map((p) => this.decorate(p));
  }

  async getPlaylist(id: string): Promise<Playlist | null> {
    await delay();
    addQuota(QUOTA_COST.list, "demo");
    if (id === LIKES_ID) {
      const items = this.db.items[LIKES_ID] ?? [];
      return {
        id,
        title: "좋아요 표시한 동영상",
        description: "",
        privacy: "private",
        itemCount: items.length,
        thumbnail: items[0]?.thumbnail,
        publishedAt: new Date().toISOString(),
        channelId: CHANNEL_ID,
        channelTitle: "데모 사용자",
        readOnly: true,
        special: "likes",
      };
    }
    const p = this.db.playlists.find((p) => p.id === id);
    return p ? this.decorate(p) : null;
  }

  async listItems(playlistId: string): Promise<PlaylistItem[]> {
    await delay(150, 450);
    const items = this.db.items[playlistId];
    if (!items) throw new ApiError("플레이리스트를 찾을 수 없습니다.", 404, "playlistNotFound");
    addQuota(Math.max(1, Math.ceil(items.length / 50)) * 2, "demo");
    return items.map((i) => ({ ...i }));
  }

  async lookupVideos(ids: string[]): Promise<VideoInfo[]> {
    await delay();
    addQuota(Math.ceil(ids.length / 50), "demo");
    return ids.map(
      (id) =>
        demoVideos[id] ?? {
          videoId: id,
          title: `동영상 ${id}`,
          channelTitle: "알 수 없는 채널",
          thumbnail: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
          description: "데모 모드에서는 실제 동영상 정보를 불러오지 않습니다.",
        },
    );
  }

  async createPlaylist(input: PlaylistInput): Promise<Playlist> {
    await delay();
    addQuota(QUOTA_COST.write, "demo");
    const p: Playlist = {
      id: "PLdemo" + uid(),
      title: input.title,
      description: input.description ?? "",
      privacy: input.privacy,
      itemCount: 0,
      publishedAt: new Date().toISOString(),
      channelId: CHANNEL_ID,
      channelTitle: "데모 사용자",
    };
    this.db.playlists.unshift(p);
    this.db.items[p.id] = [];
    this.save();
    return this.decorate(p);
  }

  async updatePlaylist(id: string, input: PlaylistInput): Promise<Playlist> {
    await delay();
    addQuota(QUOTA_COST.write, "demo");
    const p = this.find(id);
    p.title = input.title;
    p.description = input.description ?? "";
    p.privacy = input.privacy;
    this.save();
    return this.decorate(p);
  }

  async deletePlaylist(id: string): Promise<void> {
    await delay();
    addQuota(QUOTA_COST.write, "demo");
    this.find(id);
    this.db.playlists = this.db.playlists.filter((p) => p.id !== id);
    delete this.db.items[id];
    this.save();
  }

  async insertItem(playlistId: string, video: VideoInfo, position?: number): Promise<PlaylistItem> {
    await delay();
    addQuota(QUOTA_COST.write, "demo");
    if (playlistId === LIKES_ID) throw new ApiError("좋아요 목록은 수정할 수 없습니다.", 403, "forbidden");
    this.find(playlistId);
    const list = this.db.items[playlistId];
    if (list.length >= 5000)
      throw new ApiError("최대 개수 초과", 400, "playlistContainsMaximumNumberOfVideos");
    const item = makeItem(playlistId, video, 0, new Date().toISOString());
    const pos = position === undefined ? list.length : Math.max(0, Math.min(position, list.length));
    list.splice(pos, 0, item);
    this.renumber(playlistId);
    this.save();
    return { ...item };
  }

  async deleteItem(item: PlaylistItem): Promise<void> {
    await delay();
    addQuota(QUOTA_COST.write, "demo");
    const list = this.db.items[item.playlistId];
    if (!list || !list.some((i) => i.id === item.id))
      throw new ApiError("항목을 찾을 수 없습니다.", 404, "playlistItemNotFound");
    if (item.playlistId === LIKES_ID) throw new ApiError("좋아요 목록은 수정할 수 없습니다.", 403, "forbidden");
    this.db.items[item.playlistId] = list.filter((i) => i.id !== item.id);
    this.renumber(item.playlistId);
    this.save();
  }

  async moveItem(item: PlaylistItem, position: number): Promise<void> {
    await delay();
    addQuota(QUOTA_COST.write, "demo");
    const list = this.db.items[item.playlistId];
    const idx = list?.findIndex((i) => i.id === item.id) ?? -1;
    if (idx < 0) throw new ApiError("항목을 찾을 수 없습니다.", 404, "playlistItemNotFound");
    const [it] = list.splice(idx, 1);
    list.splice(Math.max(0, Math.min(position, list.length)), 0, it);
    this.renumber(item.playlistId);
    this.save();
  }
}

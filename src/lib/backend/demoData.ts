import type { VideoInfo } from "../types";

/**
 * 데모 모드용 샘플 데이터. 실제 공개 동영상 ID를 사용해 썸네일과 재생이 동작하지만,
 * 조회수·길이 등의 수치는 예시입니다.
 */
type Seed = [id: string, title: string, channel: string, dur: string, views: number, published: string];

const seeds: Seed[] = [
  ["dQw4w9WgXcQ", "Rick Astley - Never Gonna Give You Up (Official Video)", "Rick Astley", "3:33", 1_700_000_000, "2009-10-25"],
  ["9bZkp7q19f0", "PSY - GANGNAM STYLE(강남스타일) M/V", "officialpsy", "4:13", 5_300_000_000, "2012-07-15"],
  ["kJQP7kiw5Fk", "Luis Fonsi - Despacito ft. Daddy Yankee", "Luis Fonsi", "4:42", 8_700_000_000, "2017-01-12"],
  ["JGwWNGJdvx8", "Ed Sheeran - Shape of You (Official Music Video)", "Ed Sheeran", "4:24", 6_400_000_000, "2017-01-30"],
  ["OPf0YbXqDm0", "Mark Ronson - Uptown Funk (Official Video) ft. Bruno Mars", "Mark Ronson", "4:31", 5_400_000_000, "2014-11-19"],
  ["fJ9rUzIMcZQ", "Queen – Bohemian Rhapsody (Official Video Remastered)", "Queen Official", "6:00", 1_900_000_000, "2008-08-01"],
  ["gdZLi9oWNZg", "BTS (방탄소년단) 'Dynamite' Official MV", "HYBE LABELS", "3:43", 1_900_000_000, "2020-08-21"],
  ["RgKAFK5djSk", "Wiz Khalifa - See You Again ft. Charlie Puth", "Wiz Khalifa", "3:58", 6_300_000_000, "2015-04-06"],
  ["YQHsXMglC9A", "Adele - Hello (Official Music Video)", "Adele", "6:07", 3_200_000_000, "2015-10-22"],
  ["hT_nvWreIhg", "OneRepublic - Counting Stars", "OneRepublic", "4:44", 4_100_000_000, "2013-05-31"],
  ["60ItHLz5WEA", "Alan Walker - Faded", "Alan Walker", "3:33", 3_600_000_000, "2015-12-03"],
  ["IcrbM1l_BoI", "Avicii - Wake Me Up (Official Video)", "Avicii", "4:33", 2_400_000_000, "2013-07-28"],
  ["ktvTqknDobU", "Imagine Dragons - Radioactive", "Imagine Dragons", "3:09", 1_600_000_000, "2012-05-28"],
  ["lp-EO5I60KA", "Ed Sheeran - Thinking Out Loud (Official Music Video)", "Ed Sheeran", "4:57", 3_900_000_000, "2014-10-07"],
  ["nfWlot6h_JM", "Taylor Swift - Shake It Off", "Taylor Swift", "4:02", 3_500_000_000, "2014-08-18"],
  ["09R8_2nJtjg", "Maroon 5 - Sugar (Official Music Video)", "Maroon 5", "5:02", 4_000_000_000, "2015-01-14"],
  ["CevxZvSJLk8", "Katy Perry - Roar", "Katy Perry", "4:30", 4_000_000_000, "2013-09-05"],
  ["e-ORhEE9VVg", "Taylor Swift - Blank Space", "Taylor Swift", "4:33", 3_400_000_000, "2014-11-10"],
  ["2Vv-BfVoq4g", "Ed Sheeran - Perfect (Official Music Video)", "Ed Sheeran", "4:39", 3_800_000_000, "2017-11-09"],
  ["pRpeEdMmmQ0", "Shakira - Waka Waka (This Time for Africa)", "Shakira", "3:31", 4_000_000_000, "2010-06-04"],
  ["ZbZSe6N_BXs", "Pharrell Williams - Happy (Video)", "Pharrell Williams", "4:00", 1_300_000_000, "2013-11-21"],
  ["y6120QOlsfU", "Darude - Sandstorm", "Darude", "3:46", 280_000_000, "2009-02-17"],
  ["pXRviuL6vMY", "twenty one pilots: Stressed Out [OFFICIAL VIDEO]", "Fueled By Ramen", "3:45", 2_000_000_000, "2015-04-27"],
  ["jNQXAC9IVRw", "Me at the zoo", "jawed", "0:19", 340_000_000, "2005-04-24"],
  ["aircAruvnKk", "But what is a neural network? | Deep learning chapter 1", "3Blue1Brown", "18:40", 20_000_000, "2017-10-05"],
  ["rfscVS0vtbw", "Learn Python - Full Course for Beginners [Tutorial]", "freeCodeCamp.org", "4:26:52", 46_000_000, "2018-07-11"],
  ["PkZNo7MFNFg", "Learn JavaScript - Full Course for Beginners", "freeCodeCamp.org", "3:26:43", 18_000_000, "2018-12-10"],
];

function toSec(d: string) {
  return d.split(":").reduce((acc, v) => acc * 60 + Number(v), 0);
}

export const demoVideos: Record<string, VideoInfo> = Object.fromEntries(
  seeds.map(([id, title, channel, dur, views, published]) => [
    id,
    {
      videoId: id,
      title,
      channelTitle: channel,
      thumbnail: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
      videoPublishedAt: new Date(published).toISOString(),
      durationSec: toSec(dur),
      viewCount: views,
      likeCount: Math.round(views * 0.009),
      description: `${title}\n\n데모 모드 샘플 데이터입니다. 조회수와 길이 등의 수치는 예시예요.`,
    } satisfies VideoInfo,
  ]),
);

export const DELETED_VIDEO: VideoInfo = {
  videoId: "xxxxxxxxxxx",
  title: "삭제된 동영상",
  channelTitle: "",
  unavailable: true,
};
export const PRIVATE_VIDEO: VideoInfo = {
  videoId: "yyyyyyyyyyy",
  title: "비공개 동영상",
  channelTitle: "",
  unavailable: true,
};

export const demoPlaylists: {
  title: string;
  description: string;
  privacy: "public" | "unlisted" | "private";
  videos: (string | VideoInfo)[];
}[] = [
  {
    title: "출근길 플레이리스트 🎧",
    description: "아침에 듣기 좋은 신나는 노래 모음",
    privacy: "private",
    videos: ["OPf0YbXqDm0", "ZbZSe6N_BXs", "hT_nvWreIhg", "IcrbM1l_BoI", "CevxZvSJLk8", "nfWlot6h_JM", "OPf0YbXqDm0", "gdZLi9oWNZg", DELETED_VIDEO],
  },
  {
    title: "명곡 아카이브",
    description: "언제 들어도 좋은 노래",
    privacy: "public",
    videos: ["fJ9rUzIMcZQ", "YQHsXMglC9A", "lp-EO5I60KA", "2Vv-BfVoq4g", "RgKAFK5djSk", "dQw4w9WgXcQ", PRIVATE_VIDEO, "e-ORhEE9VVg"],
  },
  {
    title: "운동할 때",
    description: "",
    privacy: "unlisted",
    videos: ["ktvTqknDobU", "y6120QOlsfU", "60ItHLz5WEA", "pXRviuL6vMY", "kJQP7kiw5Fk", "9bZkp7q19f0"],
  },
  {
    title: "공부 & 개발 강의",
    description: "나중에 볼 강의들",
    privacy: "private",
    videos: ["aircAruvnKk", "rfscVS0vtbw", "PkZNo7MFNFg"],
  },
  {
    title: "K-POP",
    description: "",
    privacy: "public",
    videos: ["gdZLi9oWNZg", "9bZkp7q19f0"],
  },
  {
    title: "유튜브 역사",
    description: "인터넷 밈과 레전드 영상",
    privacy: "private",
    videos: ["jNQXAC9IVRw", "dQw4w9WgXcQ", "y6120QOlsfU", "9bZkp7q19f0"],
  },
  {
    title: "정리 안 된 것들",
    description: "나중에 분류하기",
    privacy: "private",
    videos: ["09R8_2nJtjg", "pRpeEdMmmQ0", "JGwWNGJdvx8", "e-ORhEE9VVg", "JGwWNGJdvx8", DELETED_VIDEO, "aircAruvnKk", "60ItHLz5WEA"],
  },
];

export const demoLikes = ["dQw4w9WgXcQ", "gdZLi9oWNZg", "fJ9rUzIMcZQ", "aircAruvnKk", "60ItHLz5WEA", "kJQP7kiw5Fk"];

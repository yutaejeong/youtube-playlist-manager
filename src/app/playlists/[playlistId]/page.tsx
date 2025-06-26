"use client";

import { axiosInstance } from "@/utils/api";
import { useQuery } from "@tanstack/react-query";
import { VideoItem } from "components/VideoItem/VideoItem";
import { PlaylistItemResponse } from "./types";

export default function PlaylistDetailPage({
  params,
}: {
  params: { playlistId: string };
}) {
  const playlistId = params.playlistId;
  const { data, isLoading } = useQuery({
    queryKey: ["playlist", `${playlistId}`],
    queryFn: async () => {
      const args = {
        part: ["contentDetails", "id", "snippet", "status"],
        playlistId,
        maxResults: 50,
      };
      const response = await axiosInstance.get<PlaylistItemResponse>(
        `/playlistItems`,
        {
          params: args,
        },
      );
      return response.data;
    },
    retry: false,
  });

  return (
    <div className="w-full min-h-full flex flex-row flex-wrap gap-6 p-[24px]">
      {data?.items.map((item) => (
        <VideoItem
          title={item.snippet.title}
          channelTitle={item.snippet.videoOwnerChannelTitle}
          imageUrl={item.snippet.thumbnails["high"]?.url}
          key={item.id}
        />
      ))}
    </div>
  );
}

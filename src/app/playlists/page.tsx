"use client";

import { PlaylistsParams, PlaylistsResponse } from "@/types/api/playlists";
import { axiosInstance } from "@/utils/api";
import { Card, CardFooter, Image, Spinner } from "@nextui-org/react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

export default function PlaylistsPage() {
  const router = useRouter();
  const { data, isLoading } = useQuery({
    queryKey: ["playlists"],
    queryFn: async () => {
      const args: PlaylistsParams = {
        part: [
          "contentDetails",
          "id",
          "localizations",
          "player",
          "snippet",
          "status",
        ],
        mine: true,
        maxResults: 50,
      };
      const response = await axiosInstance.get<PlaylistsResponse>(
        "/playlists",
        {
          params: args,
        },
      );
      return response.data;
    },
  });

  return (
    <div className="w-full min-h-full flex flex-col gap-12">
      <div className="w-full grid gap-8 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 px-[12px] py-[24px]">
        {data?.items.map((item) => (
          <Card
            isPressable
            isFooterBlurred
            key={item.id}
            onClick={() => {
              router.push(`/playlists/${item.id}`);
            }}
          >
            <Image
              removeWrapper
              className="z-0 w-full h-full object-cover"
              alt={item.snippet.title}
              src={item.snippet.thumbnails.medium.url}
            />
            <CardFooter className="absolute bg-black/40 bottom-0 z-10">
              <div className="flex flex-col">
                <p className="w-full text-tiny text-white/90 text-left text-ellipsis whitespace-nowrap over">
                  {item.snippet.title}
                </p>
                <p className="text-tiny text-white/70 text-left">
                  {item.contentDetails.itemCount} videos
                </p>
              </div>
            </CardFooter>
          </Card>
        ))}
        {isLoading && <Spinner />}
      </div>
    </div>
  );
}

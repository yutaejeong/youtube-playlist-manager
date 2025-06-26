import { Card, CardBody, Image } from "@nextui-org/react";
import { forwardRef } from "react";

interface VideoItemProps {
  imageUrl?: string;
  title: string;
  channelTitle: string;
}

export const VideoItem = forwardRef<HTMLDivElement, VideoItemProps>(
  ({ imageUrl, title, channelTitle }, ref) => {
    return (
      <Card className="border border-gray-300 h-32" shadow="none" ref={ref}>
        <CardBody className="p-[8px] flex flex-row flex-wrap gap-[8px]">
          <Image
            className="min-w-[160px] h-[90px] object-cover rounded-[8px]"
            src={imageUrl}
            alt={title}
            width={160}
            height={90}
          />
          <div className="flex flex-col w-[200px]">
            <p
              className="w-full text-ellipsis whitespace-nowrap overflow-hidden font-bold"
              title={title}
            >
              {title}
            </p>
            <p className="w-full text-ellipsis whitespace-nowrap overflow-hidden">
              {channelTitle}
            </p>
          </div>
        </CardBody>
      </Card>
    );
  },
);
VideoItem.displayName = "VideoItem";

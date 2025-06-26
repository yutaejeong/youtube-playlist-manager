import { Meta, StoryObj } from "@storybook/react";
import { VideoItem } from "./VideoItem";

const meta: Meta<typeof VideoItem> = {
  component: VideoItem,
};

export default meta;
type Story = StoryObj<typeof VideoItem>;

export const Primary: Story = {
  args: {
    imageUrl: "https://i.ytimg.com/vi/khnr4-ehwKA/hqdefault.jpg",
    title: " 활공 - 포스트 아포칼립스 감성 앰비언트/에픽뮤직 9곡 플레이리스트 ",
    channelTitle: "낮달",
  },
};

export const ListItem: Story = {
  args: {
    imageUrl: "https://i.ytimg.com/vi/khnr4-ehwKA/hqdefault.jpg",
    title: " 활공 - 포스트 아포칼립스 감성 앰비언트/에픽뮤직 9곡 플레이리스트 ",
    channelTitle: "낮달",
  },
  render: (args) => {
    return (
      <div className="flex flex-col gap-[4px] h-[600px] w-[600px] overflow-y-auto">
        <VideoItem {...args} />
        <VideoItem {...args} />
        <VideoItem {...args} />
        <VideoItem {...args} />
        <VideoItem {...args} />
        <VideoItem {...args} />
        <VideoItem {...args} />
        <VideoItem {...args} />
      </div>
    );
  },
};

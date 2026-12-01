/* eslint-disable @next/next/no-img-element */
import { fireEvent, render, screen } from '@testing-library/react';

import VideoCard from '@/components/VideoCard';

const push = jest.fn();
const start = jest.fn();

jest.mock('next/image', () => ({
  __esModule: true,
  default: ({ alt, src }: { alt: string; src: string }) => (
    <img alt={alt} src={src} />
  ),
}));

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
}));

jest.mock(
  '@/components/playback-preparation/PlaybackPreparationProvider',
  () => ({
    usePlaybackPreparation: () => ({
      active: true,
      start,
      markFrameReady: jest.fn(),
      markTerminalFailure: jest.fn(),
      cancel: jest.fn(),
    }),
  })
);

jest.mock('@/components/ui/CardActions', () => ({
  __esModule: true,
  default: () => null,
}));

describe('VideoCard landscape status', () => {
  beforeEach(() => {
    push.mockReset();
    start.mockReset();
  });

  it('shows the total episode count together with the progress percent', () => {
    render(
      <VideoCard
        layout='landscape'
        from='playrecord'
        id='1'
        source='test'
        source_name='如意资源'
        title='庆余年'
        poster='https://example.com/p.jpg'
        episodes={12}
        currentEpisode={3}
        progress={25}
      />
    );

    expect(
      screen.getByText('第 3 集 / 共 12 集 · 已看 25% · 如意资源')
    ).toBeInTheDocument();
  });

  it('omits the total when the source does not report episodes', () => {
    render(
      <VideoCard
        layout='landscape'
        from='playrecord'
        id='2'
        source='test'
        title='未知集数'
        poster='https://example.com/p.jpg'
        currentEpisode={4}
        progress={50}
      />
    );

    expect(screen.getByText('第 4 集 · 已看 50%')).toBeInTheDocument();
  });

  it('uses a single clickable footer without nesting buttons', () => {
    const { container } = render(
      <VideoCard
        layout='landscape'
        from='playrecord'
        id='3'
        source='test'
        title='嵌套检查'
        poster='https://example.com/p.jpg'
        currentEpisode={2}
        progress={10}
      />
    );

    expect(container.querySelectorAll('button button')).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: '继续播放 嵌套检查' }));

    expect(start).toHaveBeenCalledTimes(1);
  });
});

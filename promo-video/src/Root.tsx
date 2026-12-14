import React from 'react';
import { Composition } from 'remotion';
import { Commercial } from './Commercial';
import timeline from './timeline.json';

/**
 * Compositions are laid out at 1080-p design sizes and rendered with --scale=2
 * for the 4K deliverables (3840x2160, 2160x3840, 2160x2160).
 */
export const RemotionRoot: React.FC = () => (
  <>
    {(
      [
        ['TOP-16x9', 1920, 1080],
        ['TOP-9x16', 1080, 1920],
        ['TOP-1x1', 1080, 1080],
      ] as const
    ).map(([id, w, h]) => (
      <Composition key={id} id={id} component={Commercial} durationInFrames={timeline.durationInFrames} fps={timeline.fps} width={w} height={h} />
    ))}
  </>
);

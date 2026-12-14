import timeline from '../timeline.json';

const FPS = timeline.fps;
/** Key frames of the opener (from timeline.json, in seconds on the master clock). */
export const OP = {
  line1: Math.round(timeline.opener.line1 * FPS), // 30
  line2: Math.round(timeline.opener.line2 * FPS), // 96
  reveal: Math.round(timeline.opener.reveal * FPS), // 169
  sweep: Math.round(timeline.opener.sweep * FPS), // 224
  end: Math.round(timeline.opener.end * FPS), // 238
};

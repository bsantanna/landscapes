// Media helpers for world intake: WebP stills and poster, H.264 video.
import { execFileSync } from 'node:child_process';

const run = (cmd: string, args: string[]) => execFileSync(cmd, args, { stdio: ['ignore', 'ignore', 'pipe'] });

/** PNG/JPG → WebP, quality 80, at most `maxWidth` wide. */
export function toWebp(src: string, out: string, maxWidth = 1920): void {
  const width = Number(
    execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width', '-of', 'csv=p=0', src])
      .toString()
      .trim(),
  );
  const resize = width > maxWidth ? ['-resize', String(maxWidth), '0'] : [];
  run('cwebp', ['-quiet', '-q', '80', ...resize, src, '-o', out]);
}

/** Any video → H.264 MP4 1280×720, ≤ 32 s, CRF 28, AAC 96k, faststart. */
export function encodeVideo(src: string, out: string, startSeconds = 0): void {
  run('ffmpeg', [
    '-y', '-loglevel', 'error', '-ss', startSeconds.toFixed(2), '-i', src, '-t', '32',
    '-vf', 'scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,fps=30',
    '-c:v', 'libx264', '-crf', '28', '-preset', 'slow', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', out,
  ]);
}

/** Mean luma (0–255) of the frame at `seconds`. */
export function meanLuma(video: string, seconds: number): number {
  const output = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-ss', String(seconds), '-i', video, '-frames:v', '1', '-vf', 'signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-', '-f', 'null', '-'],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  ).toString();
  const match = /YAVG=([\d.]+)/.exec(output);
  return match ? Number(match[1]) : 0;
}

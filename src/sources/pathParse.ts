import type { SourceId, Track } from './types';

const AUDIO_RE = /\.(mp3|m4a|flac|ogg|opus|wav)$/i;

export function isAudioFile(name: string): boolean {
  return AUDIO_RE.test(name);
}

/**
 * Strips a leading track number and the file extension.
 * "2-01 - Song Name.mp3" -> { discNo: 2, trackNo: 1, title: "Song Name" }
 * "01 - Song Name.mp3" -> { trackNo: 1, title: "Song Name" }
 * "07. Song.mp3"       -> { trackNo: 7, title: "Song" }
 * "Song.mp3"           -> { trackNo: undefined, title: "Song" }
 */
export function parseFileName(fileName: string): { discNo?: number; trackNo?: number; title: string } {
  const withoutExt = fileName.replace(AUDIO_RE, '');

  // matching numbering with album
  const match2 = withoutExt.match(/^\s*(\d{1,3})-(\d{1,3})\s*(?:[-._)\]]+\s*)?(.*)$/);
  if (match2 && match2[2].trim().length > 0) {
    return { discNo: Number(match2[1]), trackNo: Number(match2[2]), title: match2[3].trim() };
  }

  const match = withoutExt.match(/^\s*(\d{1,3})\s*(?:[-._)\]]+\s*)?(.*)$/);
  if (match && match[2].trim().length > 0) {
    return { trackNo: Number(match[1]), title: match[2].trim() };
  }

  return { title: withoutExt.trim() };
}

/**
 * Builds a Track from an Artist/Album/File.mp3 path.
 * Segments must be the path parts *below* the chosen root folder.
 * Tolerates shallower layouts by falling back to 'Unknown Artist'/'Unknown Album'.
 */
export function trackFromPath(
  sourceId: SourceId,
  nativeId: string,
  segments: string[],
): Track {
  const fileName = segments[segments.length - 1];
  const artist = segments.length >= 3 ? segments[segments.length - 3] : 'Unknown Artist';
  const album = segments.length >= 2 ? segments[segments.length - 2] : 'Unknown Album';
  const { discNo, trackNo, title } = parseFileName(fileName);

  return {
    id: `${sourceId}:${nativeId}`,
    sourceId,
    nativeId,
    title,
    artist,
    album,
    discNo,
    trackNo,
  };
}
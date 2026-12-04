import fixWebmDuration from 'fix-webm-duration';
import type { AudioItem } from '../types/journal';

export const MAX_AUDIO_FILE_SIZE = 50 * 1024 * 1024;
export const AUDIO_FILE_ACCEPT = 'audio/*,.mp3,.mpeg,.mpga,.wav,.wave,.m4a,.aac,.ogg,.oga,.opus,.flac,.webm';

const extensionMime: Record<string, string> = {
  mp3: 'audio/mpeg', mpeg: 'audio/mpeg', mpga: 'audio/mpeg',
  wav: 'audio/wav', wave: 'audio/wav', m4a: 'audio/mp4',
  aac: 'audio/aac', ogg: 'audio/ogg', oga: 'audio/ogg',
  opus: 'audio/ogg', flac: 'audio/flac', webm: 'audio/webm',
};

export function validateAudioFile(file: File): string | null {
  if (file.size > MAX_AUDIO_FILE_SIZE) return 'Audio file is too large. Maximum size is 50 MB.';
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (file.type.startsWith('audio/')) return null;
  if ((!file.type || file.type === 'application/octet-stream') && extensionMime[extension]) return null;
  return 'Please select a valid audio file.';
}

export function audioContentType(file: File): string {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  return file.type.startsWith('audio/') ? file.type : extensionMime[extension];
}

export function formatAudioSeconds(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainder = total % 60;
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
    : `${minutes}:${String(remainder).padStart(2, '0')}`;
}


export function parseAudioDuration(value?: string): number | undefined {
  if (!value) return undefined;
  const parts = value.split(':').map(Number);
  if (!parts.length || parts.some(part => !Number.isFinite(part) || part < 0)) return undefined;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return undefined;
}

export function repairAudioElementDuration(element: HTMLAudioElement, expected?: string): void {
  const expectedSeconds = parseAudioDuration(expected);
  const measured = element.duration;
  const isWrong = !Number.isFinite(measured) || measured === Infinity ||
    (expectedSeconds !== undefined && Math.abs(measured - expectedSeconds) > 2);
  if (!isWrong) return;

  const originalTime = element.currentTime || 0;
  const restore = () => {
    element.removeEventListener('timeupdate', restore);
    try { element.currentTime = Math.min(originalTime, expectedSeconds ?? originalTime); } catch { /* Browser may reject seek while loading. */ }
  };
  element.addEventListener('timeupdate', restore, { once: true });
  try { element.currentTime = Number.MAX_SAFE_INTEGER; } catch { element.removeEventListener('timeupdate', restore); }
}

export function recordingMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  return ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']
    .find(type => MediaRecorder.isTypeSupported?.(type));
}

export async function correctRecordedAudio(blob: Blob, durationMs: number): Promise<Blob> {
  if (!/^audio\/webm(?:;|$)/i.test(blob.type)) return blob;
  const corrected = await fixWebmDuration(blob, durationMs);
  return corrected.type === blob.type ? corrected : new Blob([corrected], { type: blob.type });
}

export async function readAudioDuration(src: string): Promise<string | undefined> {
  return new Promise(resolve => {
    const element = new Audio();
    let settled = false;
    const finish = (duration?: number) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      element.removeAttribute('src');
      element.load();
      resolve(duration !== undefined && Number.isFinite(duration) && duration >= 0 ? formatAudioSeconds(duration) : undefined);
    };
    const timeout = setTimeout(() => finish(), 10000);
    element.onloadedmetadata = () => finish(element.duration);
    element.onerror = () => finish();
    element.src = src;
  });
}

export async function createUploadedAudio(file: File): Promise<AudioItem> {
  const error = validateAudioFile(file);
  if (error) throw new Error(error);
  const src = URL.createObjectURL(file);
  return { src, name: file.name, blob: file, mimeType: audioContentType(file), duration: await readAudioDuration(src) };
}

export function releaseAudio(audio: AudioItem | null | undefined): void {
  if (audio?.blob && audio.src.startsWith('blob:')) URL.revokeObjectURL(audio.src);
}

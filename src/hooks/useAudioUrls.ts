import { useEffect, useRef } from 'react';
import type { AudioItem } from '../types/journal';
import { releaseAudio } from '../utils/audioMedia';

export function useAudioUrls() {
  const urls = useRef(new Set<string>());
  const alive = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; urls.current.forEach(url => URL.revokeObjectURL(url)); urls.current.clear(); };
  }, []);
  const track = (audio: AudioItem) => {
    if (audio.blob && audio.src.startsWith('blob:')) urls.current.add(audio.src);
    return audio;
  };
  const release = (audio: AudioItem | null | undefined) => {
    if (audio?.src) urls.current.delete(audio.src);
    releaseAudio(audio);
  };
  const releaseAll = () => { urls.current.forEach(url => URL.revokeObjectURL(url)); urls.current.clear(); };
  return { track, release, releaseAll, isActive: () => alive.current };
}

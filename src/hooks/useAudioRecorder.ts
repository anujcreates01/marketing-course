import { useEffect, useRef, useState } from 'react';
import type { AudioItem } from '../types/journal';
import { correctRecordedAudio, formatAudioSeconds, MAX_AUDIO_FILE_SIZE, recordingMimeType } from '../utils/audioMedia';

export function useAudioRecorder(onShowToast: (message: string) => void) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<number | null>(null);
  const startedAt = useRef(0);
  const elapsedMs = useRef(0);
  const generation = useRef(0);
  const active = useRef(false);
  const pending = useRef(false);
  const processing = useRef(false);

  const clearTimer = () => {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
  };
  const stopTracks = () => {
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
  };
  const cancel = () => {
    generation.current++;
    pending.current = false;
    processing.current = false;
    chunks.current = [];
    clearTimer();
    if (recorder.current && recorder.current.state !== 'inactive') {
      recorder.current.onstop = null;
      try { recorder.current.stop(); } catch { /* Track shutdown still happens below. */ }
    }
    recorder.current = null;
    stopTracks();
    startedAt.current = 0;
    elapsedMs.current = 0;
    setIsRecording(false);
    setRecordingSeconds(0);
  };

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      generation.current++;
      clearTimer();
      chunks.current = [];
      if (recorder.current && recorder.current.state !== 'inactive') {
        recorder.current.onstop = null;
        try { recorder.current.stop(); } catch { /* Stream is stopped below. */ }
      }
      stopTracks();
    };
  }, []);

  const start = async (name: (duration: string) => string, onAudio: (audio: AudioItem) => void, successMessage: string) => {
    if (pending.current || processing.current || recorder.current) return;
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      onShowToast('Voice recording is not supported in this browser.');
      return;
    }
    pending.current = true;
    const session = ++generation.current;
    try {
      const captured = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!active.current || session !== generation.current) { captured.getTracks().forEach(track => track.stop()); return; }
      stream.current = captured;
      chunks.current = [];
      elapsedMs.current = 0;
      setRecordingSeconds(0);
      const mimeType = recordingMimeType();
      const instance = new MediaRecorder(captured, mimeType ? { mimeType } : undefined);
      recorder.current = instance;
      instance.ondataavailable = event => { if (event.data?.size) chunks.current.push(event.data); };
      instance.onerror = () => { cancel(); onShowToast('Voice recording failed. Please try again.'); };
      instance.onstop = async () => {
        processing.current = true;
        const data = chunks.current;
        chunks.current = [];
        if (stream.current === captured) stopTracks();
        if (recorder.current === instance) recorder.current = null;
        if (session !== generation.current || !active.current) { processing.current = false; return; }
        const type = instance.mimeType || data[0]?.type || mimeType || '';
        const original = new Blob(data, { type });
        if (!original.size) { processing.current = false; onShowToast('No audio was recorded. Please try again.'); return; }
        if (original.size > MAX_AUDIO_FILE_SIZE) { processing.current = false; onShowToast('Audio file is too large. Maximum size is 50 MB.'); return; }
        try {
          const corrected = await correctRecordedAudio(original, elapsedMs.current);
          if (session !== generation.current || !active.current) return;
          const duration = formatAudioSeconds(elapsedMs.current / 1000);
          onAudio({ src: URL.createObjectURL(corrected), blob: corrected, mimeType: type, name: name(duration), duration });
          onShowToast(successMessage);
        } catch (error) {
          console.error('Recording duration correction failed:', error);
          onShowToast('Voice recording could not be prepared. Please try again.');
        } finally { processing.current = false; }
      };
      instance.start();
      startedAt.current = performance.now();
      setIsRecording(true);
      timer.current = window.setInterval(() => setRecordingSeconds(Math.round((performance.now() - startedAt.current) / 1000)), 250);
    } catch (error) {
      stopTracks();
      if (session === generation.current) {
        onShowToast(error instanceof DOMException && error.name === 'NotAllowedError'
          ? 'Microphone permission was denied.' : 'Voice recording could not start. Please try again.');
      }
    } finally { if (session === generation.current) pending.current = false; }
  };

  const stop = () => {
    if (recorder.current?.state !== 'recording') return;
    elapsedMs.current = performance.now() - startedAt.current;
    clearTimer();
    setRecordingSeconds(Math.round(elapsedMs.current / 1000));
    setIsRecording(false);
    try { recorder.current.stop(); } catch { cancel(); onShowToast('Voice recording could not stop. Please try again.'); }
  };

  return { isRecording, recordingSeconds, start, stop, cancel };
}

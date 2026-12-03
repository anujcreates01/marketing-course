import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  audioContentType, correctRecordedAudio, formatAudioSeconds,
  MAX_AUDIO_FILE_SIZE, recordingMimeType, validateAudioFile,
} from '../src/utils/audioMedia';

const fakeFile = (name: string, type: string, size = 1024) => ({ name, type, size }) as File;

test('recording duration formats seconds, minutes, and hours without a duration cap', () => {
  assert.equal(formatAudioSeconds(5.8), '0:06');
  assert.equal(formatAudioSeconds(65), '1:05');
  assert.equal(formatAudioSeconds(3665), '1:01:05');
  assert.equal(formatAudioSeconds(54 * 60 + 15), '54:15');
});

test('supported audio MIME types and extension fallback accept files through 50 MB', () => {
  for (const name of ['voice.webm', 'song.mp3', 'song.mpeg', 'song.mpga', 'song.m4a',
    'song.ogg', 'song.oga', 'song.opus', 'song.wav', 'song.wave', 'song.flac', 'song.aac']) {
    assert.equal(validateAudioFile(fakeFile(name, '')), null, name);
    assert.equal(validateAudioFile(fakeFile(name, 'application/octet-stream')), null, name);
  }
  assert.equal(validateAudioFile(fakeFile('recording.webm', 'audio/webm')), null);
  assert.equal(validateAudioFile(fakeFile('long.mp3', 'audio/mpeg', MAX_AUDIO_FILE_SIZE)), null);
  assert.match(validateAudioFile(fakeFile('too-large.mp3', 'audio/mpeg', MAX_AUDIO_FILE_SIZE + 1))!, /50 MB/);
  assert.match(validateAudioFile(fakeFile('not-audio.txt', 'text/plain'))!, /valid audio/);
  assert.match(validateAudioFile(fakeFile('spoofed.mp3', 'text/plain'))!, /valid audio/);
  assert.equal(audioContentType(fakeFile('song.m4a', 'application/octet-stream')), 'audio/mp4');
  assert.equal(audioContentType(fakeFile('voice.webm', 'audio/webm;codecs=opus')), 'audio/webm;codecs=opus');
});

test('MediaRecorder MIME selection uses only browser supported values', () => {
  const previous = globalThis.MediaRecorder;
  try {
    globalThis.MediaRecorder = { isTypeSupported: (type: string) => type === 'audio/ogg;codecs=opus' } as unknown as typeof MediaRecorder;
    assert.equal(recordingMimeType(), 'audio/ogg;codecs=opus');
    globalThis.MediaRecorder = { isTypeSupported: () => false } as unknown as typeof MediaRecorder;
    assert.equal(recordingMimeType(), undefined);
  } finally { globalThis.MediaRecorder = previous; }
});

test('WebM recording is given real duration metadata while retaining its MIME type', async () => {
  const previous = globalThis.FileReader;
  class TestFileReader {
    result: ArrayBuffer | null = null;
    onloadend: (() => void) | null = null;
    async readAsArrayBuffer(blob: Blob) { this.result = await blob.arrayBuffer(); this.onloadend?.(); }
  }
  globalThis.FileReader = TestFileReader as unknown as typeof FileReader;
  try {
    // Segment > Info > TimecodeScale, without a Duration element (MediaRecorder's usual shape).
    const webm = new Blob([new Uint8Array([
      0x18, 0x53, 0x80, 0x67, 0x8c,
      0x15, 0x49, 0xa9, 0x66, 0x87,
      0x2a, 0xd7, 0xb1, 0x83, 0x0f, 0x42, 0x40,
    ])], { type: 'audio/webm;codecs=opus' });
    const corrected = await correctRecordedAudio(webm, 6000);
    const bytes = new Uint8Array(await corrected.arrayBuffer());
    assert.equal(corrected.type, 'audio/webm;codecs=opus');
    assert.ok(bytes.length > webm.size);
    const durationAt = bytes.findIndex((byte, i) => byte === 0x44 && bytes[i + 1] === 0x89);
    assert.ok(durationAt > 0, 'Duration EBML element must be present');
    assert.equal(bytes[durationAt + 2], 0x88);
    assert.equal(new DataView(bytes.buffer, durationAt + 3, 8).getFloat64(0, false), 6000);
  } finally { globalThis.FileReader = previous; }
});

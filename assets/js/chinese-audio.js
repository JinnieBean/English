/* Shared syllable playback for the Chinese pages.
 *
 * Clips are decoded with Web Audio rather than <audio> because the recordings
 * differ a lot in loudness; each one gets a gain that evens it out. */
import { syllableAudioUrl, wordAudioUrl } from './chinese-pinyin-data.js';

export const PLAY_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>';

const TARGET_RMS = 0.12;
const MAX_GAIN = 12;
const MAX_CLIPS = 100; // decoded audio is large, so drop the oldest beyond this
const clips = new Map(); // url -> Promise<{ buffer, gain, from, to }>
let ctx = null;
let playing = null;
let playId = 0;

/** Seconds where the voice starts and ends. Many clips have up to 0.7 s of steady
 *  hiss around it, so each one is judged against its own quietest frames. The
 *  first difference takes out low rumble and keeps soft consonants visible. */
function voicedSpan(buffer) {
    const data = buffer.getChannelData(0);
    const FRAME = 0.02;
    const size = Math.floor(buffer.sampleRate * FRAME);
    const levels = [];
    for (let i = 1; i + size <= data.length; i += size) {
        let sum = 0;
        for (let k = i; k < i + size; k++) sum += (data[k] - data[k - 1]) ** 2;
        levels.push(Math.sqrt(sum / size));
    }
    const sorted = [...levels].sort((a, b) => a - b);
    const limit = Math.min(sorted[Math.floor(sorted.length / 10)] * 1.6, sorted[sorted.length - 1] * 0.2);
    const voiced = (_, i) => levels[i] > limit && levels[i + 1] > limit; // two in a row: not a click
    const first = levels.findIndex(voiced);
    if (first < 0) return { from: 0, to: buffer.duration };
    let last = levels.length - 1;
    while (!voiced(null, last)) last--;
    return {
        from: Math.max(0, first * FRAME - 0.04),
        to: Math.min(buffer.duration, (last + 2) * FRAME + 0.06)
    };
}

function levelGain(buffer) {
    const data = buffer.getChannelData(0);
    let peak = 0;
    for (const v of data) peak = Math.max(peak, Math.abs(v));
    if (!peak) return 1;
    // Average over the voiced part only, so silence does not skew the level
    let sum = 0;
    let n = 0;
    for (const v of data) if (Math.abs(v) > peak * 0.05) { sum += v * v; n++; }
    return Math.min(TARGET_RMS / Math.sqrt(sum / n), 0.95 / peak, MAX_GAIN);
}

function createContext() {
    // iPhones mute Web Audio when the ring switch is on silent, unless the page says it is media
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    return new AudioContext();
}

/** Without a tone, the first argument is a recorded word in hanzi. */
function clip(syllable, tone) {
    const url = tone ? syllableAudioUrl(syllable, tone) : wordAudioUrl(syllable);
    if (!clips.has(url)) {
        ctx ??= createContext();
        const loading = fetch(url)
            .then(res => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.arrayBuffer();
            })
            .then(bytes => ctx.decodeAudioData(bytes))
            .then(buffer => ({ buffer, gain: levelGain(buffer), ...voicedSpan(buffer) }));
        loading.catch(() => clips.delete(url)); // let the next click retry
        clips.set(url, loading);
        if (clips.size > MAX_CLIPS) clips.delete(clips.keys().next().value);
    }
    return clips.get(url);
}
/** Start loading a clip so the first click plays at once. */
export function preload(syllable, tone) {
    clip(syllable, tone).catch(() => { /* reported when it is played */ });
}
export function clearClips() { clips.clear(); }

export function stopAudio() {
    playId++; // also cancels a clip that is still loading
    playing?.forEach(source => source.stop());
    playing = null;
    document.querySelectorAll('.is-playing').forEach(b => b.classList.remove('is-playing'));
}
/** Play one clip, marking btn while it sounds. Resolves false if it failed. */
export function play(syllable, tone, btn) { return playWord([[syllable, tone]], btn); }

/** Same for several syllables back to back, without the silence between clips. */
export async function playWord(syllables, btn) {
    stopAudio();
    const id = playId;
    btn?.classList.add('is-playing');
    try {
        const loading = Promise.all(syllables.map(([syllable, tone]) => clip(syllable, tone)));
        await ctx.resume(); // browsers keep it suspended until a click or key
        const loaded = await loading;
        if (id !== playId) return true; // another clip took over
        let at = ctx.currentTime;
        playing = loaded.map(({ buffer, gain, from, to }) => {
            const source = ctx.createBufferSource();
            const level = ctx.createGain();
            source.buffer = buffer;
            level.gain.value = gain;
            source.connect(level).connect(ctx.destination);
            if (loaded.length === 1) source.start();
            else {
                const end = at + to - from;
                level.gain.setValueAtTime(0, at); // short fades, so the cuts do not click
                level.gain.linearRampToValueAtTime(gain, at + 0.015);
                level.gain.setValueAtTime(gain, end - 0.03);
                level.gain.linearRampToValueAtTime(0, end);
                source.start(at, from, to - from);
                at = end;
            }
            return source;
        });
        playing[playing.length - 1].onended = () => { if (id === playId) stopAudio(); };
        return true;
    } catch {
        if (id !== playId) return true;
        btn?.classList.remove('is-playing');
        return false;
    }
}

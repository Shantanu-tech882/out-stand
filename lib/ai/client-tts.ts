"use client";

import { formatTextForSpeech } from "./tts-sanitizer";

export type TTSPlaybackState = "idle" | "loading" | "playing" | "paused";
export type TTSPlaybackRate = 1 | 1.25 | 1.5;
export type TTSSource = "cloud" | "browser" | null;

export interface TTSSnapshot {
  activeKey: string | null;
  state: TTSPlaybackState;
  rate: TTSPlaybackRate;
  source: TTSSource;
  truncated: boolean;
}

type Listener = (snapshot: TTSSnapshot) => void;

const MAX_CACHE_ENTRIES = 20;
const PLAYBACK_RATES: readonly TTSPlaybackRate[] = [1, 1.25, 1.5];

/**
 * Lightweight browser audio manager for AI Tutor "Listen" narration.
 * - LRU-caches up to 20 blob URLs so replays cost 0 API calls.
 * - Enforces single-active playback across the thread.
 * - Preserves Safari/mobile playback gesture compatibility with a single HTMLAudioElement.
 * - Seamlessly falls back to window.speechSynthesis if /api/ai/tts returns 429/503 or fails.
 */
export class TutorTtsManager {
  private cache = new Map<string, { url: string; truncated: boolean }>();
  private audioEl: HTMLAudioElement | null = null;
  private activeKey: string | null = null;
  private state: TTSPlaybackState = "idle";
  private rate: TTSPlaybackRate = 1;
  private source: TTSSource = null;
  private truncated = false;
  private requestSeq = 0;
  private abortController: AbortController | null = null;
  private listeners = new Set<Listener>();
  private activeUtterance: SpeechSynthesisUtterance | null = null;

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): TTSSnapshot {
    return {
      activeKey: this.activeKey,
      state: this.state,
      rate: this.rate,
      source: this.source,
      truncated: this.truncated,
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  private ensureAudioElement(): HTMLAudioElement | null {
    if (typeof window === "undefined" || typeof Audio === "undefined") {
      return null;
    }
    if (!this.audioEl) {
      const el = new Audio();
      el.preload = "auto";
      el.addEventListener("ended", () => {
        if (this.source === "cloud") {
          this.activeKey = null;
          this.state = "idle";
          this.source = null;
          this.truncated = false;
          this.emit();
        }
      });
      el.addEventListener("pause", () => {
        if (this.source === "cloud" && this.state === "playing" && !el.ended) {
          this.state = "paused";
          this.emit();
        }
      });
      el.addEventListener("play", () => {
        if (this.source === "cloud" && this.activeKey) {
          this.state = "playing";
          this.emit();
        }
      });
      el.addEventListener("error", () => {
        if (this.source === "cloud" && this.activeKey) {
          this.activeKey = null;
          this.state = "idle";
          this.source = null;
          this.truncated = false;
          this.emit();
        }
      });
      this.audioEl = el;
    }
    return this.audioEl;
  }

  private cacheBlobUrl(key: string, url: string, truncated: boolean): void {
    if (this.cache.has(key)) {
      const prev = this.cache.get(key)!;
      if (prev.url !== url) {
        URL.revokeObjectURL(prev.url);
      }
      this.cache.delete(key);
    }
    this.cache.set(key, { url, truncated });

    // LRU eviction beyond MAX_CACHE_ENTRIES
    while (this.cache.size > MAX_CACHE_ENTRIES) {
      const oldestKey = this.cache.keys().next().value;
      if (!oldestKey) break;
      const oldest = this.cache.get(oldestKey);
      if (oldest) {
        URL.revokeObjectURL(oldest.url);
      }
      this.cache.delete(oldestKey);
    }
  }

  private getCached(key: string): { url: string; truncated: boolean } | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    // Refresh recency order in Map
    this.cache.delete(key);
    this.cache.set(key, entry);
    return entry;
  }

  private playCloudUrl(key: string, url: string, truncated: boolean, seq: number): void {
    const audio = this.ensureAudioElement();
    if (!audio || seq !== this.requestSeq) return;

    this.source = "cloud";
    this.activeKey = key;
    this.truncated = truncated;
    this.state = "playing";
    audio.src = url;
    audio.playbackRate = this.rate;
    this.emit();

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        if (seq !== this.requestSeq) return;
        this.stop();
      });
    }
  }

  private playBrowserFallback(key: string, rawText: string, seq: number): void {
    if (
      typeof window === "undefined" ||
      !("speechSynthesis" in window) ||
      typeof SpeechSynthesisUtterance === "undefined"
    ) {
      if (seq === this.requestSeq) {
        this.stop();
      }
      return;
    }

    const sanitized = formatTextForSpeech(rawText);
    if (!sanitized.text || seq !== this.requestSeq) {
      if (seq === this.requestSeq) this.stop();
      return;
    }

    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cancel errors on unsupported browsers
    }

    const utterance = new SpeechSynthesisUtterance(sanitized.text);
    utterance.rate = this.rate;
    utterance.onstart = () => {
      if (seq !== this.requestSeq) return;
      this.state = "playing";
      this.emit();
    };
    utterance.onpause = () => {
      if (seq !== this.requestSeq) return;
      this.state = "paused";
      this.emit();
    };
    utterance.onresume = () => {
      if (seq !== this.requestSeq) return;
      this.state = "playing";
      this.emit();
    };
    utterance.onend = () => {
      if (seq !== this.requestSeq) return;
      this.activeUtterance = null;
      this.activeKey = null;
      this.state = "idle";
      this.source = null;
      this.truncated = false;
      this.emit();
    };
    utterance.onerror = () => {
      if (seq !== this.requestSeq) return;
      this.activeUtterance = null;
      this.activeKey = null;
      this.state = "idle";
      this.source = null;
      this.truncated = false;
      this.emit();
    };

    this.activeUtterance = utterance;
    this.activeKey = key;
    this.source = "browser";
    this.truncated = sanitized.truncated;
    this.state = "playing";
    this.emit();

    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      this.stop();
    }
  }

  async togglePlayPause(key: string, rawText: string): Promise<void> {
    // Pause or resume when clicking the already-active message
    if (this.activeKey === key) {
      if (this.state === "playing") {
        this.pause();
        return;
      }
      if (this.state === "paused") {
        this.resume();
        return;
      }
      if (this.state === "loading") {
        this.stop();
        return;
      }
    }

    // Stop any previous message cleanly before starting the new one
    this.stop();
    const seq = ++this.requestSeq;

    // Replay instantly from in-memory blob cache (0 API calls)
    const cached = this.getCached(key);
    if (cached) {
      this.playCloudUrl(key, cached.url, cached.truncated, seq);
      return;
    }

    // Prime audio element inside the direct user click gesture for Safari/mobile compatibility
    this.ensureAudioElement();

    this.activeKey = key;
    this.state = "loading";
    this.source = null;
    this.truncated = false;
    this.emit();

    const controller = new AbortController();
    this.abortController = controller;

    try {
      const res = await fetch("/api/ai/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: rawText }),
        signal: controller.signal,
      });

      if (seq !== this.requestSeq || controller.signal.aborted) {
        return;
      }

      if (!res.ok) {
        // Automatic browser speechSynthesis fallback on 429, 503, or upstream error
        this.playBrowserFallback(key, rawText, seq);
        return;
      }

      const blob = await res.blob();
      if (seq !== this.requestSeq || controller.signal.aborted) {
        return;
      }
      if (!blob || blob.size === 0) {
        this.playBrowserFallback(key, rawText, seq);
        return;
      }

      const truncated = res.headers.get("X-TTS-Truncated") === "true";
      const objectUrl = URL.createObjectURL(blob);
      this.cacheBlobUrl(key, objectUrl, truncated);
      this.playCloudUrl(key, objectUrl, truncated, seq);
    } catch (err: unknown) {
      if (
        seq !== this.requestSeq ||
        controller.signal.aborted ||
        (err instanceof DOMException && err.name === "AbortError")
      ) {
        return;
      }
      this.playBrowserFallback(key, rawText, seq);
    } finally {
      if (this.abortController === controller) {
        this.abortController = null;
      }
    }
  }

  pause(): void {
    if (this.state !== "playing") return;
    if (this.source === "cloud" && this.audioEl) {
      this.audioEl.pause();
      this.state = "paused";
      this.emit();
    } else if (this.source === "browser" && typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.pause();
      } catch {
        // Ignore
      }
      this.state = "paused";
      this.emit();
    }
  }

  resume(): void {
    if (this.state !== "paused") return;
    if (this.source === "cloud" && this.audioEl) {
      this.audioEl.playbackRate = this.rate;
      this.state = "playing";
      this.emit();
      const p = this.audioEl.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => this.stop());
      }
    } else if (this.source === "browser" && typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.resume();
      } catch {
        // Ignore
      }
      this.state = "playing";
      this.emit();
    }
  }

  cycleSpeed(): TTSPlaybackRate {
    const idx = PLAYBACK_RATES.indexOf(this.rate);
    const next = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
    this.rate = next;
    if (this.audioEl) {
      this.audioEl.playbackRate = next;
    }
    if (this.activeUtterance) {
      this.activeUtterance.rate = next;
    }
    this.emit();
    return next;
  }

  stop(): void {
    this.requestSeq += 1;
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
      } catch {
        // Ignore
      }
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    this.activeUtterance = null;
    const hadState = this.activeKey !== null || this.state !== "idle" || this.source !== null;
    this.activeKey = null;
    this.state = "idle";
    this.source = null;
    this.truncated = false;
    if (hadState) {
      this.emit();
    }
  }

  dispose(): void {
    this.stop();
    for (const entry of this.cache.values()) {
      URL.revokeObjectURL(entry.url);
    }
    this.cache.clear();
    if (this.audioEl) {
      this.audioEl.src = "";
      this.audioEl = null;
    }
  }
}

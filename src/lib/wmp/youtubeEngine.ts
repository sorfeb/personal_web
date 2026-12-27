/**
 * Framework-agnostic wrapper around the YouTube IFrame Player API, so the WMP
 * player can drive YouTube as a headless audio backend. It exposes the same
 * imperative surface as an HTMLAudioElement (load / play / pause / seek /
 * volume) plus a set of callbacks, letting `useWMPPlayer` treat YouTube exactly
 * like the `<audio>` element it already manages.
 *
 * There is one YouTube player for the whole visit. Making it takes seconds and
 * loading a song into it well under one, so it is made early (`warmYouTube`) and
 * never thrown away. An engine takes hold of it by loading a song, and from then
 * on only that engine hears from it or can work it.
 *
 * It lives in a hidden container appended to <body>. YouTube refuses to play
 * when the player is `display: none`, so the container is positioned offscreen
 * (present in the DOM, visually gone) rather than hidden outright.
 *
 * Only the slice of the IFrame API we use is typed below, which avoids taking
 * on a `@types/youtube` dependency.
 */

interface YTPlayerVars {
  autoplay?: 0 | 1;
  controls?: 0 | 1;
  disablekb?: 0 | 1;
  modestbranding?: 0 | 1;
  rel?: 0 | 1;
  playsinline?: 0 | 1;
  iv_load_policy?: 1 | 3;
  origin?: string;
}

interface YTPlayerEvent {
  target: YTPlayer;
  data: number;
}

interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume(volume: number): void;
  loadVideoById(videoId: string): void;
  cueVideoById(videoId: string, startSeconds?: number): void;
  getCurrentTime(): number;
  getDuration(): number;
}

interface YTNamespace {
  Player: new (
    el: HTMLElement | string,
    opts: {
      width?: string | number;
      height?: string | number;
      videoId?: string;
      playerVars?: YTPlayerVars;
      events?: {
        onReady?: (event: YTPlayerEvent) => void;
        onStateChange?: (event: YTPlayerEvent) => void;
        onError?: (event: YTPlayerEvent) => void;
      };
    },
  ) => YTPlayer;
  PlayerState: {
    UNSTARTED: -1;
    ENDED: 0;
    PLAYING: 1;
    PAUSED: 2;
    BUFFERING: 3;
    CUED: 5;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const IFRAME_API_SRC = 'https://www.youtube.com/iframe_api';

/** Progress poll cadence while playing (ms). Matches WMP's ~1/sec LCD needs. */
const POLL_INTERVAL_MS = 250;

/**
 * How long a song may take to start before it counts as dead. Longer than a slow
 * connection needs, shorter than a listener waits.
 */
const START_TIMEOUT_MS = 12_000;

let apiPromise: Promise<YTNamespace> | null = null;

/**
 * Load the IFrame API exactly once. Chains any pre-existing
 * `onYouTubeIframeAPIReady` so we don't clobber another consumer.
 */
function loadIframeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);

  apiPromise ??= new Promise<YTNamespace>((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (window.YT) resolve(window.YT);
    };

    const tag = document.createElement('script');
    tag.src = IFRAME_API_SRC;
    tag.onerror = () => {
      // Forgotten, so that the next song asks again.
      apiPromise = null;
      tag.remove();
      reject(new Error('Failed to load the YouTube player'));
    };
    document.head.appendChild(tag);
  });

  return apiPromise;
}

let playerPromise: Promise<YTPlayer> | null = null;
/** Who the player works for. */
let holder: YouTubeEngine | null = null;

function createContainer(): HTMLDivElement {
  const container = document.createElement('div');
  Object.assign(container.style, {
    position: 'fixed',
    left: '-10000px',
    top: '0px',
    width: '200px',
    height: '200px',
    opacity: '0',
    pointerEvents: 'none',
  } satisfies Partial<CSSStyleDeclaration>);
  // Out of the tab order too: focus would vanish into a player nobody can see.
  container.inert = true;
  document.body.appendChild(container);
  return container;
}

async function createPlayer(): Promise<YTPlayer> {
  const YT = await loadIframeApi();
  // YT replaces the passed element with the iframe, so mount on a child.
  const mount = document.createElement('div');
  createContainer().appendChild(mount);

  return new Promise((resolve) => {
    new YT.Player(mount, {
      width: 200,
      height: 200,
      playerVars: {
        autoplay: 0,
        controls: 0,
        disablekb: 1,
        modestbranding: 1,
        rel: 0,
        playsinline: 1,
        iv_load_policy: 3,
        origin: window.location.origin,
      },
      events: {
        onReady: ({ target }) => resolve(target),
        onStateChange: ({ data }) => holder?.handleStateChange(data),
        onError: () => holder?.handleError(),
      },
    });
  });
}

function getPlayer(): Promise<YTPlayer> {
  playerPromise ??= createPlayer().catch((error: unknown) => {
    playerPromise = null;
    throw error;
  });
  return playerPromise;
}

/** Get the player ready before anyone presses Play. Failing is fine: Play tries again. */
export const warmYouTube = (): void => {
  void getPlayer().catch(() => {});
};

export interface YouTubeEngineCallbacks {
  /** Fired ~4x/sec while playing with the current position in seconds. */
  onTime?: (seconds: number) => void;
  /** Fired once per track when the duration becomes known. */
  onDuration?: (seconds: number) => void;
  /** Fired when the video reaches its end. */
  onEnded?: () => void;
  /** Waiting for sound (true) / playing or at rest (false). */
  onLoadingChange?: (loading: boolean) => void;
  /** The song will not play: gone, blocked by its owner, or out of reach. */
  onFailed?: () => void;
}

/** What one media player does with YouTube. */
export class YouTubeEngine {
  /** Set while this engine holds the player and that is ready. */
  private player: YTPlayer | null = null;
  private videoId: string | null = null;
  private wantsPlay = false;
  /** Loaded, never played. */
  private isCued = false;
  /** YouTube has already refused this one. */
  private isRefused = false;
  private volume = 100;
  private lastDuration = 0;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private startTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly callbacks: YouTubeEngineCallbacks) {}

  handleStateChange(state: number): void {
    switch (state) {
      case 1: // PLAYING
        this.isCued = false;
        this.stopWaiting();
        this.callbacks.onLoadingChange?.(false);
        this.emitDuration();
        this.startPolling();
        break;
      case 2: // PAUSED
        this.stopPolling();
        break;
      case 0: // ENDED
        this.stopPolling();
        this.callbacks.onEnded?.();
        break;
      case 3: // BUFFERING
        if (this.wantsPlay) this.callbacks.onLoadingChange?.(true);
        break;
      case 5: // CUED
        this.emitDuration();
        break;
      default:
        break;
    }
  }

  handleError(): void {
    // Only cued, it is nobody's concern until someone presses Play.
    this.isRefused = true;
    if (this.wantsPlay) this.fail();
  }

  private fail() {
    this.stopPolling();
    this.stopWaiting();
    this.wantsPlay = false;
    // Pressing Play again is a new attempt, with its own time limit.
    this.isCued = true;
    this.callbacks.onLoadingChange?.(false);
    this.callbacks.onFailed?.();
  }

  private waitForStart() {
    this.stopWaiting();
    this.callbacks.onLoadingChange?.(true);
    this.startTimer = setTimeout(() => this.fail(), START_TIMEOUT_MS);
  }

  private stopWaiting() {
    if (this.startTimer !== null) clearTimeout(this.startTimer);
    this.startTimer = null;
  }

  private emitDuration() {
    const duration = this.player?.getDuration();
    if (duration && duration !== this.lastDuration) {
      this.lastDuration = duration;
      this.callbacks.onDuration?.(duration);
    }
  }

  private startPolling() {
    if (this.pollTimer !== null) return;
    this.pollTimer = setInterval(() => {
      if (!this.player) return;
      this.callbacks.onTime?.(this.player.getCurrentTime());
      this.emitDuration();
    }, POLL_INTERVAL_MS);
  }

  private stopPolling() {
    if (this.pollTimer !== null) clearInterval(this.pollTimer);
    this.pollTimer = null;
  }

  /** Cue or play a video. Safe to call before the player is ready. */
  load(videoId: string, { autoplay }: { autoplay: boolean }): void {
    if (holder !== this) holder?.letGo();
    // oxlint-disable-next-line typescript/no-this-alias -- there is one player, and this says whose it is
    holder = this;
    this.stopPolling();
    this.videoId = videoId;
    this.wantsPlay = autoplay;
    this.isRefused = false;
    this.lastDuration = 0;

    if (this.player) {
      this.start(this.player);
      return;
    }
    if (autoplay) this.callbacks.onLoadingChange?.(true);
    getPlayer().then(
      (player) => {
        // Another song may have been picked meanwhile, or another engine come first.
        if (holder !== this || this.player) return;
        this.player = player;
        this.start(player);
      },
      () => {
        if (holder === this && this.wantsPlay) this.fail();
      },
    );
  }

  private start(player: YTPlayer) {
    if (!this.videoId) return;
    player.setVolume(this.volume);
    this.isCued = !this.wantsPlay;
    if (this.wantsPlay) {
      // Counted from here, so that a slow first load of YouTube itself is not held against the song.
      this.waitForStart();
      player.loadVideoById(this.videoId);
    } else {
      this.stopWaiting();
      this.callbacks.onLoadingChange?.(false);
      player.cueVideoById(this.videoId);
    }
  }

  play(): void {
    if (holder !== this) return;
    this.wantsPlay = true;
    if (!this.player) {
      this.callbacks.onLoadingChange?.(true);
      return;
    }
    if (this.isRefused) return this.fail();
    if (this.isCued) this.waitForStart();
    this.player.playVideo();
  }

  pause(): void {
    if (holder !== this) return;
    this.wantsPlay = false;
    this.stopWaiting();
    this.callbacks.onLoadingChange?.(false);
    this.player?.pauseVideo();
  }

  /** Pause and rewind to the start (WMP "stop"). */
  stop(): void {
    if (holder !== this) return;
    this.pause();
    this.stopPolling();
    this.player?.seekTo(0, true);
  }

  seek(seconds: number): void {
    if (holder !== this || !this.player) return;
    // seekTo() starts a video that has not played yet. Cue it from there instead.
    if (this.isCued && this.videoId) this.player.cueVideoById(this.videoId, seconds);
    else this.player.seekTo(seconds, true);
  }

  /** @param volume 0-100 (YouTube's native range). */
  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(100, Math.round(volume)));
    if (holder === this) this.player?.setVolume(this.volume);
  }

  /** Another engine takes the player, or this one is done with it. */
  letGo(): void {
    this.pause();
    this.stopPolling();
    this.player = null;
    if (holder === this) holder = null;
  }
}

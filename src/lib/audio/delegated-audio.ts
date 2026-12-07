import { SFX_CHANGE_EVENT, getStoredSfxPreference } from "$lib/audio/sfx";
import {
  AUDIO_VOLUME_CHANGE_EVENT,
  applyAudioVolume,
  getAudioVolume,
} from "$lib/audio/volume";

const RING_LENGTH = 2 * Math.PI * 10;
const SVG_NS = "http://www.w3.org/2000/svg";

const SPEAKER_MARKUP =
  '<path d="M11 6 7 9.5H4v5h3L11 18V6Z" fill="currentColor" stroke="none"/><path d="M15.2 9.2a4.2 4.2 0 0 1 0 5.6M18.2 7a7 7 0 0 1 0 10"/>';
const PAUSE_MARKUP =
  '<rect x="7" y="6.5" width="3.25" height="11" rx="1" fill="currentColor" stroke="none"/><rect x="13.75" y="6.5" width="3.25" height="11" rx="1" fill="currentColor" stroke="none"/>';

let activeButton: HTMLButtonElement | null = null;
let activeAudio: HTMLAudioElement | null = null;
let activeRingSvg: SVGSVGElement | null = null;
let activeProgressCircle: SVGCircleElement | null = null;
let animationFrame = 0;
let listenersBound = false;

function stopActive(): void {
  if (animationFrame) {
    cancelAnimationFrame(animationFrame);
    animationFrame = 0;
  }

  if (activeAudio) {
    activeAudio.pause();
    activeAudio.onended = null;
    activeAudio.onerror = null;
    activeAudio.currentTime = 0;
    activeAudio = null;
  }

  if (activeRingSvg) {
    activeRingSvg.remove();
    activeRingSvg = null;
  }
  activeProgressCircle = null;

  if (activeButton) {
    activeButton.classList.remove("playing");
    const labelText = activeButton.dataset.al ?? "";
    if (labelText) {
      activeButton.setAttribute("aria-label", `Play: ${labelText}`);
    }
    const iconSvg = activeButton.querySelector("svg.ab-ico");
    if (iconSvg) {
      iconSvg.innerHTML = SPEAKER_MARKUP;
    }
    activeButton = null;
  }
}

function attachProgressRing(button: HTMLButtonElement): SVGCircleElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "ab-ring");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");

  const track = document.createElementNS(SVG_NS, "circle");
  track.setAttribute("class", "fill-none stroke-current opacity-20");
  track.setAttribute("cx", "12");
  track.setAttribute("cy", "12");
  track.setAttribute("r", "10");
  track.setAttribute("stroke-width", "1.75");

  const progress = document.createElementNS(SVG_NS, "circle");
  progress.setAttribute("class", "fill-none stroke-current");
  progress.setAttribute("cx", "12");
  progress.setAttribute("cy", "12");
  progress.setAttribute("r", "10");
  progress.setAttribute("stroke-width", "1.75");
  progress.setAttribute("stroke-linecap", "round");
  progress.setAttribute("transform", "rotate(-90 12 12)");
  progress.setAttribute("stroke-dasharray", String(RING_LENGTH));
  progress.setAttribute("stroke-dashoffset", String(RING_LENGTH));

  svg.append(track, progress);
  button.prepend(svg);
  activeRingSvg = svg;
  activeProgressCircle = progress;
  return progress;
}

function trackProgress(audio: HTMLAudioElement, button: HTMLButtonElement): void {
  const tick = (): void => {
    if (activeAudio !== audio || activeButton !== button) return;
    const { duration, currentTime } = audio;
    if (Number.isFinite(duration) && duration > 0 && activeProgressCircle) {
      const ratio = Math.min(1, Math.max(0, currentTime / duration));
      activeProgressCircle.setAttribute(
        "stroke-dashoffset",
        String(RING_LENGTH * (1 - ratio)),
      );
    }
    animationFrame = requestAnimationFrame(tick);
  };
  animationFrame = requestAnimationFrame(tick);
}

function bindGlobalListeners(): void {
  if (listenersBound) return;
  listenersBound = true;

  window.addEventListener(SFX_CHANGE_EVENT, () => {
    if (getStoredSfxPreference() === "off") stopActive();
  });

  window.addEventListener(AUDIO_VOLUME_CHANGE_EVENT, () => {
    if (activeAudio) applyAudioVolume(activeAudio);
  });

  window.addEventListener("pagehide", stopActive);
}

export function toggleDelegatedAudio(button: HTMLButtonElement): void {
  bindGlobalListeners();

  if (activeButton === button) {
    stopActive();
    return;
  }

  if (getStoredSfxPreference() === "off") return;

  const src = button.dataset.as;
  if (!src) return;

  stopActive();

  const labelText =
    button.dataset.al ??
    button.getAttribute("aria-label")?.replace(/^(?:Play|Stop):\s*/, "") ??
    "";
  button.dataset.al = labelText;

  activeButton = button;
  button.classList.add("playing");
  if (labelText) {
    button.setAttribute("aria-label", `Stop: ${labelText}`);
  }

  const iconSvg = button.querySelector("svg.ab-ico");
  if (iconSvg) {
    iconSvg.innerHTML = PAUSE_MARKUP;
  }

  attachProgressRing(button);

  const audio = new Audio(src);
  audio.preload = "auto";
  audio.volume = getAudioVolume();
  activeAudio = audio;

  audio.onended = () => {
    if (activeAudio === audio) stopActive();
  };
  audio.onerror = () => {
    if (activeAudio === audio) stopActive();
  };

  void audio
    .play()
    .then(() => {
      if (activeAudio === audio) {
        trackProgress(audio, button);
      }
    })
    .catch((error: unknown) => {
      if (activeAudio !== audio) return;
      const isAbortError =
        error instanceof DOMException
          ? error.name === "AbortError"
          : typeof error === "object" && error !== null && "name" in error
            ? (error as { name: unknown }).name === "AbortError"
            : false;
      if (!isAbortError) stopActive();
    });
}

/* Riffpop guest application. See README.md. */
import { React, jsxRuntime } from "./runtime.js";

const cueNames = ["correct", "pass", "tick", "end"];

let audioContext;

const decodedAudio = new Map();

const loadingAudio = new Map();

let activeAudio;

let audioGeneration = 0;

let lastPreviewAt = -1 / 0;

function stopSound() {
  if ((audioGeneration++, !!activeAudio)) {
    try {
      activeAudio.stop();
    } catch {}
    (activeAudio.disconnect(), (activeAudio = void 0));
  }
}

function unlockSound() {
  try {
    const o = audioContext ?? (audioContext = new AudioContext()),
      m = o.state === "running" ? Promise.resolve() : o.resume().catch(() => {});
    for (const b of cueNames) {
      if (decodedAudio.has(b) || loadingAudio.has(b)) continue;
      const r = fetch("/riffpop/fx/" + b + ".wav", {credentials: "omit"})
        .then((j) => {
          if (!j.ok) throw Error("Unavailable");
          return j.arrayBuffer();
        })
        .then((j) => o.decodeAudioData(j))
        .then((j) => {
          decodedAudio.set(b, j);
        })
        .catch(() => {})
        .finally(() => loadingAudio.delete(b));
      loadingAudio.set(b, r);
    }
    return m;
  } catch {}
}

function playCue(cue, mixer) {
  stopSound();
  const buffer = decodedAudio.get(cue);
  if (
    !mixer[cue] ||
    !mixer.volume ||
    !buffer ||
    !audioContext ||
    audioContext.state !== "running" ||
    document.hidden
  )
    return false;
  try {
    const gain = audioContext.createGain();
    ((gain.gain.value = mixer.volume / 100), gain.connect(audioContext.destination));
    const source = audioContext.createBufferSource();
    return (
      (source.buffer = buffer),
      source.connect(gain),
      (source.onended = () => {
        (source.disconnect(), gain.disconnect(), activeAudio === source && (activeAudio = void 0));
      }),
      (activeAudio = source),
      source.start(),
      true
    );
  } catch {
    return (stopSound(), false);
  }
}

async function previewCue(cue, mixer) {
  const now = performance.now();
  if (now - lastPreviewAt < 140 || document.hidden || !mixer.volume || !mixer[cue]) return;
  ((lastPreviewAt = now), stopSound());
  const generation = audioGeneration,
    unlocked = unlockSound();
  if (
    (await Promise.race([
      Promise.all([unlocked, loadingAudio.get(cue)]),
      new Promise((A) => setTimeout(A, 1200)),
    ]),
    !(generation !== audioGeneration || document.hidden))
  )
    return playCue(cue, mixer);
}

const cueLabels = {
  correct: "Correct",
  pass: "Pass",
  tick: "Countdown",
  end: "Round end",
};

function SoundSettings({ enabled: enabled, enable: enable, settings: settings, save: save }) {
  const [previewFailed, setPreviewFailed] = React.useState(false);
  function update(B) {
    (stopSound(),
      setPreviewFailed(false),
      save({
        ...settings,
        ...B,
      }));
  }
  return jsxRuntime.jsxs("section", {
    className: "mixer",
    "aria-label": "Sound settings",
    children: [
      jsxRuntime.jsxs("button", {
        className: "sound-master",
        "aria-expanded": enabled,
        "aria-pressed": enabled,
        onClick: () => {
          (stopSound(), setPreviewFailed(false), enabled || unlockSound(), enable(!enabled));
        },
        children: [
          jsxRuntime.jsxs("span", {
            children: ["Sound effects · ", enabled ? "On" : "Off"],
          }),
          jsxRuntime.jsx("i", {
            "aria-hidden": "true",
          }),
        ],
      }),
      enabled &&
        jsxRuntime.jsxs("div", {
          className: "sound-bank",
          children: [
            jsxRuntime.jsxs("label", {
              htmlFor: "volume",
              children: [
                "Volume ",
                jsxRuntime.jsxs("output", {
                  htmlFor: "volume",
                  children: [settings.volume, "%"],
                }),
              ],
            }),
            jsxRuntime.jsx("input", {
              id: "volume",
              type: "range",
              "aria-label": "Master volume",
              "aria-valuetext": settings.volume + "%",
              min: "0",
              max: "100",
              step: "1",
              value: settings.volume,
              onChange: (B) =>
                update({
                  volume: B.currentTarget.valueAsNumber,
                }),
            }),
            cueNames.map((B) =>
              jsxRuntime.jsxs(
                "div",
                {
                  className: "cue",
                  children: [
                    jsxRuntime.jsxs("button", {
                      "aria-label": cueLabels[B],
                      "aria-pressed": settings[B],
                      onClick: () =>
                        update({
                          [B]: !settings[B],
                        }),
                      children: [
                        cueLabels[B],
                        jsxRuntime.jsx("span", {
                          "aria-hidden": "true",
                          children: settings[B] ? "On" : "Off",
                        }),
                      ],
                    }),
                    jsxRuntime.jsxs("button", {
                      "aria-label": "Preview " + cueLabels[B],
                      disabled: !settings.volume || !settings[B],
                      onClick: async () => {
                        const Q = await previewCue(B, settings);
                        Q !== void 0 && setPreviewFailed(!Q);
                      },
                      children: [
                        jsxRuntime.jsx("svg", {
                          viewBox: "0 0 14 16",
                          width: "11",
                          height: "13",
                          "aria-hidden": "true",
                          children: jsxRuntime.jsx("path", {
                            fill: "currentColor",
                            d: "M1 1L13 8 1 15Z",
                          }),
                        }),
                        "Play",
                      ],
                    }),
                  ],
                },
                B,
              ),
            ),
            previewFailed &&
              jsxRuntime.jsx("p", {
                role: "status",
                children: "Audio unavailable. Check sound permissions and try again.",
              }),
          ],
        }),
    ],
  });
}
export {
  cueNames,
  audioContext,
  decodedAudio,
  loadingAudio,
  activeAudio,
  audioGeneration,
  lastPreviewAt,
  stopSound,
  unlockSound,
  playCue,
  previewCue,
  cueLabels,
  SoundSettings,
};

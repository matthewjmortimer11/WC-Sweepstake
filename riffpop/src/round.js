/* Riffpop guest application. See README.md. */
import { React, jsxRuntime } from "./runtime.js";
import { orderCards, advanceSeen } from "./order.js";
import { stopSound, playCue, unlockSound } from "./sound.js";
import { SIGNAL_TIMEOUT_MS, createTiltDetector, screenPitch, REFRACTORY_MS } from "./motion.js";

function FitWord({ text: text }) {
  const m = React.useRef(null);
  return (
    React.useLayoutEffect(() => {
      const b = m.current,
        r = b.firstElementChild,
        j = () => {
          r.style.overflowWrap = /\S{23}/u.test(text) ? "anywhere" : "normal";
          // WebKit rounds fractional scroll widths up and client widths down
          // at zoom. A one-pixel difference alone must not reject every size.
          const maxWidth = b.clientWidth + (b.getBoundingClientRect().width === b.clientWidth ? 0 : 1);
          let H = 2,
            B = Math.floor(Math.min(250, b.clientHeight * 0.92));
          for (; B - H > 1; ) {
            const Q = Math.floor((B + H) / 2);
            ((r.style.fontSize = Q + "px"),
              r.scrollHeight > b.clientHeight || r.scrollWidth > maxWidth ? (B = Q) : (H = Q));
          }
          r.style.fontSize = H + "px";
        };
      j();
      const A = new ResizeObserver(j);
      return (A.observe(b), document.fonts.ready.then(j), () => A.disconnect());
    }, [text]),
    jsxRuntime.jsx("div", {
      ref: m,
      className: "rp-word",
      children: jsxRuntime.jsx("div", {
        children: text,
      }),
    })
  );
}

function Round({
  cards: cards,
  seen: seen,
  seconds: seconds,
  sound: sound,
  threshold: threshold,
  reverse: reverse,
  onDone: onDone,
  onExit: onExit,
  score: score,
}) {
  var al;
  const [order, setOrder] = React.useState(() => orderCards(cards, seen)),
    [answers, setAnswers] = React.useState([]),
    answersRef = React.useRef([]),
    exposedRef = React.useRef([]),
    [phase, setPhase] = React.useState("ready"),
    phaseRef = React.useRef("ready"),
    remainingMs = React.useRef(seconds * 1e3),
    deadline = React.useRef(0),
    markedAt = React.useRef(-1 / 0),
    [secondsLeft, setSecondsLeft] = React.useState(seconds),
    [countdown, setCountdown] = React.useState(3),
    [tiltEnabled, setTiltEnabled] = React.useState(false),
    [motionStatus, setMotionStatus] = React.useState("Touch only"),
    [permissionWarning, setPermissionWarning] = React.useState(""),
    permissionRequest = React.useRef(0),
    calibrated = React.useRef(false),
    lastSignal = React.useRef(-1 / 0),
    landscapeRef = React.useRef(innerWidth > innerHeight),
    [landscape, setLandscape] = React.useState(landscapeRef.current),
    transition = (V) => {
      (V === "calibrate" && stopSound(), (phaseRef.current = V), setPhase(V));
    },
    finish = () => {
      if (phaseRef.current === "end") return;
      const V = phaseRef.current === "play";
      (sound && V ? playCue("end", sound) : stopSound(),
        transition("end"),
        onDone(answersRef.current, advanceSeen(cards, seen, exposedRef.current), V));
    },
    pause = () => {
      (stopSound(),
        phaseRef.current === "play" &&
          (remainingMs.current = Math.max(0, deadline.current - performance.now())),
        (phaseRef.current === "play" ||
          phaseRef.current === "count" ||
          phaseRef.current === "calibrate") &&
          transition("pause"));
    },
    begin = (V) => {
      var lt, $;
      (permissionRequest.current++,
        stopSound(),
        sound && unlockSound(),
        (calibrated.current = false),
        (lastSignal.current = -1 / 0),
        setTiltEnabled(V),
        setMotionStatus(V ? "Hold upright" : "Touch only"),
        transition(V ? "calibrate" : "count"),
        !document.fullscreenElement &&
          document.fullscreenEnabled &&
          (($ = (lt = document.documentElement).requestFullscreen) == null ||
            $.call(lt).catch(() => {})));
    },
    requestMotion = async () => {
      sound && unlockSound();
      const V = ++permissionRequest.current;
      transition("waiting");
      const lt = window.DeviceOrientationEvent;
      let $ = false;
      try {
        $ = !!lt && (!lt.requestPermission || (await lt.requestPermission()) === "granted");
      } catch {}
      V === permissionRequest.current &&
        ($ && !document.hidden
          ? begin(true)
          : (transition("ready"),
            setPermissionWarning("Tilt unavailable. You can still play by touch.")));
    },
    mark = (V) => {
      var Ne;
      const lt = performance.now();
      if (phaseRef.current !== "play" || lt - markedAt.current < 250) return;
      if (lt >= deadline.current) {
        finish();
        return;
      }
      markedAt.current = lt;
      const $ = answersRef.current,
        Nt = order[$.length];
      if (Nt === void 0) return;
      const qt = [
        ...$,
        {
          word: Nt,
          correct: V,
        },
      ];
      ((answersRef.current = qt),
        (Ne = navigator.vibrate) == null || Ne.call(navigator, V ? 45 : [15, 30, 15]),
        setAnswers(qt),
        qt.length === order.length ? finish() : sound && playCue(V ? "correct" : "pass", sound));
    };
  React.useLayoutEffect(() => {
    if (phase !== "play") return;
    const V = order[answers.length];
    V !== void 0 && exposedRef.current.at(-1) !== V && exposedRef.current.push(V);
  }, [phase, order, answers.length]);
  const actions = React.useRef({
    mark: mark,
    finish: finish,
  });
  (React.useLayoutEffect(() => {
    actions.current = {
      mark: mark,
      finish: finish,
    };
  }),
    React.useEffect(() => {
      const V = () => {
          const $ = innerWidth > innerHeight;
          $ !== landscapeRef.current &&
            ((landscapeRef.current = $),
            setLandscape($),
            phaseRef.current === "play" && tiltEnabled && pause(),
            phaseRef.current === "count" && tiltEnabled && transition("calibrate"));
        },
        lt = () => {
          document.hidden && pause();
        };
      return (
        document.addEventListener("visibilitychange", lt),
        window.addEventListener("pagehide", pause),
        window.addEventListener("resize", V),
        () => {
          (document.removeEventListener("visibilitychange", lt),
            window.removeEventListener("pagehide", pause),
            window.removeEventListener("resize", V));
        }
      );
    }, [tiltEnabled]),
    React.useEffect(
      () => () => {
        (permissionRequest.current++,
          document.fullscreenElement && document.exitFullscreen().catch(() => {}));
      },
      [],
    ));
  const needsRotation = (phase === "count" || phase === "calibrate") && tiltEnabled && !landscape,
    running = !needsRotation && (phase === "calibrate" || phase === "count" || phase === "play");
  (React.useEffect(() => {
    var $;
    if (!running) return;
    let V,
      lt = false;
    return (
      ($ = navigator.wakeLock) == null ||
        $.request("screen")
          .then((Nt) => {
            lt ? Nt.release() : (V = Nt);
          })
          .catch(() => {}),
      () => {
        ((lt = true), V == null || V.release());
      }
    );
  }, [running]),
    React.useLayoutEffect(() => {
      if (!running || phase === "calibrate") return;
      let V = 3;
      phase === "count" && (setCountdown(3), sound && playCue("tick", sound));
      const lt = performance.now();
      phase === "play" && (deadline.current = lt + remainingMs.current);
      const $ = setInterval(() => {
        if (phaseRef.current !== phase) return;
        const Nt = performance.now();
        if (phase === "count") {
          const qt = Math.ceil((lt + 3e3 - Nt) / 1e3);
          tiltEnabled && (!calibrated.current || Nt - lastSignal.current > SIGNAL_TIMEOUT_MS)
            ? transition("calibrate")
            : qt <= 0
              ? transition("play")
              : qt !== V && ((V = qt), setCountdown(qt), sound && playCue("tick", sound));
        } else {
          const qt = deadline.current - Nt;
          qt <= 0 ? actions.current.finish() : setSecondsLeft(Math.ceil(qt / 1e3));
        }
      }, 40);
      return () => clearInterval($);
    }, [running, phase, sound, tiltEnabled]),
    React.useEffect(() => {
      if (!tiltEnabled || !running) return;
      let V = createTiltDetector(threshold, reverse);
      setMotionStatus(V.status);
      let lt = performance.now();
      ((calibrated.current = false), (lastSignal.current = -1 / 0));
      const $ = () => {
          ((V = createTiltDetector(threshold, reverse)),
            (calibrated.current = false),
            (lastSignal.current = -1 / 0),
            setMotionStatus(V.status),
            (lt = performance.now()),
            phaseRef.current === "count" && transition("calibrate"));
        },
        Nt = window.screen.orientation;
      (Nt == null || Nt.addEventListener("change", $), window.addEventListener("orientationchange", $));
      const qt = setInterval(() => {
          performance.now() - lt > SIGNAL_TIMEOUT_MS &&
            (setMotionStatus("No signal · tap"),
            (calibrated.current = false),
            phaseRef.current === "count" &&
              ((V = createTiltDetector(threshold, reverse)), transition("calibrate")));
        }, 500),
        Ne = (te) => {
          if (
            te.beta === null ||
            te.gamma === null ||
            !Number.isFinite(te.beta) ||
            !Number.isFinite(te.gamma) ||
            Math.abs(te.beta) > 180 ||
            Math.abs(te.gamma) > 90 ||
            !landscapeRef.current
          )
            return;
          ((lt = performance.now()), (lastSignal.current = lt));
          const se = V.sample(screenPitch(te.beta, te.gamma), lt);
          ((calibrated.current = V.ready),
            setMotionStatus(V.status),
            phaseRef.current === "calibrate" && V.ready
              ? (setCountdown(3), transition("count"))
              : phaseRef.current === "count" && !V.ready
                ? $()
                : se !== void 0 && lt - markedAt.current >= REFRACTORY_MS && actions.current.mark(se));
        };
      return (
        window.addEventListener("deviceorientation", Ne),
        () => {
          (clearInterval(qt),
            Nt == null || Nt.removeEventListener("change", $),
            window.removeEventListener("orientationchange", $),
            window.removeEventListener("deviceorientation", Ne));
        }
      );
    }, [tiltEnabled, running, landscape, threshold, reverse]));
  let dt = 0;
  for (let V = answers.length - 1; V >= 0 && answers[V].correct; V--) dt++;
  const X = reverse ? "Down" : "Up",
    _ = reverse ? "Up" : "Down",
    pe = score(answers),
    he = (al = answers.at(-1)) == null ? void 0 : al.correct;
  return jsxRuntime.jsx("section", {
    className: "rp-round",
    children:
      phase === "play"
        ? jsxRuntime.jsxs(jsxRuntime.Fragment, {
            children: [
              jsxRuntime.jsxs("header", {
                children: [
                  jsxRuntime.jsxs("div", {
                    className: "rp-score",
                    children: [
                      jsxRuntime.jsxs(
                        "strong",
                        {
                          children: [
                            pe,
                            " ",
                            Math.abs(pe) === 1 ? "pt" : "pts",
                            dt > 1 ? " · ×" + dt : "",
                          ],
                        },
                        answers.length,
                      ),
                      jsxRuntime.jsx("span", {
                        className: "rp-status",
                        children: motionStatus,
                      }),
                    ],
                  }),
                  jsxRuntime.jsxs("div", {
                    className: "rp-timer" + (secondsLeft <= 10 ? " rp-urgent" : ""),
                    role: "timer",
                    "aria-label": "Time remaining",
                    children: [
                      jsxRuntime.jsx("span", {
                        children: "TIME LEFT",
                      }),
                      jsxRuntime.jsxs("strong", {
                        children: [
                          String(Math.floor(secondsLeft / 60)).padStart(2, "0"),
                          ":",
                          String(secondsLeft % 60).padStart(2, "0"),
                        ],
                      }),
                    ],
                  }),
                  jsxRuntime.jsx("div", {
                    className: "rp-pause",
                    children: jsxRuntime.jsxs("button", {
                      onClick: pause,
                      "aria-label": "Pause",
                      children: [
                        jsxRuntime.jsx("svg", {
                          "aria-hidden": "true",
                          width: "12",
                          height: "12",
                          viewBox: "0 0 12 12",
                          children: jsxRuntime.jsx("path", {
                            stroke: "currentColor",
                            strokeWidth: "4",
                            d: "M3 0v12 M9 0v12",
                          }),
                        }),
                        " ",
                        "Pause",
                      ],
                    }),
                  }),
                ],
              }),
              jsxRuntime.jsx("div", {
                className: "rp-track" + (secondsLeft <= 10 ? " rp-urgent" : ""),
                "aria-hidden": "true",
                children: jsxRuntime.jsx("i", {
                  style: {
                    width: (100 * secondsLeft) / seconds + "%",
                  },
                }),
              }),
              jsxRuntime.jsx(
                FitWord,
                {
                  text: order[answers.length],
                },
                answers.length,
              ),
              jsxRuntime.jsx("footer", {
                children: [false, true].map((V) =>
                  jsxRuntime.jsxs(
                    "button",
                    {
                      onClick: () => mark(V),
                      children: [
                        tiltEnabled && landscape ? (V ? _ : X) + " · " : "",
                        V ? "Correct" : "Pass",
                        he === V &&
                          jsxRuntime.jsx(
                            "span",
                            {
                              "aria-hidden": "true",
                              className: "rp-pop " + (V ? "rp-yes" : "rp-no"),
                              children: jsxRuntime.jsx("b", {
                                children: V ? "YES!" : "NEXT!",
                              }),
                            },
                            answers.length,
                          ),
                      ],
                    },
                    String(V),
                  ),
                ),
              }),
            ],
          })
        : needsRotation
          ? jsxRuntime.jsxs("div", {
              className: "rp-menu",
              children: [
                jsxRuntime.jsx("strong", {
                  children: "Turn sideways",
                }),
                jsxRuntime.jsx("p", {
                  children:
                    "Hold the screen upright, facing your friends. We'll check motion before starting the countdown.",
                }),
                jsxRuntime.jsx("button", {
                  onClick: () => begin(false),
                  children: "Play by touch",
                }),
                jsxRuntime.jsx("button", {
                  onClick: pause,
                  children: "Pause",
                }),
              ],
            })
          : phase === "calibrate"
            ? jsxRuntime.jsxs("div", {
                className: "rp-menu rp-calibrate",
                children: [
                  jsxRuntime.jsx("strong", {
                    children: "Hold upright",
                  }),
                  jsxRuntime.jsxs("div", {
                    className: "rp-level",
                    "aria-hidden": "true",
                    children: [
                      jsxRuntime.jsx("span", {
                        children: "↕",
                      }),
                      jsxRuntime.jsx("b", {
                        children: "READY CHECK",
                      }),
                    ],
                  }),
                  jsxRuntime.jsx("p", {
                    role: "status",
                    children:
                      motionStatus === "No signal · tap"
                        ? "No motion signal yet. You can play by touch instead."
                        : "Keep the phone steady at your forehead. The countdown starts when motion is ready.",
                  }),
                  jsxRuntime.jsx("button", {
                    onClick: () => begin(false),
                    children: "Play by touch",
                  }),
                  jsxRuntime.jsx("button", {
                    onClick: pause,
                    children: "Pause",
                  }),
                ],
              })
            : phase === "count"
              ? jsxRuntime.jsxs("div", {
                  className: "rp-count",
                  children: [
                    jsxRuntime.jsx(
                      "strong",
                      {
                        children: countdown,
                      },
                      countdown,
                    ),
                    jsxRuntime.jsx("span", {
                      children: landscape ? motionStatus : "Turn sideways · hold upright",
                    }),
                    jsxRuntime.jsx("button", {
                      onClick: pause,
                      children: "Pause",
                    }),
                  ],
                })
              : jsxRuntime.jsxs("div", {
                  className: "rp-menu",
                  children: [
                    jsxRuntime.jsx("strong", {
                      children:
                        phase === "pause" ? "Time out!" : order.length ? "Heads ready?" : "Empty pack",
                    }),
                    phase === "pause"
                      ? jsxRuntime.jsxs(jsxRuntime.Fragment, {
                          children: [
                            jsxRuntime.jsx("button", {
                              onClick: () => begin(tiltEnabled),
                              children: "Resume",
                            }),
                            tiltEnabled &&
                              jsxRuntime.jsx("button", {
                                onClick: () => begin(false),
                                children: "Resume by touch",
                              }),
                            jsxRuntime.jsx("button", {
                              onClick: () => {
                                ((answersRef.current = []),
                                  setAnswers([]),
                                  setOrder(
                                    orderCards(cards, advanceSeen(cards, seen, exposedRef.current)),
                                  ),
                                  (markedAt.current = -1 / 0),
                                  (remainingMs.current = seconds * 1e3),
                                  setSecondsLeft(seconds),
                                  begin(tiltEnabled));
                              },
                              children: "Restart",
                            }),
                            jsxRuntime.jsx("button", {
                              onClick: finish,
                              children: "End round",
                            }),
                          ],
                        })
                      : order.length > 0 &&
                        jsxRuntime.jsxs(jsxRuntime.Fragment, {
                          children: [
                            jsxRuntime.jsx("p", {
                              children:
                                "Hold the phone sideways on your forehead, screen out. Friends give clues without saying the word. You guess.",
                            }),
                            jsxRuntime.jsx("b", {
                              children: permissionWarning
                                ? "Have a friend tap Correct or Pass for each word."
                                : jsxRuntime.jsxs(jsxRuntime.Fragment, {
                                    children: [
                                      "Tilt the screen ",
                                      _.toLowerCase(),
                                      " to score,",
                                      " ",
                                      X.toLowerCase(),
                                      " to pass. Return upright between words.",
                                    ],
                                  }),
                            }),
                            permissionWarning
                              ? jsxRuntime.jsx("p", {
                                  role: "status",
                                  children: permissionWarning,
                                })
                              : jsxRuntime.jsx("button", {
                                  disabled: phase === "waiting",
                                  onClick: requestMotion,
                                  children:
                                    phase === "waiting" ? "Waiting for permission…" : "Enable tilt",
                                }),
                            jsxRuntime.jsx("button", {
                              onClick: () => begin(false),
                              children: "Play by touch",
                            }),
                          ],
                        }),
                    jsxRuntime.jsx("button", {
                      onClick: () => {
                        (permissionRequest.current++, onExit());
                      },
                      children: "Exit",
                    }),
                  ],
                }),
  });
}
export { FitWord, Round };

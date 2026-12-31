/* Riffpop guest application. See README.md. */
import { ReactDOM, jsxRuntime } from "./runtime.js";
import { App } from "./app.js";

ReactDOM.createRoot(document.getElementById("root")).render(jsxRuntime.jsx(App, {}));

"serviceWorker" in navigator &&
  navigator.serviceWorker.register("/riffpop/sw.js", { scope: "/riffpop/", updateViaCache: "none" }).catch(() => console.warn("Offline unavailable"));

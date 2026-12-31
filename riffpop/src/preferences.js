/* Riffpop guest application. See README.md. */
import { React } from "./runtime.js";

function usePreference(key, initial) {
  const storageKey = "wheesht:/riffpop/" + key,
    [value, setValue] = React.useState(initial);
  return [
    value,
    (A) => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(A));
      } catch {
        alert("Storage full or unavailable. Changes last only this session.");
      }
      return (setValue(A), true);
    },
  ];
}
export { usePreference };

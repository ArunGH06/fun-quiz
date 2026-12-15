// The passcode lasts for the tab; the PIN outlives it so that a refresh, crash or
// closed tab never strands a running game without its quiz master.
const PASSCODE_KEY = "fun_quiz_admin_passcode";
const PIN_KEY = "fun_quiz_admin_pin";

export const adminPasscode = {
  get: () => sessionStorage.getItem(PASSCODE_KEY),
  set: (passcode: string) => sessionStorage.setItem(PASSCODE_KEY, passcode),
  clear: () => sessionStorage.removeItem(PASSCODE_KEY),
};

export const adminPin = {
  get: () => localStorage.getItem(PIN_KEY),
  set: (pin: string) => localStorage.setItem(PIN_KEY, pin),
  clear: () => localStorage.removeItem(PIN_KEY),
};

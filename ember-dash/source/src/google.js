// Asking for a Google account. In the Android app the phone's own account picker
// does it, because Google doesn't allow signing in from a page inside an app. In a
// browser this is null, and cloud.js opens Google's window instead.
const app = window.EmberCam;
const fail = (code) => Object.assign(new Error(code), { code });

let turn = null;
if (app?.google) window.emberGoogle = { token: (t) => turn?.ok(t), failed: (why) => turn?.no(fail(`google/${why}`)) };

export const phone = app?.google ? {
  // Resolves with a token that proves to Firebase who was picked.
  pick: (webClientId) => new Promise((ok, no) => { turn?.no(fail('google/cancelled')); turn = { ok, no }; app.google(webClientId); }),
  forget: () => app.googleOut(),
} : null;

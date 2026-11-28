// GirlsConnect settings. Paste Gemini keys between the quotes and save.
// Get a free key at https://aistudio.google.com/apikey (new keys start with "paste-your-key-here", that's normal).
// TIP: each teammate can make a key on THEIR OWN Google account and add it here.
// Every account has its own free quota, so if one runs out the app switches to the next one.
// Don't share this file or upload it anywhere.
window.GC_CONFIG = {
  geminiKeys: [
    "paste-your-key-here",
    "paste-teammate-2-key-here",
    "paste-teammate-3-key-here"
  ],
  // Tried in order. If a model is busy or retired, the next one is used.
  models: ["gemini-3.8-flash", "gemini-flash-latest", "gemini-flash-lite-latest"],
  moderatorPassword: "bloom123"
};

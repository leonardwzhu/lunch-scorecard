// Paste your Supabase project's URL and anon (public) key here.
// Find both in Supabase: Project Settings → API.
// The anon key is meant to be public; the access rules in supabase/schema.sql control what it can do.
window.LUNCH_CONFIG = {
  supabaseUrl: "https://wwceeniyqlgzswsyjqzk.supabase.co",
  supabaseAnonKey: "sb_publishable_g31h0mZLxL3KKgZuYPnDTQ_8QE_9n4d",
  teamName: "",                // optional, shown in the Teams message, e.g. "the design team"
  lunchWeekdays: [1, 2, 3, 4], // days with an office lunch: 1 = Monday, 2 = Tuesday, 3 = Wednesday, 4 = Thursday, 5 = Friday
  // Question of the week: "YYYY-MM-DD": "question" runs for that date's whole Monday–Sunday week.
  // (Easier: add them from the private owner panel instead.)
  questions: {},
  // Alumni: people who've left but still hang out here, with their last day ("name": "YYYY-MM-DD").
  // After that day they can't rate; they get the Alumni corner instead (what they had, plus a just-for-fun rating from afar).
  alumni: {
    "pissy": "2026-12-03",
  },
};

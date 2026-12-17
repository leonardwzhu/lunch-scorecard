// Release notes, newest first. The first entry is the current version: it pops up once for returning
// people and is shown in full; older ones are listed under "Earlier updates" in the same window.
// To ship an update: add a new entry at the top. Items can have an `action`: "question", "profile" or "picture".
window.LUNCH_CHANGELOG = [
  {
    version: "1.1.2", date: "2026-12-17", title: "Special meals and a front-row question",
    items: [
      { icon: "🍽️", title: "Special meals", text: "Company dinners and team outings get their own card at the top of the page. Rate them with biscuits for a week after; they never count toward the lunch leaderboard." },
      { icon: "🔗", title: "One-meal links", text: "A link can open just one special meal, so you can rate last night's dinner in a couple of taps." },
      { icon: "❓", title: "Question of the week, front and center", text: "This week's question now sits at the top of the page. Answer it right there; after that it shrinks to a slim bar.", action: "question" },
      { icon: "🎓", title: "Alumni corner", text: "Former coworkers can still drop by: they share what they had for lunch and rate it with smiley stars, in their own corner under the results." },
    ],
  },
  {
    version: "1.1.1", date: "2026-12-01", title: "Questions, profiles and pictures",
    items: [
      { icon: "❓", title: "Question of the Week", text: "A new question every Monday. Coworkers' answers stay hidden until you share yours.", action: "question" },
      { icon: "💬", title: "Replies", text: "Reply to anyone's answer. Replies show up for everyone right away." },
      { icon: "🕵️", title: "Taste profiles", text: "Tap any name or picture to see how they rate: favorites, hot takes, taste twin, badges and fun facts.", action: "profile" },
      { icon: "🎨", title: "Profile pictures", text: "Pick a color and any emoji. Your color also themes your taste profile.", action: "picture" },
      { icon: "📊", title: "Fairer leaderboard", text: "Rankings now count how many people rated a lunch, so one 5 can't outrank eight 4s." },
      { icon: "📜", title: "Version history", text: "Every update, including this one, is listed here. Open it any time from the link at the bottom of the page." },
    ],
  },
  {
    version: "1.0.4", date: "2026-11-26", title: "One name for everything",
    items: [
      { title: "Who's this?", text: "One short name prompt for the whole page, instead of asking in several places." },
      { title: "Fixes", text: "No more orange boxes around names." },
    ],
  },
  {
    version: "1.0.3", date: "2026-11-24", title: "Ghost votes",
    items: [
      { title: "Ghost votes", text: "Out of office? Leave a ghost vote for the restaurant. It shows next to the results but never counts toward the score." },
      { title: "Taste twins fix", text: "Ties now list everyone, and new devices are recognized by name." },
      { title: "Cleaner design", text: "Clearer numbers, fewer lines and boxes across the app." },
    ],
  },
  {
    version: "1.0.2", date: "2026-11-23", title: "Reviews and out-of-office lunches",
    items: [
      { title: "Written reviews", text: "Every rating now comes with a short review." },
      { title: "Out-of-office lunches", text: "People who were out can share what they ate instead, and others can up- or down-vote it." },
      { title: "Who rated?", text: "Hover or tap the rating count to see who rated, and the out-of-office count to see who was out." },
      { title: "Repeat lunches", text: "Restaurants we've had before show how they compare with last time." },
      { title: "Weekly recap for Teams", text: "A clean, copy-ready recap of the week." },
    ],
  },
  {
    version: "1.0.1", date: "2026-11-20", title: "Use it anywhere",
    items: [
      { title: "Other devices", text: "Use the poll on another laptop or phone with your personal link, or by typing the name you rate under." },
      { title: "Faster rating", text: "One tap to rate, with your name remembered." },
      { title: "New look", text: "Caramel biscuits with faces, and smooth animations." },
      { title: "How it works", text: "A short welcome for anyone new." },
    ],
  },
  {
    version: "1.0", date: "2026-11-19", title: "Launch",
    items: [
      { title: "Rate lunch", text: "Rate each lunch from 1 to 5 biscuits. Results stay hidden until you've rated." },
      { title: "Out of office", text: "Mark yourself out for lunches you missed." },
      { title: "Agree or disagree", text: "Up- or down-vote other people's ratings." },
      { title: "Leaderboard, streaks and taste twins", text: "See the all-time best lunches, your rating streak and whose taste matches yours." },
      { title: "Weekly recap and calendar", text: "A recap of each week's lunches, and a calendar to jump between lunch days (Monday to Thursday)." },
      { title: "The rent button", text: "Introduced. Has never worked." },
    ],
  },
];

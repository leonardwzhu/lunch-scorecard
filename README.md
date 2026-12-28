# Lunch Scorecard

A daily poll where coworkers rate the office lunch from 1 to 5 stars. It shows live results for the day and an all-time leaderboard of the best and worst lunches. Post the link in your Teams channel each day, or pin it as a channel tab.

It's a static site (GitHub Pages) with a free [Supabase](https://supabase.com) database for the votes. Nobody has to log in: people type their name once, and their browser remembers it.

## Setup (about 10 minutes)

### 1. Create the database

1. Sign up at [supabase.com](https://supabase.com) and create a new project. The free plan is enough.
2. In the project, open **SQL Editor → New query**, paste in the contents of [`supabase/schema.sql`](supabase/schema.sql), and click **Run**. Then do the same with [`supabase/002_out_of_office_and_rating_votes.sql`](supabase/002_out_of_office_and_rating_votes.sql).
3. Open **Project Settings → API** and copy the **Project URL** and the **anon public** key.

### 2. Connect the page

Edit [`config.js`](config.js) and paste in the two values:

```js
window.LUNCH_CONFIG = {
  supabaseUrl: "https://abcdefghijkl.supabase.co",
  supabaseAnonKey: "eyJ...",
  teamName: "",
};
```

The anon key is meant to be public. It can only do what the rules in `schema.sql` allow: read results, name a lunch, and add or change a rating.

### 3. Turn on GitHub Pages

In the repo, go to **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, and save. After a minute the poll is live at `https://<your-username>.github.io/lunch-scorecard/`.

### 4. Share it in Teams

Open the page and use **Copy message** at the bottom to get a ready-to-post message with today's date and the link. To keep it handy, add it to your channel as a tab: **+ → Website**, then paste the link.

## How it works

- **Name the lunch:** whoever gets there first types in what was served. Anyone can fix a typo.
- **Rate it:** tap 1–5 biscuits, write a short review (required, at least 3 characters) and tap **Save rating**. On phones a "See what everyone thought ↓" button takes you to the results. Results for a lunch stay hidden until you rate it (once its week-long voting window closes, anyone can see them). People can change their rating, and can rate lunches from up to a week back.
- **Out of office:** if you missed lunch, tap **I wasn't in the office for this lunch**. You can then see the results but can't rate that lunch, and this can't be undone. Once you're marked out, you can share what you had instead (run [`supabase/005_out_of_office_lunch.sql`](supabase/005_out_of_office_lunch.sql) once); it shows under "Meanwhile, out of office" in that day's results. Coworkers can up- or down-vote those meals with the same ▲ ▼ buttons as ratings (run [`supabase/006_out_of_office_votes.sql`](supabase/006_out_of_office_votes.sql) once). People who were out can also leave a **ghost vote** (1–5 biscuits) for how much they like the restaurant; ghost votes show next to the results and on the leaderboard but never count toward the score (run [`supabase/007_ghost_votes.sql`](supabase/007_ghost_votes.sql) once).
- **Agree or disagree:** anyone who can see a day's results can up- or down-vote other people's ratings (not their own). Tap the same arrow again to take your vote back. The most agreed-with ratings show first.
- **Leaderboard:** lunches with the same name are grouped together across days and ranked by average biscuits, weighted by how many ratings they got: each lunch counts as if it started with 6 ratings at the office-wide average, so one lucky 5 can't outrank eight 4s. The number shown is still the plain average. The weekly recap (lunch of the week, biggest letdown and rankings) uses the same weighting; change `PRIOR` in `insights.js` to make it stronger or weaker. Lunches with 3 or more ratings get a "crowd favorite" tag at 4.5 and up, or "retire it" below 2.5.

- **Streaks:** 🔥 shows how many lunches in a row someone has rated or marked themselves out of office. Missing a lunch resets it; days without an office lunch never count.
- **Weekly recap:** lunch of the week, biggest letdown, comment of the week (most up votes), and awards for hottest streak, most agreed-with, harshest critic, easiest to please and contrarian. **Copy recap for Teams** gives a ready-to-post summary. Early in the week it shows last week's recap.
- **Taste twins:** once you've rated a couple of lunches, see whose ratings are closest to yours, and the most alike pair in the office.
- **Taste profiles:** tap anyone's name (in the results, out-of-office list, question answers and replies, or the taste twins list), or pick from "Everyone's taste profiles" in the Taste card, to see their rating style (easy to please, tough critic, contrarian…), badges they've earned (On fire, Early bird, Called it, Generous soul, Hard to impress, Wordsmith, Crowd pleaser, Ghost voter), their numbers, fun facts (when they usually rate, happiest and grumpiest weekday, go-to rating, how generous they are vs the office, how often they were first to rate), their question-of-the-week answers (this week's only once you've answered), how they rate (1–5 breakdown), favorite and least favorite lunches, hot takes, their taste twin and least-alike person, their most agreed-with review and recent reviews. Profiles only use lunches whose results you can already see.
- **Profile pictures:** tap **Your picture** next to "Rating as …" (or **Change your picture** in your own taste profile) to pick a color and an emoji: tap one from the grid, or type any emoji with your device's emoji keyboard (or keep your initials). It shows next to your name everywhere, and your color themes your taste profile. Pictures follow your name to every device (run [`supabase/011_profile_pictures.sql`](supabase/011_profile_pictures.sql) once).
- **Calendar:** tap the date in the caramel bar to open a month view of lunch days, showing each lunch's name and whether you rated it, were out, or still need to. Tap a day to jump to it.
- **Lunch days only:** lunch is Monday to Thursday (change `lunchWeekdays` in `config.js` if that changes). The date arrows skip other days, and on Friday or the weekend the page opens on Thursday's lunch.

- **The rent button:** "Help pay Leonard's rent" in the top right just asks "wait, would u acc?". The first click each day per person is logged (run [`supabase/003_rent_clicks.sql`](supabase/003_rent_clicks.sql) once). Only the Supabase project owner can see who clicked, in **Table Editor → rent_clicks**, or as a per-person summary with `select * from rent_clicks_by_person;` in the SQL Editor.

- **Who's this?:** a browser that doesn't know you shows one card at the top asking for your name. It's used for rating, answering questions and marking yourself out. A name someone already rates with links the browser to them (ratings, streak and results come over); a new name gets a short welcome explaining how the app works.
- **Other devices:** "Use this on another laptop or phone" gives each person a private link. Opening it once on another device makes that device the same person, so their ratings, streak and results show there too. Anything that device rated before still counts as theirs. To look up anyone's link (to send it to them), run [`supabase/personal_links.sql`](supabase/personal_links.sql) in the Supabase SQL Editor.

- **Question of the week:** one question per week (Monday to Sunday) in a side drawer. The "Question of the week" tab on the right edge has a **?** badge and a pulsing dot until you've answered. Until you answer, the question is a big card at the top of the page that you can answer right there; afterwards it shrinks to a slim "You answered" bar that opens everyone's answers. While the card is showing, the side tab is hidden; it comes back in weeks without a question, for browsing earlier ones. Right after you rate lunch, a "Thanks! One more thing…" box under your rating asks this week's question so you can answer in place ("Maybe later" hides it for the day). Like lunch results, coworkers' answers stay blurred until you share yours (earlier weeks are always visible). Anyone can **Reply** to an answer; replies show under it (run [`supabase/010_answer_replies.sql`](supabase/010_answer_replies.sql) once; they can't be edited or deleted from the page, only in **Table Editor → answer_replies**). When a new question goes up, the tab shows a red **New** badge until you open it; when coworkers answer or reply after you last looked, it shows how many (e.g. **2 new**) and those are tagged New in the drawer (tracked per browser). Earlier questions and their answers are listed in the same drawer (needs [`supabase/008_question_of_the_day.sql`](supabase/008_question_of_the_day.sql)). Add questions from your private owner panel: run [`supabase/009_question_admin.sql`](supabase/009_question_admin.sql) once, open the link it prints on your laptop, and a "Questions of the week" panel appears that only you can see; pick any day in a week and the question runs that whole week. Only that link's key can add, edit or delete questions. (Questions can also go under `questions` in `config.js`.)

- **What's new and version history:** after an update, people who've used the app before see a short "What's new" pop-up once, with shortcuts to try each feature, followed by every earlier update. **What's new & version history** in the footer opens it any time, and the footer shows the current version. To ship an update, add an entry at the top of [`changelog.js`](changelog.js); the pop-up shows once more for everyone.

- **Alumni:** people who've left can keep hanging out. Add them under `alumni` in `config.js` with their last day (`"name": "YYYY-MM-DD"`). After that day they can't rate; instead they get a "Welcome back" card where they share what they had for lunch, rate their own lunch with 1–5 smiley stars (run [`supabase/012_alumni_lunch_rating.sql`](supabase/012_alumni_lunch_rating.sql) once), and can rate the office lunch "from afar" (just for fun, never counted). Their posts show in a purple **Alumni corner** under the results, separate from out of office, and they don't count toward out-of-office numbers, streaks or the recap. Their taste profile gets an "Alum since" label. Ratings from before their last day still count.

- **Special meals:** for company dinners and outings. Run [`supabase/013_special_meals.sql`](supabase/013_special_meals.sql) once (it needs 009's owner key), then [`supabase/014_special_meals_no_deadline.sql`](supabase/014_special_meals_no_deadline.sql), which keeps rating open with no end date. Your owner panel then has a **Special meals** section: pick a date, name the meal, **Add meal**. It shows as a dark card at the top of the page the day before ("Rating opens tomorrow") and on the day itself. Once the day is over it moves to the **Special meals** card further down, which lists every past meal; tap one to see its ratings and reviews (and rate it, any time after the meal). Everyone rates it with biscuits plus a short review and sees the results once they've rated. Special meals have their own ratings and never count toward the lunch leaderboard, streaks or recap. Deleting a meal removes its ratings too. To send people straight to one meal, use **Copy link** next to it in your owner panel (`…/lunch-scorecard/#meal=<id>`): that page shows only the meal's card, with a link back to the full scorecard.

## Good to know

- **Votes are tied to a browser, not a login.** Each device counts as a separate person until it's linked with the personal link above, and clearing site data starts a browser over. Anyone with someone's personal link can rate as them. That's fine for a lunch poll, but it isn't secure voting.
- **Fixing data:** open **Table Editor** in Supabase to edit or delete a lunch name or rating.
- **Free plan pausing:** Supabase pauses free projects after a week with no activity. Daily use keeps it awake. If it does pause, resume it from the Supabase dashboard.

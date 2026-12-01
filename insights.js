// Streaks, the weekly recap and taste twins, all worked out from the ratings already loaded.
// app.js calls LunchInsights.build(...) and renders what it returns.
(function () {
  "use strict";

  // Ranking score that accounts for how many ratings a lunch got: the average, pulled toward the
  // office-wide average as if every lunch started with PRIOR "average" ratings. One 5 can't outrank ten 4.6s.
  const PRIOR = 6;
  function weighted(sum, n, mean) { return n ? (PRIOR * mean + sum) / (PRIOR + n) : mean; }

  // People can vote from more than one browser, so the same typed name counts as one person.
  function personKey(id, name) {
    const n = (name || "").trim().toLowerCase();
    return n ? "n:" + n : "id:" + id;
  }

  // Ties list everyone: "Kevin", "Kevin & Julie", "Kevin, Julie & Shea", "Kevin, Julie, Shea + 2 more".
  function joinNames(names) {
    if (names.length <= 1) return names[0] || "";
    if (names.length <= 3) return names.slice(0, -1).join(", ") + " & " + names[names.length - 1];
    return names.slice(0, 3).join(", ") + " + " + (names.length - 3) + " more";
  }
  const similarity = (gap) => Math.round((1 - gap / 4) * 100);
  // Everyone sharing the best value, comparing what people see on screen (rounded), not hidden decimals.
  function tiedBest(arr, valueOf) {
    if (!arr.length) return [];
    const best = valueOf(arr[0]);
    return arr.filter((x) => valueOf(x) === best);
  }

  function build({ votes, absences, reactions, days, myId, myName, isMe, today, isHidden }) {
    const people = new Map();
    const person = (id, name) => {
      const k = personKey(id, name);
      let p = people.get(k);
      if (!p) { p = { key: k, name: (name || "").trim(), ids: new Set(), acted: new Set(), ratings: new Map(), out: new Set() }; people.set(k, p); }
      p.ids.add(id);
      if (name && name.trim()) p.name = name.trim();
      return p;
    };
    votes.forEach((v) => { const p = person(v.voter_id, v.voter_name); p.acted.add(v.day); p.ratings.set(v.day, v); });
    absences.forEach((a) => { const p = person(a.voter_id, a.voter_name); p.acted.add(a.day); p.out.add(a.day); });

    const isMine = isMe || ((id) => id === myId);
    // You're found by this device's ids, or else by the name you go by (a device that hasn't synced yet).
    const me = [...people.values()].find((p) => [...p.ids].some(isMine)) ||
      (myName && (myName || "").trim() ? people.get(personKey(null, myName)) : null) || null;
    const display = (p) => (p === me ? "You" : p.name || "Someone without a name");

    // Lunch days: any day with a named lunch, a rating or an out-of-office entry. Weekends drop out on their own.
    const lunchDays = [...new Set([...Object.keys(days), ...votes.map((v) => v.day), ...absences.map((a) => a.day)])].sort();

    const dayStats = {};
    votes.forEach((v) => {
      const s = dayStats[v.day] || (dayStats[v.day] = { sum: 0, n: 0 });
      s.sum += v.stars; s.n++;
    });
    const officeMean = votes.length ? votes.reduce((t, v) => t + v.stars, 0) / votes.length : 3;
    Object.values(dayStats).forEach((s) => { s.avg = s.sum / s.n; s.score = weighted(s.sum, s.n, officeMean); });

    // ---------- streaks ----------
    // Consecutive lunch days someone rated or marked themselves out. Today doesn't break a streak until it's over.
    function streak(p) {
      let n = 0;
      for (let i = lunchDays.length - 1; i >= 0; i--) {
        const d = lunchDays[i];
        if (p.acted.has(d)) n++;
        else if (d === today) continue;
        else break;
      }
      return n;
    }
    const streaks = new Map();
    people.forEach((p) => streaks.set(p.key, streak(p)));
    const streakFor = (id, name) => streaks.get(personKey(id, name)) || 0;

    // ---------- taste twins ----------
    // Average gap between two people's ratings on lunches they both rated (0 = identical taste, 4 = opposite).
    function compare(a, b) {
      let gap = 0, n = 0;
      a.ratings.forEach((r, d) => { const o = b.ratings.get(d); if (o) { gap += Math.abs(r.stars - o.stars); n++; } });
      return n ? { gap: gap / n, shared: n } : null;
    }
    const MIN_SHARED = 2;
    let mine = [];
    if (me) {
      people.forEach((p) => {
        if (p === me) return;
        const c = compare(me, p);
        if (c && c.shared >= MIN_SHARED) mine.push({ name: display(p), key: p.key, ...c });
      });
      mine.sort((x, y) => x.gap - y.gap || y.shared - x.shared);
    }
    let furthestPair = null;
    const list = [...people.values()];
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const c = compare(list[i], list[j]);
      if (!c || c.shared < MIN_SHARED) continue;
      const pair = { a: display(list[i]), b: display(list[j]), aReal: list[i].name || "Someone", bReal: list[j].name || "Someone", ...c };
      if (!furthestPair || c.gap > furthestPair.gap || (c.gap === furthestPair.gap && c.shared > furthestPair.shared)) furthestPair = pair;
    }
    // Your twin(s): everyone tied for the highest similarity; least alike: everyone tied for the lowest.
    const group = (arr) => arr.length ? { name: joinNames(arr.map((x) => x.name)), names: arr.map((x) => x.name), gap: arr[0].gap, shared: arr[0].shared, count: arr.length } : null;
    const twins = tiedBest(mine, (x) => similarity(x.gap));
    const opps = mine.length > 1 ? tiedBest(mine.slice().reverse(), (x) => similarity(x.gap)) : [];
    // Most alike pair(s) in the office, again keeping ties.
    const pairs = [];
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const c = compare(list[i], list[j]);
      if (c && c.shared >= MIN_SHARED) pairs.push({ a: display(list[i]), b: display(list[j]), aReal: list[i].name || "Someone", bReal: list[j].name || "Someone", ...c });
    }
    pairs.sort((x, y) => x.gap - y.gap || y.shared - x.shared);
    const topPairs = tiedBest(pairs, (x) => similarity(x.gap));
    // One pair reads "You & Kevin"; several read "You & Kevin, Julie & Shea and Emily & andrew" ("You" always first).
    const pairText = (x, real) => { const a = real ? x.aReal : x.a, b = real ? x.bReal : x.b; return b === "You" ? b + " & " + a : a + " & " + b; };
    const joinPairs = (ps) => ps.length <= 1 ? ps.join("") : ps.slice(0, -1).join(", ") + " and " + ps[ps.length - 1];
    const closest = topPairs.length ? Object.assign({}, topPairs[0], {
      label: joinPairs(topPairs.slice(0, 3).map((x) => pairText(x, false))) + (topPairs.length > 3 ? " + " + (topPairs.length - 3) + " more pairs" : ""),
      labelReal: joinPairs(topPairs.slice(0, 3).map((x) => pairText(x, true))) + (topPairs.length > 3 ? " + " + (topPairs.length - 3) + " more pairs" : ""),
      count: topPairs.length }) : null;
    const opposite = opps.length && twins.length && similarity(opps[0].gap) < similarity(twins[0].gap) ? group(opps) : null;
    const taste = { mine, twin: group(twins), opposite, closestPair: closest, furthestPair, myRated: me ? me.ratings.size : 0 };

    // ---------- weekly recap ----------
    function recap(monday, weekDates, lunchName, forTeams) {
      // In the Teams message, "You" would be wrong for everyone else, so use real names there.
      const show = (p) => (forTeams ? p.name || "Someone" : display(p));
      const inWeek = new Set(weekDates);
      const shownDays = lunchDays.filter((d) => inWeek.has(d) && !isHidden(d));
      const hiddenCount = lunchDays.filter((d) => inWeek.has(d) && isHidden(d) && dayStats[d]).length;
      const rated = shownDays.filter((d) => dayStats[d]);

      const lunches = rated.map((d) => ({ day: d, name: lunchName(d), avg: dayStats[d].avg, n: dayStats[d].n, score: dayStats[d].score }));
      const byAvg = lunches.slice().sort((a, b) => b.score - a.score || b.n - a.n); // weighted by number of ratings
      const best = byAvg[0] || null;
      const worst = byAvg.length > 1 ? byAvg[byAvg.length - 1] : null;

      const shown = new Set(rated);
      const weekVotes = votes.filter((v) => shown.has(v.day));
      const net = (v) => reactions.filter((x) => x.day === v.day && x.rated_voter_id === v.voter_id).reduce((s, x) => s + x.value, 0);

      let comment = null;
      weekVotes.forEach((v) => {
        if (!v.comment) return;
        const score = net(v);
        if (score < 1) return;
        if (!comment || score > comment.score) comment = { text: v.comment, by: show(person(v.voter_id, v.voter_name)), score, day: v.day };
      });

      // Per-person stats for the awards (at least 2 ratings that week to qualify).
      const stats = new Map();
      weekVotes.forEach((v) => {
        const p = person(v.voter_id, v.voter_name);
        const s = stats.get(p) || { n: 0, sum: 0, off: 0, agreed: 0 };
        s.n++; s.sum += v.stars; s.off += Math.abs(v.stars - dayStats[v.day].avg); s.agreed += net(v);
        stats.set(p, s);
      });
      const qualified = [...stats.entries()].filter(([, s]) => s.n >= 2).map(([p, s]) => ({ name: show(p), n: s.n, avg: s.sum / s.n, off: s.off / s.n }));
      // Awards go to everyone tied for the top spot (compared at the 1 decimal shown).
      const pick = (arr, cmp, val) => {
        if (arr.length < 2) return null;
        const tied = tiedBest(arr.slice().sort(cmp), (x) => val(x).toFixed(1));
        return Object.assign({}, tied[0], { name: joinNames(tied.map((x) => x.name)), names: tied.map((x) => x.name) });
      };
      let harshest = pick(qualified, (a, b) => a.avg - b.avg || b.n - a.n, (x) => x.avg);
      let easiest = pick(qualified, (a, b) => b.avg - a.avg || b.n - a.n, (x) => x.avg);
      let contrarian = pick(qualified, (a, b) => b.off - a.off || b.n - a.n, (x) => x.off);
      // Only hand out these awards when they actually tell people apart.
      if (harshest && easiest && harshest.avg.toFixed(1) === easiest.avg.toFixed(1)) { harshest = null; easiest = null; }
      if (contrarian && contrarian.off < 0.05) contrarian = null;
      const agreedAll = [...stats.entries()].map(([p, s]) => ({ name: show(p), score: s.agreed })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
      const agreedTied = tiedBest(agreedAll, (x) => x.score);
      const agreed = agreedTied.length ? { name: joinNames(agreedTied.map((x) => x.name)), score: agreedTied[0].score, names: agreedTied.map((x) => x.name) } : null;

      // Longest current streak; everyone tied for it shares the award.
      let hot = null;
      people.forEach((p) => {
        const n = streaks.get(p.key);
        if (n < 2) return;
        if (!hot || n > hot.n) hot = { n, names: [show(p)] };
        else if (n === hot.n) hot.names.push(show(p));
      });
      if (hot) hot.name = hot.names.length > 3 ? hot.names.slice(0, 3).join(", ") + " + " + (hot.names.length - 3) + " more" : hot.names.join(" & ").replace(/ & (?=.* & )/g, ", ");

      const outCount = absences.filter((a) => shown.has(a.day)).length;
      return { monday, ranked: byAvg, best, worst, comment, harshest, easiest, contrarian, agreed, hot, lunches: rated.length, ratings: weekVotes.length, outCount, hiddenCount };
    }

    // ---------- taste profiles ----------
    // One person's rating habits, using only lunches whose results the viewer can already see.
    function profile(key, lunchName) {
      const p = people.get(key);
      if (!p) return null;
      const seen = votes.filter((v) => !isHidden(v.day));
      const office = seen.length ? seen.reduce((t, v) => t + v.stars, 0) / seen.length : 3;
      const rows = [...p.ratings.values()].filter((v) => !isHidden(v.day) && dayStats[v.day]).map((v) => ({
        day: v.day, name: lunchName(v.day), stars: v.stars, comment: (v.comment || "").trim(), at: v.updated_at, id: v.voter_id,
        dayAvg: dayStats[v.day].avg, dayN: dayStats[v.day].n, gap: v.stars - dayStats[v.day].avg }));
      const n = rows.length;
      const avg = n ? rows.reduce((t, r) => t + r.stars, 0) / n : 0;
      const offBy = n ? rows.reduce((t, r) => t + Math.abs(r.gap), 0) / n : 0;
      const dist = [1, 2, 3, 4, 5].map((k) => rows.filter((r) => r.stars === k).length);
      const newest = (a, b) => b.day.localeCompare(a.day);
      const favorites = rows.filter((r) => r.stars >= 4).sort((a, b) => b.stars - a.stars || newest(a, b)).slice(0, 3);
      const least = rows.filter((r) => r.stars <= 2).sort((a, b) => a.stars - b.stars || newest(a, b)).slice(0, 3);
      // Hot takes: at least a biscuit away from everyone else, on lunches enough people rated to mean something.
      const hotTakes = rows.filter((r) => r.dayN >= 3 && Math.abs(r.gap) >= 1).sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap) || newest(a, b)).slice(0, 3);
      const reviews = rows.filter((r) => r.comment).sort(newest).slice(0, 3);
      let match = null;
      if (me && me !== p) { const c = compare(me, p); if (c) match = { pct: similarity(c.gap), shared: c.shared }; }
      let twins = [];
      people.forEach((q) => {
        if (q === p) return;
        const c = compare(p, q);
        if (c && c.shared >= MIN_SHARED) twins.push({ name: display(q), key: q.key, pct: similarity(c.gap), gap: c.gap, shared: c.shared });
      });
      twins.sort((a, b) => a.gap - b.gap || b.shared - a.shared);
      twins = tiedBest(twins, (x) => x.pct);
      const ids = new Set(p.ids);
      const agreed = reactions.filter((x) => ids.has(x.rated_voter_id) && !isHidden(x.day)).reduce((t, x) => t + x.value, 0);
      // A one-line rating personality, compared with the office (needs a few ratings to say anything).
      const diff = avg - office;
      let style = null;
      if (n >= 3) {
        if (diff >= 0.5) style = { title: "Easy to please", why: "Rates lunches " + diff.toFixed(1) + " biscuits above the office average" };
        else if (diff <= -0.5) style = { title: "Tough critic", why: "Rates lunches " + (-diff).toFixed(1) + " biscuits below the office average" };
        else if (offBy >= 1.1) style = { title: "Contrarian", why: "Often sees lunch differently from everyone else" };
        else if (offBy <= 0.5) style = { title: "Voice of the office", why: "Usually within half a biscuit of everyone else" };
        else style = { title: "Middle of the road", why: "Rates about the same as the office overall" };
      }
      // ---------- fun facts ----------
      // Go-to rating: the score they give most (the higher one wins a tie).
      const most = Math.max(...dist);
      const goTo = n ? { stars: [5, 4, 3, 2, 1].find((k) => dist[k - 1] === most), pct: Math.round(most / n * 100) } : null;
      // Happiest and grumpiest weekday (needs ratings on at least two different weekdays that differ).
      const WD = ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"];
      const byWd = {};
      rows.forEach((r) => { const [y, m, d] = r.day.split("-").map(Number); const w = new Date(y, m - 1, d).getDay(); (byWd[w] = byWd[w] || []).push(r.stars); });
      const wds = Object.entries(byWd).map(([w, xs]) => ({ day: WD[w], avg: xs.reduce((a, b) => a + b, 0) / xs.length, n: xs.length }));
      wds.sort((a, b) => b.avg - a.avg);
      const moods = wds.length >= 2 && wds[0].avg - wds[wds.length - 1].avg >= 0.5 ? { happy: wds[0], grumpy: wds[wds.length - 1] } : null;
      // When they usually rate (median time of day, local).
      const mins = rows.map((r) => { const t = new Date(r.at); return isNaN(t) ? null : t.getHours() * 60 + t.getMinutes(); }).filter((x) => x != null).sort((a, b) => a - b);
      const usualTime = mins.length >= 2 ? mins[Math.floor(mins.length / 2)] : null;
      // Called it: within a quarter biscuit of where the office landed (on lunches with 3+ ratings).
      const calledIt = rows.filter((r) => r.dayN >= 3 && Math.abs(r.gap) <= 0.25).length;
      // First to rate: their rating came in before anyone else's that day.
      const firsts = rows.filter((r) => { const first = votes.filter((v) => v.day === r.day).sort((a, b) => String(a.updated_at).localeCompare(String(b.updated_at)))[0]; return first && ids.has(first.voter_id); }).length;
      // Review length in words.
      const wordsList = rows.filter((r) => r.comment).map((r) => r.comment.split(/\s+/).filter(Boolean).length);
      const words = wordsList.length ? Math.round(wordsList.reduce((a, b) => a + b, 0) / wordsList.length) : 0;
      // More generous than X% of people with 3+ visible ratings.
      const avgs = [];
      people.forEach((q) => { if (q === p) return; const xs = [...q.ratings.values()].filter((v) => !isHidden(v.day)); if (xs.length >= 3) avgs.push(xs.reduce((t, v) => t + v.stars, 0) / xs.length); });
      const generous = n >= 3 && avgs.length >= 2 ? Math.round(avgs.filter((a) => a < avg).length / avgs.length * 100) : null;
      // Most agreed-with review (net up votes), if any got a vote.
      const netOf = (r) => reactions.filter((x) => x.day === r.day && ids.has(x.rated_voter_id)).reduce((t, x) => t + x.value, 0);
      const bestReview = rows.filter((r) => r.comment).map((r) => Object.assign({}, r, { net: netOf(r) })).filter((r) => r.net > 0).sort((a, b) => b.net - a.net || newest(a, b))[0] || null;
      // Least alike (only when it's actually further than the twin).
      let opposite = null;
      people.forEach((q) => {
        if (q === p) return;
        const c = compare(p, q);
        if (c && c.shared >= MIN_SHARED && (!opposite || c.gap > opposite.gap)) opposite = { name: display(q), key: q.key, pct: similarity(c.gap), gap: c.gap, shared: c.shared };
      });
      if (opposite && twins.length && opposite.pct >= twins[0].pct) opposite = null;
      const ghosts = absences.filter((a) => ids.has(a.voter_id) && a.ghost && !isHidden(a.day)).length;

      // Badges, earned from the numbers above.
      const streak = streaks.get(key) || 0, badges = [];
      if (streak >= 5) badges.push({ icon: "🔥", title: "On fire", why: streak + " lunches in a row" });
      if (firsts >= 2) badges.push({ icon: "⏱️", title: "Early bird", why: "First to rate " + firsts + " lunches" });
      if (calledIt >= 2) badges.push({ icon: "🎯", title: "Called it", why: "Landed on the office average " + calledIt + " times" });
      if (dist[4] >= 3) badges.push({ icon: "⭐", title: "Generous soul", why: "Handed out " + dist[4] + " perfect 5s" });
      if (n >= 5 && !dist[4]) badges.push({ icon: "🧐", title: "Hard to impress", why: "Never given a 5" });
      if (words >= 12) badges.push({ icon: "✍️", title: "Wordsmith", why: "Reviews average " + words + " words" });
      if (bestReview && bestReview.net >= 3) badges.push({ icon: "📣", title: "Crowd pleaser", why: "A review with +" + bestReview.net + " up votes" });
      if (ghosts >= 2) badges.push({ icon: "👻", title: "Ghost voter", why: ghosts + " ghost votes from out of office" });

      return { key, name: display(p), realName: p.name || "Someone", isMe: p === me, ids: [...p.ids], streak,
        rated: n, out: [...p.out].filter((d) => !isHidden(d)).length, avg, office, diff, offBy, dist, favorites, least, hotTakes, reviews,
        match, twins, opposite, agreed, style, goTo, moods, usualTime, calledIt, firsts, words, generous, bestReview, ghosts, badges };
    }
    // Everyone with something to show, most active first (for the "everyone" row).
    const everyone = () => [...people.values()].map((p) => ({ key: p.key, name: display(p), realName: p.name, id: [...p.ids][0], isMe: p === me,
      n: [...p.ratings.keys()].filter((d) => !isHidden(d)).length }))
      .filter((x) => x.n > 0).sort((a, b) => b.isMe - a.isMe || b.n - a.n || a.name.localeCompare(b.name));
    const keyOf = (id, name) => { const k = personKey(id, name); return people.has(k) ? k : null; };

    return { streakFor, myStreak: me ? streaks.get(me.key) || 0 : 0, taste, recap, profile, everyone, keyOf, personKey };
  }

  window.LunchInsights = { build, weighted, PRIOR };
})();

# Demo runbook and pitch

## Three minute pitch

**The hook (20s).** Blackjack is the only game on a casino floor with a mathematically
correct answer for every single hand. Almost nobody plays it correctly. The house edge on a
perfect player is about half a percent. On an average player it is closer to two. That gap
is not luck, it is unlearned information.

**The problem (25s).** Today you learn this from a laminated chart. A chart cannot tell you
when you are wrong. It cannot track what has already left the shoe. And it cannot teach the
part that actually matters, which is the eighteen hands where the correct play flips based
on the count and the chart you memorised is now wrong.

**The product (45s).** Take Back the House watches the table and reconstructs the shoe.
Deal a real deck into it. It maintains the Hi-Lo running and true count, evaluates every
hand against a complete 6-deck strategy table, and coaches you live: the correct action, the
reason, and a running accuracy score broken down by hard totals, soft totals, pairs, and
deviations. You guess first, then it reveals. That is the loop that builds recall.

**The demo (60s).** Run it. See below.

**The depth (20s).** The engine is 1,200 lines of pure TypeScript with 211 tests. Not a
condensed heuristic: every cell of hard 5 through 21, soft A2 through A10, and all ten pair
rows, checked against a published chart. While building it we caught two wrong cells from an
AI-summarised source. Both are now regression tests. The Illustrious 18 ship with correct
directions, including the five that fire when the count drops below the index rather than
above it, which is where most implementations are silently backwards.

**The close (20s).** Card counting is the demo, not the market. The engine is a real-time
decision coach for a game with a known correct answer and a live hidden state. That shape
recurs: dealer training for casinos who want their own staff sharper, poker and trading
where the same guess-then-reveal loop builds intuition, and any domain where a learner needs
to be told not just what to do but why, in the moment.

## Stage demo, roughly 60 seconds

Setup before you go on:

1. `npm run dev`, browser at `http://localhost:3000`, projector mirrored.
2. Real deck out of the box and shuffled. You only need about ten cards.
3. Optional: Pi powered, `python3 pi/pager.py` running, `PI_PAGER_URL` exported, pager in a
   judge's hand. **If the Pi is not up, do not mention it and do not touch it.** The app runs
   simulated and nothing on screen changes.

The run:

1. **Deal a hand.** Player gets a card, dealer gets the upcard, player gets a second card.
   Type them or tap the rank grid. Say out loud what you are doing: "this is a real deck,
   nothing is pre-loaded."
2. **Let it coach.** Point at the correct action and read the reason line aloud. Say that
   the count in the corner is moving with every card that leaves the shoe.
3. **Guess wrong on purpose, once.** Click the wrong action. The score drops, the pager
   double-buzzes in the judge's hand. This is the moment that lands, because they feel it.
4. **Land a deviation.** The strongest single beat in the demo. Get the count positive, then
   deal 16 against a dealer 10. The chart says hit. The engine says stand, badges it as a
   count deviation, and names the index play. Say: "this is the hand that separates someone
   who memorised a chart from someone who actually has an edge, and it is one of eighteen."
5. **Show the score.** Accuracy, streak, and the per-category breakdown. Say: "it knows you
   have basic strategy cold and that you are still missing index plays."

If you have 15 spare seconds, run `npm test` in a second terminal and let 211 passing tests
sit on screen while you talk.

## Failure modes and what to do

| What breaks | What you do |
| --- | --- |
| Pi is not responding | Nothing. Do not mention hardware. The app is unchanged. |
| Wi-Fi is down | Nothing. Everything runs locally, no network calls in the trainer loop. |
| You mistype a card | Backspace on an empty input undoes the last card. Keep talking. |
| Card entry feels slow on stage | Use the rank grid instead of typing. Same result. |
| Someone asks if this is for cheating | Answer directly. See below. |

## The question you will get asked

Someone will ask whether this is a cheating device. Answer it head on rather than dodging,
because the honest answer is stronger than the dodge.

Counting cards in your head is legal. Using a concealed device to do it is a felony in
Nevada under NRS 465.075 and illegal in most gaming jurisdictions. That is exactly why this
is built as a training tool with an openly held pager and no concealed or player-worn
output. You learn on a kitchen table with a real deck, and what you walk into a casino with
is your own memory. We scoped out player identification, biometrics, and any wearable output
on purpose, and it is written into the repo conventions in `.cursorrules`.

That answer is worth rehearsing, because a judge who hears it delivered confidently reads
it as good product judgment rather than a liability.

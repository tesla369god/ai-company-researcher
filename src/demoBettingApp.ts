import { BettingApp } from "./bettingApp.js";

const app = new BettingApp();
app.createUser("player-1", 250);

app.createMatchup({
  id: "nba-1",
  homeTeam: "Lakers",
  awayTeam: "Celtics",
  startsAt: new Date("2026-02-14T20:00:00.000Z"),
  odds: {
    home: +130,
    away: -140,
  },
});

app.createMatchup({
  id: "nfl-1",
  homeTeam: "Chiefs",
  awayTeam: "Bills",
  startsAt: new Date("2026-02-15T16:30:00.000Z"),
  odds: {
    home: -115,
    away: +105,
  },
});

const bet = app.placeBet("player-1", 25, [
  { matchupId: "nba-1", side: "home" },
  { matchupId: "nfl-1", side: "away" },
]);

console.log("Placed bet:", bet);
console.log("Balance after stake:", app.getBalance("player-1"));

app.settleMatch({ matchupId: "nba-1", winner: "home" });
app.settleMatch({ matchupId: "nfl-1", winner: "away" });

const settled = app.settleBet(bet.id);
console.log("Settled bet:", settled);
console.log("Final balance:", app.getBalance("player-1"));

import { describe, expect, test } from "@jest/globals";
import { BettingApp } from "../../bettingApp.js";

describe("BettingApp", () => {
  test("places and settles a winning straight bet", () => {
    const app = new BettingApp();
    app.createUser("u1", 100);

    app.createMatchup({
      id: "m1",
      homeTeam: "Lions",
      awayTeam: "Bears",
      startsAt: new Date("2026-01-01T10:00:00.000Z"),
      odds: {
        home: -110,
        away: +120,
      },
    });

    const bet = app.placeBet("u1", 50, [{ matchupId: "m1", side: "home" }]);

    expect(app.getBalance("u1")).toBe(50);
    expect(bet.potentialPayout).toBe(95.45);

    app.settleMatch({ matchupId: "m1", winner: "home" });
    const settled = app.settleBet(bet.id);

    expect(settled.status).toBe("won");
    expect(app.getBalance("u1")).toBe(145.45);
  });

  test("supports parlay pricing and settling", () => {
    const app = new BettingApp();
    app.createUser("u2", 200);

    app.createMatchup({
      id: "m1",
      homeTeam: "A",
      awayTeam: "B",
      startsAt: new Date("2026-01-02T10:00:00.000Z"),
      odds: {
        home: +150,
        away: -170,
      },
    });

    app.createMatchup({
      id: "m2",
      homeTeam: "C",
      awayTeam: "D",
      startsAt: new Date("2026-01-03T10:00:00.000Z"),
      odds: {
        home: -120,
        away: +100,
      },
    });

    const bet = app.placeBet("u2", 40, [
      { matchupId: "m1", side: "home" },
      { matchupId: "m2", side: "away" },
    ]);

    expect(bet.potentialPayout).toBe(200);

    app.settleMatch({ matchupId: "m1", winner: "home" });
    app.settleMatch({ matchupId: "m2", winner: "away" });

    const settled = app.settleBet(bet.id);

    expect(settled.status).toBe("won");
    expect(app.getBalance("u2")).toBe(360);
  });

  test("does not settle bet until all leg results are available", () => {
    const app = new BettingApp();
    app.createUser("u3", 150);
    app.createMatchup({
      id: "m1",
      homeTeam: "A",
      awayTeam: "B",
      startsAt: new Date("2026-01-02T10:00:00.000Z"),
      odds: {
        home: -110,
        away: +110,
      },
    });

    app.createMatchup({
      id: "m2",
      homeTeam: "C",
      awayTeam: "D",
      startsAt: new Date("2026-01-03T10:00:00.000Z"),
      odds: {
        home: -120,
        away: +100,
      },
    });

    const bet = app.placeBet("u3", 50, [
      { matchupId: "m1", side: "away" },
      { matchupId: "m2", side: "away" },
    ]);

    app.settleMatch({ matchupId: "m1", winner: "away" });
    const unsettled = app.settleBet(bet.id);

    expect(unsettled.status).toBe("open");
    expect(app.getBalance("u3")).toBe(100);
  });
});

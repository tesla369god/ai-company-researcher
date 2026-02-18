export type BetSide = "home" | "away";
export type BetStatus = "open" | "won" | "lost" | "void";

export interface Matchup {
  id: string;
  homeTeam: string;
  awayTeam: string;
  startsAt: Date;
  odds: {
    home: number;
    away: number;
  };
}

export interface BetLeg {
  matchupId: string;
  side: BetSide;
}

export interface PlacedBet {
  id: string;
  userId: string;
  stake: number;
  legs: BetLeg[];
  potentialPayout: number;
  status: BetStatus;
  createdAt: Date;
}

export interface SettledMatchResult {
  matchupId: string;
  winner: BetSide;
}

export class BettingApp {
  private readonly users = new Map<string, number>();
  private readonly matchups = new Map<string, Matchup>();
  private readonly bets = new Map<string, PlacedBet>();
  private readonly settledResults = new Map<string, BetSide>();

  createUser(userId: string, initialBalance = 0): void {
    this.assertPositiveOrZero(initialBalance, "Initial balance");
    this.users.set(userId, initialBalance);
  }

  getBalance(userId: string): number {
    this.assertUserExists(userId);
    return this.users.get(userId) ?? 0;
  }

  deposit(userId: string, amount: number): number {
    this.assertPositive(amount, "Deposit amount");
    this.assertUserExists(userId);
    const updatedBalance = this.getBalance(userId) + amount;
    this.users.set(userId, updatedBalance);
    return updatedBalance;
  }

  createMatchup(matchup: Matchup): void {
    if (this.matchups.has(matchup.id)) {
      throw new Error(`Matchup already exists: ${matchup.id}`);
    }

    this.assertAmericanOdds(matchup.odds.home, "home");
    this.assertAmericanOdds(matchup.odds.away, "away");

    this.matchups.set(matchup.id, matchup);
  }

  listMatchups(): Matchup[] {
    return [...this.matchups.values()];
  }

  placeBet(userId: string, stake: number, legs: BetLeg[]): PlacedBet {
    this.assertPositive(stake, "Stake");
    this.assertUserExists(userId);

    if (legs.length === 0) {
      throw new Error("At least one leg is required");
    }

    const currentBalance = this.getBalance(userId);
    if (currentBalance < stake) {
      throw new Error("Insufficient balance");
    }

    const decimalOdds = legs.map((leg) => {
      const matchup = this.matchups.get(leg.matchupId);
      if (!matchup) {
        throw new Error(`Unknown matchup id: ${leg.matchupId}`);
      }

      return this.toDecimalOdds(matchup.odds[leg.side]);
    });

    const parlayDecimalOdds = decimalOdds.reduce((acc, value) => acc * value, 1);

    const bet: PlacedBet = {
      id: `bet_${this.bets.size + 1}`,
      userId,
      stake,
      legs,
      potentialPayout: this.roundCurrency(stake * parlayDecimalOdds),
      status: "open",
      createdAt: new Date(),
    };

    this.bets.set(bet.id, bet);
    this.users.set(userId, this.roundCurrency(currentBalance - stake));

    return bet;
  }

  settleMatch(result: SettledMatchResult): void {
    if (!this.matchups.has(result.matchupId)) {
      throw new Error(`Unknown matchup id: ${result.matchupId}`);
    }

    this.settledResults.set(result.matchupId, result.winner);
  }

  settleBet(betId: string): PlacedBet {
    const bet = this.bets.get(betId);
    if (!bet) {
      throw new Error(`Unknown bet id: ${betId}`);
    }

    if (bet.status !== "open") {
      return bet;
    }

    const legResults = bet.legs.map((leg) => this.settledResults.get(leg.matchupId));

    if (legResults.some((result) => result === undefined)) {
      return bet;
    }

    const didWin = bet.legs.every((leg, index) => leg.side === legResults[index]);
    bet.status = didWin ? "won" : "lost";

    if (didWin) {
      const updatedBalance = this.roundCurrency(this.getBalance(bet.userId) + bet.potentialPayout);
      this.users.set(bet.userId, updatedBalance);
    }

    this.bets.set(bet.id, bet);
    return bet;
  }

  listBets(userId: string): PlacedBet[] {
    this.assertUserExists(userId);
    return [...this.bets.values()].filter((bet) => bet.userId === userId);
  }

  private toDecimalOdds(americanOdds: number): number {
    return americanOdds > 0
      ? 1 + americanOdds / 100
      : 1 + 100 / Math.abs(americanOdds);
  }

  private assertUserExists(userId: string): void {
    if (!this.users.has(userId)) {
      throw new Error(`Unknown user: ${userId}`);
    }
  }

  private assertPositive(amount: number, label: string): void {
    if (amount <= 0) {
      throw new Error(`${label} must be greater than 0`);
    }
  }

  private assertPositiveOrZero(amount: number, label: string): void {
    if (amount < 0) {
      throw new Error(`${label} must be greater than or equal to 0`);
    }
  }

  private assertAmericanOdds(odds: number, side: BetSide): void {
    if (odds === 0 || odds < -10000 || odds > 10000) {
      throw new Error(`Invalid American odds for ${side}: ${odds}`);
    }
  }

  private roundCurrency(value: number): number {
    return Math.round(value * 100) / 100;
  }
}

export type DrawDay = "miercoles" | "sabado";

export type DrawResult = {
  date: string;
  day: DrawDay;
  numbers: number[];
  plus: number;
  source?: string;
};

export type Play = {
  id: number;
  numbers: number[];
  plus: number;
};

export type RecommendedPlay = Play & {
  score: number;
  profile: "fuerte" | "equilibrada" | "exploratoria";
  daySupportCount: number;
};

export type PortfolioScope = "mismo-dia" | "historial-completo";

export type PortfolioPlay = RecommendedPlay & {
  scope: PortfolioScope;
  previousDrawRepeats: number;
  previousSameDayRepeats: number;
  inRangeCount: number;
  p1p3Nearby: number;
  positionalDelayAlert: string | null;
  explanation: string;
};

export type ThirtyPlayPortfolio = {
  targetDate: string;
  targetDay: DrawDay;
  generatedAt: string;
  algorithmVersion?: string;
  plusTopFive?: number[];
  plays: PortfolioPlay[];
  exposure: Array<{ number: number; count: number }>;
  prizes?: LotoPrizeRule[];
  prizeRecord?: { recordedAt: string; draw: DrawResult; summary: ThirtyPlayPrizeSummary };
};

export type LotoPrizeRule = { matches: number; plus: boolean; amount: number; label: string };

export type ThirtyPlayPrizeGroup = {
  matches: number;
  plusMatched: boolean;
  amount: number;
  label: string;
  count: number;
  total: number;
};

export type ThirtyPlayPrizeSummary = {
  groups: ThirtyPlayPrizeGroup[];
  winningPlays: number;
  total: number;
};


export type DayFilter = DrawDay | "todos";

export type SimulationResult = {
  play: Play;
  matchedNumbers: number[];
  plusMatched: boolean;
  score: number;
};

export type LaPrimeraSession = "dia" | "noche";

export type LaPrimeraFilter = LaPrimeraSession | "todos";

export type LaPrimeraDraw = {
  date: string;
  session: LaPrimeraSession;
  number: number;
  drawId?: number;
  source?: string;
  verification?: "provisional" | "confirmed";
  provisionalSource?: string;
};

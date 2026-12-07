import { isReadOnlyDeployment } from "./deployment-mode.ts";
import { readDataFile, compareAndSwapDataFile } from "./data-file-store.ts";
import { retryStorageConflict, StorageConflictError } from "./storage-conflict.ts";
import { buildThirtyPlayPortfolio, thirtyPlayAlgorithmVersion, virtualPrizeTable } from "./game.ts";
import { canGenerateLotoPortfolio } from "./draw-schedule.ts";
import { assertLotoHistoryTransition, freezeLotoPrizeRecords, lotoPortfolioHistorySchema } from "./loto-snapshot.ts";
import { drawSchema, lotoResultsSchema } from "./validation.ts";
import type { DrawResult, ThirtyPlayPortfolio } from "./types.ts";

const portfolioRepoPath = "data/portfolio-history.json";

async function readPortfolios(): Promise<ThirtyPlayPortfolio[]> {
  try {
    const raw = await readDataFile(portfolioRepoPath, true);
    if (raw === null) return [];
    const parsed = JSON.parse(raw);
    lotoPortfolioHistorySchema.parse(parsed);
    return parsed;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

export async function readSavedPortfolios() {
  return readPortfolios();
}

type LotoStorage = { read: () => Promise<ThirtyPlayPortfolio[]>; write: (portfolios: ThirtyPlayPortfolio[], previous: ThirtyPlayPortfolio[]) => Promise<void> };
export function createLotoPortfolioStore(storage: LotoStorage, build = buildThirtyPlayPortfolio, clock = () => new Date()) {
  const read = async (saved?: ThirtyPlayPortfolio[]) => {
    const portfolios = saved ?? await storage.read();
    lotoPortfolioHistorySchema.parse(portfolios);
    return portfolios;
  };
  const persist = async (previous: ThirtyPlayPortfolio[], next: ThirtyPlayPortfolio[]) => {
    assertLotoHistoryTransition(previous, next, clock());
    await storage.write(next, previous);
  };
  const recordPrizes = async (results: DrawResult[]) => retryStorageConflict(async () => {
    const valid = lotoResultsSchema.parse(results);
    const previous = await read();
    const frozen = freezeLotoPrizeRecords(previous, valid, clock());
    if (frozen.some((p, index) => p !== previous[index])) await persist(previous, frozen);
    return frozen;
  });
  const getOrCreate = async (targetDate: string, results: DrawResult[], saved?: ThirtyPlayPortfolio[], readOnly = false) => retryStorageConflict(async attempt => {
    drawSchema.shape.date.parse(targetDate);
    const valid = lotoResultsSchema.parse(results);
    const previous = await read(attempt === 0 ? saved : undefined);
    const portfolios = readOnly ? previous : freezeLotoPrizeRecords(previous, valid, clock());
    const existing = portfolios.find(p => p.targetDate === targetDate);
    if (readOnly) return existing ?? null;
    const latestResultDate = valid[0]?.date ?? "";
    const canGenerate = canGenerateLotoPortfolio(targetDate, clock()) && !valid.some(draw => draw.date === targetDate);
    const shouldRegenerate = canGenerate && existing && targetDate > latestResultDate && existing.algorithmVersion !== thirtyPlayAlgorithmVersion;
    if ((existing && !shouldRegenerate) || !canGenerate) {
      if (portfolios.some((p, index) => p !== previous[index])) await persist(previous, portfolios);
      return existing ?? null;
    }
    const portfolio = { ...build(valid, targetDate), prizes: structuredClone(virtualPrizeTable) };
    if (portfolio.targetDate !== targetDate) throw new Error("La cartera generada no corresponde a la fecha solicitada.");
    if (!canGenerateLotoPortfolio(targetDate, clock())) throw new Error("Cerró la generación de Loto Más antes de guardar la cartera.");
    await persist(previous, [...portfolios.filter(item => item.targetDate !== targetDate), portfolio]);
    return portfolio;
  });
  return { getOrCreate, recordPrizes };
}

async function writePortfolios(portfolios: ThirtyPlayPortfolio[], previous: ThirtyPlayPortfolio[]) {
  const raw = await readDataFile(portfolioRepoPath, true);
  const current = raw === null ? [] : JSON.parse(raw);
  if (JSON.stringify(current) !== JSON.stringify(previous)) throw new StorageConflictError();
  const content = `${JSON.stringify([...portfolios].sort((a, b) => b.targetDate.localeCompare(a.targetDate)), null, 2)}\n`;
  await compareAndSwapDataFile(portfolioRepoPath, content, raw, "Save Loto Mas 30-play portfolio");
}

const store = createLotoPortfolioStore({ read: readPortfolios, write: writePortfolios });
export const getOrCreatePortfolio = (targetDate: string, results: DrawResult[], saved?: ThirtyPlayPortfolio[]) => store.getOrCreate(targetDate, results, saved, isReadOnlyDeployment());
export const recordLotoPrizes = (results: DrawResult[]) => isReadOnlyDeployment() ? Promise.resolve([]) : store.recordPrizes(results);

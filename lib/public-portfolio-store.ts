import { isReadOnlyDeployment } from "./deployment-mode.ts";
import { createPublicIndexStore, buildPublicKinoIndex } from "./portfolio-index.ts";
import { readDataFile, compareAndSwapDataFile } from "./data-file-store.ts";
import { readKinoSnapshots, readSavedKinoSnapshot } from "./super-kino-portfolio-store.ts";
import { readKinoResults } from "./super-kino-store";
import { isKinoNoDraw, kinoClock, kinoDrawMinutes, kinoExpectedDate, kinoTargetDate, shiftKinoDate } from "./super-kino-clock.ts";
import type { KinoDraw } from "./super-kino.ts";

const store = createPublicIndexStore({
  read: file => readDataFile(file, true),
  write: (file, content, previous) => compareAndSwapDataFile(file, content, previous, "Publish portfolio calendar indexes")
});

export async function publishPortfolioIndexes() {
  if (isReadOnlyDeployment()) throw new Error("La publicación solo está disponible en el trabajador automático.");
  const [kino, results] = await Promise.all([readKinoSnapshots(), readKinoResults()]);
  const index = buildPublicKinoIndex(kino, results);
  await store.publishKino(index);
  return { kino: index.sourceVersion };
}

export async function readPublicKinoPortfolio(results: KinoDraw[], now = new Date()) {
  const index = await store.readKino();
  const clock = kinoClock(now);
  const pendingDate = !isKinoNoDraw(clock.date) && clock.minutes >= kinoDrawMinutes(clock.date) - 5 ? clock.date : kinoExpectedDate(now);
  const waitingForResult = !results.some(d => d.date === pendingDate);
  let target = kinoTargetDate(now);
  if (results.some(d => d.date === target)) target = shiftKinoDate(target, 1);
  const currentDate = waitingForResult ? pendingDate : target;
  const [current, latest] = await Promise.all([readSavedKinoSnapshot(currentDate), index.latestDate ? readSavedKinoSnapshot(index.latestDate) : null]);
  return { current, latest, snapshots: index.snapshots, waitingForResult, sourceVersion: index.sourceVersion };
}

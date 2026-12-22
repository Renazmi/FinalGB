import jsonfile from "jsonfile";
import moment from "moment";
import { simpleGit } from "simple-git";

const path = "./data.json";
const git = simpleGit();

const startDate = moment("2026-02-01").startOf("day");
const endDate = moment("2026-12-17").startOf("day");

const writeJson = (filePath, payload) =>
  new Promise((resolve, reject) => {
    jsonfile.writeFile(filePath, payload, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });

const makeCommitAt = async (targetMoment) => {
  const date = targetMoment.format();
  await writeJson(path, { date });
  await git.add([path]);
  const res = await git.commit(date, { "--date": date });
  console.log(`Committed (${targetMoment.format("YYYY-MM-DD HH:mm:ss")}):`, res.commit);
};

const monthWeight = (monthIndex) => {
  const weights = [0.8, 0.9, 1.05, 0.95, 0.88, 0.9, 0.85, 1.0, 1.12, 1.05, 1.0, 1.18];
  return weights[monthIndex] ?? 1;
};

// Shorter, less frequent lulls so wide gray bands don't linger
const pickArc = () => {
  const r = Math.random();
  if (r < 0.05) return { type: "away", days: 2 + Math.floor(Math.random() * 2) };
  if (r < 0.24) return { type: "lull", days: 2 + Math.floor(Math.random() * 4) };
  if (r < 0.78) return { type: "steady", days: 4 + Math.floor(Math.random() * 7) };
  return { type: "crunch", days: 2 + Math.floor(Math.random() * 4) };
};

const commitsForDay = (arcType, dayOfWeek, mWeight) => {
  const isSun = dayOfWeek === 0;
  const isSat = dayOfWeek === 6;
  const r = Math.random();

  if (arcType === "away") {
    if (isSun) return 0;
    if (isSat) return r < 0.75 ? 0 : 1;
    return r < 0.55 ? 0 : 1;
  }

  if (arcType === "lull") {
    if (isSun) return r < 0.72 ? 0 : 1;
    if (isSat) return r < 0.52 ? 0 : r < 0.9 ? 1 : 2;
    if (r < 0.28) return 0;
    if (r < 0.76) return 1;
    return 2;
  }

  if (arcType === "crunch") {
    const boost = Math.min(1.2, Math.max(0.85, mWeight));
    if (isSun) return r < 0.35 ? 0 : r < 0.75 ? 1 : r < 0.94 ? 3 : 4;
    if (isSat) return r < 0.22 ? 0 : r < 0.55 ? 2 : r < 0.85 ? 4 : 6;
    if (r < 0.06 / boost) return 0;
    if (r < 0.22) return 1;
    if (r < 0.48) return 3;
    if (r < 0.78) return 5;
    if (r < 0.94) return 7;
    return 8;
  }

  if (isSun) return r < 0.62 ? 0 : r < 0.92 ? 1 : 2;
  if (isSat) return r < 0.42 ? 0 : r < 0.80 ? 1 : r < 0.95 ? 2 : 4;
  if (r < 0.14) return 0;
  if (r < 0.54) return 1;
  if (r < 0.80) return 2;
  if (r < 0.92) return 3;
  if (r < 0.98) return 5;
  return 7;
};

const hourForCommit = (dayOfWeek, arcType) => {
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  const r = Math.random();

  if (arcType === "crunch" && r > 0.84) return 21 + Math.floor(Math.random() * 3);
  if (isWeekend) return r < 0.55 ? 13 + Math.floor(Math.random() * 5) : 18 + Math.floor(Math.random() * 5);
  if (r < 0.28) return 9 + Math.floor(Math.random() * 3);
  if (r < 0.74) return 13 + Math.floor(Math.random() * 5);
  return 19 + Math.floor(Math.random() * 4);
};

const run = async () => {
  const current = startDate.clone();
  let total = 0;
  let arc = pickArc();

  while (current.isSameOrBefore(endDate, "day")) {
    if (arc.days <= 0) arc = pickArc();
    arc.days--;

    const dow = current.day();
    const mWeight = monthWeight(current.month());
    const count = commitsForDay(arc.type, dow, mWeight);

    if (count > 0) {
      const stamps = [];
      for (let i = 0; i < count; i++) {
        stamps.push(
          current
            .clone()
            .hour(hourForCommit(dow, arc.type))
            .minute(Math.floor(Math.random() * 60))
            .second(Math.floor(Math.random() * 60))
        );
      }
      stamps.sort((a, b) => a.valueOf() - b.valueOf());

      for (const stamped of stamps) {
        await makeCommitAt(stamped);
        total++;
      }
    }

    current.add(1, "day");
  }

  console.log(`Total commits created: ${total}`);
  const pushResult = await git.push("origin", "main", ["--force"]);
  console.log("Pushed to origin/main:", JSON.stringify(pushResult.remoteMessages || pushResult));
};

run().catch((err) => console.error("Failed:", err));

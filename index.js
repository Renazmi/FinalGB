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
  const weights = [0.7, 0.85, 1.05, 0.9, 0.75, 0.8, 0.65, 0.95, 1.15, 1.0, 0.85, 1.2];
  return weights[monthIndex] ?? 1;
};

const pickArc = () => {
  const r = Math.random();
  if (r < 0.12) return { type: "away", days: 3 + Math.floor(Math.random() * 5) };
  if (r < 0.34) return { type: "lull", days: 3 + Math.floor(Math.random() * 6) };
  if (r < 0.80) return { type: "steady", days: 4 + Math.floor(Math.random() * 8) };
  return { type: "crunch", days: 2 + Math.floor(Math.random() * 4) };
};

const commitsForDay = (arcType, dayOfWeek, mWeight) => {
  const isSun = dayOfWeek === 0;
  const isSat = dayOfWeek === 6;
  const r = Math.random();

  if (arcType === "away") {
    if (isSun || isSat) return 0;
    return r < 0.88 ? 0 : 1;
  }

  if (arcType === "lull") {
    if (isSun) return r < 0.9 ? 0 : 1;
    if (isSat) return r < 0.78 ? 0 : 1;
    if (r < 0.58) return 0;
    if (r < 0.88) return 1;
    return 2;
  }

  if (arcType === "crunch") {
    const boost = Math.min(1.25, Math.max(0.75, mWeight));
    if (isSun) return r < 0.45 ? 0 : r < 0.8 ? 2 : 3;
    if (isSat) return r < 0.3 ? 0 : r < 0.65 ? 2 : r < 0.9 ? 4 : 5;
    if (r < 0.10 / boost) return 0;
    if (r < 0.26) return 1;
    if (r < 0.48) return 3;
    if (r < 0.75) return 5;
    if (r < 0.92) return 7;
    return 9;
  }

  if (isSun) return r < 0.82 ? 0 : r < 0.96 ? 1 : 2;
  if (isSat) return r < 0.62 ? 0 : r < 0.88 ? 1 : 3;
  if (r < 0.28) return 0;
  if (r < 0.60) return 1;
  if (r < 0.80) return 2;
  if (r < 0.92) return 4;
  if (r < 0.98) return 6;
  return 8;
};

const hourForCommit = (dayOfWeek, arcType) => {
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  const r = Math.random();

  if (arcType === "crunch" && r > 0.85) return 21 + Math.floor(Math.random() * 3);
  if (isWeekend) return r < 0.55 ? 13 + Math.floor(Math.random() * 5) : 18 + Math.floor(Math.random() * 5);
  if (r < 0.25) return 9 + Math.floor(Math.random() * 3);
  if (r < 0.72) return 13 + Math.floor(Math.random() * 5);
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

const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { FieldPath, getFirestore } = require("firebase-admin/firestore");
const { onRequest } = require("firebase-functions/v2/https");
const { defineString } = require("firebase-functions/params");
const { addHit, day, isOwner, parseHit } = require("./count");

initializeApp();
const db = getFirestore();
const owner = defineString("VISITS_OWNER");

exports.visits = onRequest({ region: "us-central1", maxInstances: 3, memory: "256MiB" }, async (req, res) => {
  res.set("Cache-Control", "private, no-store");

  if (req.method === "POST") {
    const hit = parseHit((req.rawBody ?? "").toString(), req.get("user-agent"), req.get("origin"));
    if (hit) {
      const doc = db.collection("visits").doc(day(new Date()));
      await db.runTransaction(async (tx) => tx.set(doc, addHit((await tx.get(doc)).data(), hit)));
    }
    res.status(204).end();
    return;
  }

  const token = (req.get("authorization") ?? "").replace(/^Bearer /, "");
  const user = token && await getAuth().verifyIdToken(token).catch(() => null);
  if (req.method !== "GET" || !user || !isOwner(user, owner.value())) {
    res.status(404).end();
    return;
  }
  const since = day(new Date(Date.now() - 89 * 86400000));
  const found = await db.collection("visits").where(FieldPath.documentId(), ">=", since).get();
  res.json({ today: day(new Date()), days: found.docs.map((doc) => ({ date: doc.id, ...doc.data() })) });
});

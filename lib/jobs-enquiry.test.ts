// The quote form passes each enquiry on to Clockwork Jobs with the business key, and never
// breaks the form when the app is off, slow or down.
import { test } from "node:test";
import assert from "node:assert/strict";
import { enquiryPayload, sendToJobs } from "../functions/_lib/jobs-enquiry.js";

const fields = { name: "Tess Tapley", phone: "07700 900321", email: "", postcode: "SK6 4AB", job: "Plumbing jobs", message: "Kitchen tap dripping", bestTime: "Evenings" };

test("no key: switched off, nothing sent", async () => {
  let called = false;
  assert.equal(await sendToJobs(fields, {}, async () => { called = true; return new Response("{}"); }), "off");
  assert.equal(called, false);
});

test("with a key: posts the enquiry, signed", async () => {
  let seen: { url: string; init: RequestInit } | null = null;
  const r = await sendToJobs(fields, { JOBS_ENQUIRY_KEY: "lyme.secret", JOBS_APP_URL: "https://jobs.example/" }, async (url: string, init: RequestInit) => { seen = { url, init }; return new Response("{}", { status: 200 }); });
  assert.equal(r, "sent");
  assert.equal(seen!.url, "https://jobs.example/api/enquiries");
  assert.equal((seen!.init.headers as Record<string, string>).authorization, "Bearer lyme.secret");
  assert.deepEqual(JSON.parse(String(seen!.init.body)), { ...enquiryPayload(fields), source: "Website form" });
});

test("the How soon answer goes to the app", () => {
  assert.equal(enquiryPayload({ ...fields, urgency: "Today, it's urgent" }).urgency, "Today, it's urgent");
  assert.equal(enquiryPayload(fields).urgency, "");
});

test("the heat pump make and model goes to the app, labelled, and stays off the message when blank", () => {
  const blank = enquiryPayload(fields);
  assert.equal(blank.heatPump, "");
  assert.equal(blank.message, fields.message);

  const given = enquiryPayload({ ...fields, heatPump: "Vaillant aroTHERM plus 5 kW" });
  assert.equal(given.heatPump, "Vaillant aroTHERM plus 5 kW");
  assert.equal(given.message, fields.message + "\n\nHeat pump make and model: Vaillant aroTHERM plus 5 kW");

  const full = enquiryPayload({ ...fields, message: "x".repeat(4000), heatPump: "Grant Aerona3" });
  assert.equal(full.heatPump, "Grant Aerona3");
  assert.equal(full.message, "x".repeat(4000));
});

test("app says no or is down: reported, never thrown", async () => {
  assert.equal(await sendToJobs(fields, { JOBS_ENQUIRY_KEY: "k" }, async () => new Response("{}", { status: 401 })), "failed: 401");
  assert.equal(await sendToJobs(fields, { JOBS_ENQUIRY_KEY: "k" }, async () => { throw new TypeError("fetch failed"); }), "failed: TypeError");
});

test("the enquiry email says how the hand-off went, in plain words", async () => {
  const { jobsStatusLine, buildRawEmail } = await import("../functions/_lib/quote-mail.js");
  assert.equal(jobsStatusLine("sent"), "Job app: in, as a new enquiry");
  assert.match(jobsStatusLine("off"), /not connected/);
  assert.match(jobsStatusLine("failed: 401"), /refused the key/);
  assert.match(jobsStatusLine("failed: TimeoutError"), /too slow/);
  // The body is base64 in the raw email, so decode the text part before looking.
  const raw = buildRawEmail({ ...fields, bestTime: "Any time" }, [], "sent");
  const b64 = raw.split("Content-Transfer-Encoding: base64\r\n\r\n")[1].split("\r\n--")[0].replace(/\r\n/g, "");
  assert.match(Buffer.from(b64, "base64").toString("utf8"), /Job app: in, as a new enquiry/);
});

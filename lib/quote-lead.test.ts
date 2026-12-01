import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { originAllowed, parseSubmission, buildRawEmail } from "../functions/_lib/quote-mail.js";

test("a chat quote uses the same checks as the contact form", async () => {
  const form = new FormData();
  form.set("name", "Ada Stone");
  form.set("phone", "07700 900123");
  form.set("email", "ada@example.com");
  form.set("postcode", "SK6 8AA");
  form.set("job", "Plumbing jobs");
  form.set("message", "From the site chat.\n\nDripping kitchen tap.");
  form.set("best_time", "Morning");
  form.set("consent", "yes");
  form.set("hp", "");
  const parsed = await parseSubmission(form);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.honeypot, false);
    assert.match(parsed.fields.message, /From the site chat/);
    assert.equal(parsed.fields.job, "Plumbing jobs");
  }
});

test("the quote form still refuses a workers.dev preview", () => {
  const preview = new Request("https://chat.lyme-plumbing.workers.dev/api/quote", {
    method: "POST",
    headers: { origin: "https://chat.lyme-plumbing.workers.dev" },
  });
  assert.equal(originAllowed(preview), false);
  const local = new Request("http://127.0.0.1:8787/api/quote", {
    method: "POST",
    headers: { origin: "http://127.0.0.1:8787" },
  });
  assert.equal(originAllowed(local), true);
  const live = new Request("https://lymeplumbing.co.uk/api/quote", {
    method: "POST",
    headers: { origin: "https://lymeplumbing.co.uk" },
  });
  assert.equal(originAllowed(live), true);
});

function quoteForm() {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    name: "Ada Stone",
    phone: "07700 900123",
    postcode: "SK6 8AA",
    job: "Heat pumps",
    message: "The pump is short cycling.",
    best_time: "Morning",
    consent: "yes",
    hp: "",
  })) form.set(key, value);
  return form;
}

function emailText(fields: Record<string, string>) {
  const raw = buildRawEmail(fields, [], "off");
  const b64 = raw.split("Content-Transfer-Encoding: base64\r\n\r\n")[1].split("\r\n--")[0].replace(/\r\n/g, "");
  return Buffer.from(b64, "base64").toString("utf8");
}

test("heat pump make and model is optional, and the email names it", async () => {
  const blank = await parseSubmission(quoteForm());
  assert.equal(blank.ok && blank.fields.heatPump, "");
  assert.match(emailText(blank.ok ? blank.fields : {}), /Heat pump make and model: \(not given\)/);

  const filled = quoteForm();
  filled.set("heat_pump", "  Vaillant aroTHERM plus 5 kW  ");
  const parsed = await parseSubmission(filled);
  assert.equal(parsed.ok && parsed.fields.heatPump, "Vaillant aroTHERM plus 5 kW");
  assert.match(emailText(parsed.ok ? parsed.fields : {}), /Heat pump make and model: Vaillant aroTHERM plus 5 kW/);
  assert.match(emailText(parsed.ok ? parsed.fields : {}), /The pump is short cycling\./);

  const odd = quoteForm();
  odd.set("heat_pump", "x".repeat(121));
  assert.equal((await parseSubmission(odd)).ok, false);
});

test("the quote forms show the heat pump make and model field", () => {
  const label = "Heat pump make and model (if you have one)";
  const hint = "For example Vaillant aroTHERM plus 5 kW. Not sure? Leave it blank.";
  const contact = readFileSync("public/contact/index.html", "utf8");
  const form = contact.slice(contact.indexOf('id="quote"'), contact.indexOf("</form>"));
  assert.equal(form.includes(label), true);
  assert.equal(form.includes(hint), true);
  assert.match(form, /name="heat_pump"(?![^>]*required)/);
  const widget = readFileSync("public/chat/widget.js", "utf8");
  assert.equal(widget.includes(label), true);
  assert.equal(widget.includes(hint), true);
  assert.match(widget, /name="heat_pump" maxlength="120"/);
});

test("'How soon do you need someone?' is passed on, checked, and optional for the chat", async () => {
  const base = () => { const f = new FormData(); for (const [k, v] of Object.entries({ name: "Una Urgent", phone: "07700 900654", postcode: "SK7 1AA", job: "Emergency plumbing", message: "Pipe burst", best_time: "Any time", consent: "yes", hp: "" })) f.set(k, v); return f; };
  const urgent = base(); urgent.set("urgency", "Today, it's urgent");
  const a = await parseSubmission(urgent);
  assert.equal(a.ok && a.fields.urgency, "Today, it's urgent");
  const none = await parseSubmission(base());
  assert.equal(none.ok && none.fields.urgency, "");
  const odd = base(); odd.set("urgency", "Yesterday");
  assert.equal((await parseSubmission(odd)).ok, false);
});

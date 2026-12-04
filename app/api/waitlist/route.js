import { NextResponse } from "next/server";

// Waitlist endpoint — receives {name, email} and relays it as an email
// to WAITLIST_EMAIL via FormSubmit (no API key needed).
//
// Optional upgrade: set RESEND_API_KEY in Vercel env vars and the route
// will send through Resend instead (nicer deliverability).

const WAITLIST_EMAIL = process.env.WAITLIST_EMAIL || "me@christarasovs.com";

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400 });
  }

  const name = (body.name || "").toString().trim().slice(0, 120);
  const email = (body.email || "").toString().trim().slice(0, 200);
  const item = (body.item || "").toString().trim().slice(0, 160);
  const source = (body.source || "engine-waitlist").toString().trim().slice(0, 60);
  // Honeypot field — real users never fill it.
  if (body.company) return NextResponse.json({ ok: true });

  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ ok: false, error: "Invalid name or email" }, { status: 422 });
  }

  const subject = item
    ? `SQUISH Merch Reservation (${item}) — ${name}`
    : `SQUISH Engine waitlist — ${name}`;
  const textBody = item
    ? `New squishy reservation\n\nItem: ${item}\nSource: ${source}\nName: ${name}\nEmail: ${email}\nTime: ${new Date().toISOString()}`
    : `New waitlist signup\n\nName: ${name}\nEmail: ${email}\nTime: ${new Date().toISOString()}`;

  try {
    if (process.env.RESEND_API_KEY) {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "SQUISH Engine <onboarding@resend.dev>",
          to: [WAITLIST_EMAIL],
          subject,
          text: textBody,
        }),
      });
      if (!r.ok) throw new Error("Resend failed");
    } else {
      const r = await fetch(`https://formsubmit.co/ajax/${WAITLIST_EMAIL}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name,
          email,
          ...(item ? { item } : {}),
          _subject: subject,
          _template: "table",
          message: item
            ? `New squishy reservation for ${item} (${source}).`
            : "New waitlist signup from the SQUISH Engine page.",
        }),
      });
      if (!r.ok) throw new Error("FormSubmit failed");
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ ok: false, error: "Send failed" }, { status: 502 });
  }
}

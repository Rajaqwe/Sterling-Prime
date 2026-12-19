const ALLOWED_ORIGINS = new Set([
  "https://mysterling.in",
  "https://www.mysterling.in",
]);
const ALLOWED_CHANNELS = new Set([
  "brief",
  "sample",
  "shortlist",
  "contact",
  "chat",
]);
const MAX_PAYLOAD_BYTES = 16 * 1024;
const MAX_SHORTLIST_ITEMS = 20;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  try {
    const parsed = new URL(origin);
    if (
      parsed.protocol === "https:" &&
      (parsed.hostname === "pages.dev" || parsed.hostname.endsWith(".pages.dev"))
    ) {
      return true;
    }
    if (
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    ) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

function corsHeaders(origin) {
  const allow = isAllowedOrigin(origin) ? origin : "https://mysterling.in";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json; charset=utf-8",
    Vary: "Origin",
  };
}

function jsonResponse(payload, status, headers) {
  return new Response(JSON.stringify(payload), { status, headers });
}

function clean(value, max = 300) {
  return String(value ?? "").trim().slice(0, max);
}

function sanitizeShortlist(raw) {
  if (!Array.isArray(raw)) return [];
  const items = [];
  for (const entry of raw.slice(0, MAX_SHORTLIST_ITEMS)) {
    if (!entry || typeof entry !== "object") continue;
    const item = {
      id: clean(entry.id, 80),
      name: clean(entry.name || entry.n, 160),
      sku: clean(entry.sku, 80),
      brand: clean(entry.brand || entry.b, 100),
      price: clean(entry.price, 60),
      qty: clean(entry.qty, 40),
      url: clean(entry.url, 300),
    };
    if (item.id || item.name || item.sku) {
      items.push(item);
    }
  }
  return items;
}

function extractContact(body) {
  let email = clean(body.email, 160);
  let mobile = clean(body.mobile ?? body.phone, 40);
  const combined = clean(body.contact, 160);

  if (combined) {
    if (!email && EMAIL_RE.test(combined)) {
      email = combined;
    } else if (!mobile && combined.replace(/\D/g, "").length >= 10) {
      mobile = combined;
    }
  }

  return {
    email,
    mobile,
    hasValidEmail: Boolean(email && EMAIL_RE.test(email)),
    hasValidMobile: mobile.replace(/\D/g, "").length >= 10,
  };
}

function channelLabel(channel) {
  switch (channel) {
    case "brief":
      return "30-Second Gifting Brief";
    case "sample":
      return "Sample Request";
    case "shortlist":
      return "Shortlist Quotation";
    case "contact":
      return "Contact Concierge";
    case "chat":
      return "Aanya Chat Assistant";
    default:
      return "Web Enquiry";
  }
}

function formatSalesEmailBody(lead) {
  const lines = [
    `Reference ID: ${lead.ref}`,
    `Channel: ${channelLabel(lead.channel)} (${lead.channel})`,
    `Company: ${lead.company}`,
  ];
  if (lead.name) lines.push(`Contact Name: ${lead.name}`);
  if (lead.email) lines.push(`Email: ${lead.email}`);
  if (lead.mobile) lines.push(`Mobile / WhatsApp: ${lead.mobile}`);
  if (lead.occasion) lines.push(`Occasion: ${lead.occasion}`);
  if (lead.quantity) lines.push(`Quantity: ${lead.quantity}`);
  if (lead.budget) lines.push(`Budget per Gift: ${lead.budget}`);
  if (lead.product) {
    const productParts = [
      lead.product.name,
      lead.product.sku ? `SKU: ${lead.product.sku}` : "",
      lead.product.category ? `Category: ${lead.product.category}` : "",
    ].filter(Boolean);
    if (productParts.length) lines.push(`Sample Product: ${productParts.join(" | ")}`);
  }
  if (lead.address) lines.push(`Delivery Address: ${lead.address}`);
  if (lead.notes) lines.push(`Notes: ${lead.notes}`);
  if (lead.pageUrl) lines.push(`Page URL: ${lead.pageUrl}`);
  lines.push(`Submitted At: ${lead.submittedAt}`);

  if (lead.shortlist.length > 0) {
    lines.push("", `Shortlisted Items (${lead.shortlist.length}):`);
    lead.shortlist.forEach((item, idx) => {
      const parts = [
        `${idx + 1}. ${item.name || item.id || "Product"}`,
        item.sku ? `SKU: ${item.sku}` : "",
        item.brand ? `Brand: ${item.brand}` : "",
        item.qty ? `Qty: ${item.qty}` : "",
        item.price ? `Price: ${item.price}` : "",
        item.url ? `URL: ${item.url}` : "",
      ].filter(Boolean);
      lines.push(parts.join(" | "));
    });
  }

  return lines.join("\n");
}

function formatBuyerEmailBody(lead) {
  const lines = [
    `Hi${lead.name ? ` ${lead.name}` : ""},`,
    "",
    `Thank you for contacting Sterling Prime. We have logged your ${channelLabel(lead.channel).toLowerCase()} and our Mumbai gifting desk is reviewing it.`,
    "",
    "Enquiry Summary:",
    `- Reference ID: ${lead.ref}`,
    `- Channel: ${channelLabel(lead.channel)}`,
  ];

  if (lead.company && lead.company !== "Not provided") {
    lines.push(`- Company: ${lead.company}`);
  }
  if (lead.product && (lead.product.name || lead.product.sku)) {
    const prod = [
      lead.product.name,
      lead.product.sku ? `SKU: ${lead.product.sku}` : "",
    ].filter(Boolean).join(" · ");
    lines.push(`- Sample Product: ${prod}`);
  }
  if (lead.occasion) lines.push(`- Occasion: ${lead.occasion}`);
  if (lead.quantity) lines.push(`- Quantity: ${lead.quantity}`);
  if (lead.budget) lines.push(`- Budget per Gift: ${lead.budget}`);
  if (lead.address) lines.push(`- Delivery Address: ${lead.address}`);
  if (lead.notes) lines.push(`- Notes: ${lead.notes}`);

  if (lead.shortlist.length > 0) {
    lines.push("", `Shortlisted Products (${lead.shortlist.length}):`);
    lead.shortlist.forEach((item, idx) => {
      const details = [
        item.sku ? `SKU: ${item.sku}` : "",
        item.brand || "",
      ].filter(Boolean).join(" · ");
      lines.push(`${idx + 1}. ${item.name || item.id || "Product"}${details ? ` (${details})` : ""}`);
    });
  }

  lines.push(
    "",
    "Expected Response SLA: Our corporate gifting team responds within 30 minutes during business hours (Mon–Sat, 10:00 AM – 7:00 PM IST) with curated options, digital branding mock-ups, and bulk 18% GST pricing.",
    "",
    "Need an urgent reply? Reply directly to this email or reach us at:",
    "Email: info@mysterling.in | Phone / WhatsApp: +91 90549 35136",
    "Sterling Prime · Lower Parel, Mumbai"
  );

  return lines.join("\n");
}

function buildSalesSubject(lead) {
  switch (lead.channel) {
    case "sample":
      return `[Sample Request ${lead.ref}] ${lead.company} — ${lead.product?.name || lead.name}`;
    case "shortlist":
      return `[Shortlist RFQ ${lead.ref}] ${lead.company} (${lead.shortlist.length} items)`;
    case "contact":
      return `[Contact Enquiry ${lead.ref}] ${lead.company} (${lead.occasion || "Corporate Gifting"})`;
    case "chat":
      return `[Aanya Chat Lead ${lead.ref}] ${lead.email || lead.mobile}`;
    case "brief":
    default:
      return `[30s Gift Brief ${lead.ref}] ${lead.company} (${lead.occasion || "Corporate Gifting"})`;
  }
}

export async function onRequestOptions({ request }) {
  return new Response(null, {
    status: 204,
    headers: corsHeaders(request.headers.get("Origin")),
  });
}

export async function onRequestPost({ request, env = {} }) {
  const headers = corsHeaders(request.headers.get("Origin"));

  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_PAYLOAD_BYTES) {
    return jsonResponse({ ok: false, error: "Payload exceeds 16 KB limit" }, 413, headers);
  }

  let rawText;
  try {
    rawText = await request.text();
  } catch {
    return jsonResponse({ ok: false, error: "Unable to read request body" }, 400, headers);
  }

  if (new TextEncoder().encode(rawText).byteLength > MAX_PAYLOAD_BYTES) {
    return jsonResponse({ ok: false, error: "Payload exceeds 16 KB limit" }, 413, headers);
  }

  let body;
  try {
    body = JSON.parse(rawText);
  } catch {
    return jsonResponse({ ok: false, error: "Invalid JSON payload" }, 400, headers);
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonResponse({ ok: false, error: "Invalid JSON payload" }, 400, headers);
  }

  // Silent honeypot rejection
  if (clean(body.website, 200) || clean(body._gotcha, 200)) {
    return jsonResponse({ ok: true, captured: false }, 200, headers);
  }

  // Optional Cloudflare Turnstile verification
  if (env.TURNSTILE_SECRET_KEY) {
    const turnstileToken = clean(body.turnstileToken || body["cf-turnstile-response"], 2048);
    if (!turnstileToken) {
      return jsonResponse({ ok: false, error: "Security verification required" }, 400, headers);
    }

    const formData = new URLSearchParams({
      secret: env.TURNSTILE_SECRET_KEY,
      response: turnstileToken,
    });
    const ip = request.headers.get("CF-Connecting-IP");
    if (ip) formData.set("remoteip", ip);

    let verifyRes;
    try {
      verifyRes = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: formData.toString(),
      });
    } catch {
      return jsonResponse(
        { ok: false, captured: false, error: "Verification service unavailable" },
        503,
        headers
      );
    }

    if (!verifyRes.ok) {
      return jsonResponse(
        { ok: false, captured: false, error: "Verification service unavailable" },
        503,
        headers
      );
    }

    const verifyJson = await verifyRes.json().catch(() => null);
    if (!verifyJson || verifyJson.success !== true) {
      return jsonResponse({ ok: false, error: "Security verification failed" }, 403, headers);
    }
  }

  const channel = clean(body.channel, 40).toLowerCase();
  if (!ALLOWED_CHANNELS.has(channel)) {
    return jsonResponse(
      { ok: false, error: "Unsupported enquiry channel" },
      400,
      headers
    );
  }

  const name = clean(body.name, 120);
  const company = clean(body.company, 160);
  const { email, mobile, hasValidEmail, hasValidMobile } = extractContact(body);
  const shortlist = sanitizeShortlist(body.shortlist);
  const address = clean(body.address ?? body.location, 400);
  const quantity = clean(body.quantity, 80);
  const budget = clean(body.budget, 80);
  const occasion = clean(body.occasion, 120);
  const notes = clean(body.notes, 1000);

  const rawProduct = body.product && typeof body.product === "object" ? body.product : null;
  const product = rawProduct
    ? {
        name: clean(rawProduct.name || rawProduct.n, 200),
        sku: clean(rawProduct.sku, 80),
        category: clean(rawProduct.category || rawProduct.c, 120),
      }
    : null;

  // Reject malformed email if one was explicitly provided
  if (email && !hasValidEmail) {
    return jsonResponse({ ok: false, error: "Please provide a valid email address" }, 400, headers);
  }

  // Channel-specific field validation
  if (channel === "sample") {
    if (!name || !company || !hasValidMobile || !quantity || !address) {
      return jsonResponse(
        { ok: false, error: "Name, company, valid mobile number, quantity, and delivery address are required for sample requests" },
        400,
        headers
      );
    }
    if (!product || (!product.name && !product.sku)) {
      return jsonResponse(
        { ok: false, error: "Product details are required for sample requests" },
        400,
        headers
      );
    }
  } else if (channel === "shortlist") {
    if (shortlist.length === 0) {
      return jsonResponse(
        { ok: false, error: "At least one shortlisted product is required" },
        400,
        headers
      );
    }
    if (!hasValidEmail && !hasValidMobile) {
      return jsonResponse(
        { ok: false, error: "Please provide a valid work email or 10-digit phone number" },
        400,
        headers
      );
    }
  } else if (channel === "contact") {
    if (!name || !company) {
      return jsonResponse(
        { ok: false, error: "Name and company are required" },
        400,
        headers
      );
    }
    if (!hasValidMobile && !hasValidEmail) {
      return jsonResponse(
        { ok: false, error: "Please provide a valid 10-digit phone number or work email" },
        400,
        headers
      );
    }
  } else {
    // brief & chat
    if (!hasValidEmail && !hasValidMobile) {
      return jsonResponse(
        { ok: false, error: "Please provide a valid work email or 10-digit phone number" },
        400,
        headers
      );
    }
  }

  const ref = `SP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const lead = {
    ref,
    channel,
    name,
    company: company || (email || mobile || "Not provided"),
    email,
    mobile,
    occasion: occasion || (channel === "shortlist" ? "Shortlist Quotation" : ""),
    quantity,
    budget,
    address,
    notes,
    product,
    shortlist,
    pageUrl: clean(body.pageUrl || request.headers.get("Referer"), 300),
    submittedAt: new Date().toISOString(),
  };

  const toEmail = clean(env.ENQUIRY_TO_EMAIL, 160) || "info@mysterling.in";
  const fromEmail =
    clean(env.ENQUIRY_FROM_EMAIL, 160) || "Sterling Prime Enquiries <enquiries@mysterling.in>";
  const noreplyEmail =
    clean(env.ENQUIRY_NOREPLY_EMAIL, 160) || "Sterling Prime <noreply@mysterling.in>";

  let configuredSinks = 0;
  let deliveredSinks = 0;
  let emailConfirmationSent = false;
  const channels = [];

  if (env.RESEND_API_KEY) {
    configuredSinks += 1;
    try {
      const salesPayload = {
        from: fromEmail,
        to: [toEmail],
        subject: buildSalesSubject(lead),
        text: formatSalesEmailBody(lead),
      };
      if (hasValidEmail) salesPayload.reply_to = lead.email;

      const resendRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(salesPayload),
      });
      if (resendRes.ok) {
        deliveredSinks += 1;
        channels.push("sales-email");
      }
    } catch {
      // Handled generically below without exposing credentials or upstream details
    }

    if (hasValidEmail && deliveredSinks > 0) {
      try {
        const buyerRes = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: noreplyEmail,
            to: [lead.email],
            reply_to: toEmail,
            subject: `Sterling Prime Enquiry Confirmation (${ref})`,
            text: formatBuyerEmailBody(lead),
          }),
        });
        if (buyerRes.ok) {
          emailConfirmationSent = true;
          channels.push("buyer-email");
        }
      } catch {
        // Best-effort buyer confirmation email
      }
    }
  }

  if (env.ENQUIRY_WEBHOOK_URL) {
    configuredSinks += 1;
    try {
      const webhookRes = await fetch(env.ENQUIRY_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(lead),
      });
      if (webhookRes.ok) {
        deliveredSinks += 1;
        channels.push("webhook");
      }
    } catch {
      // Handled generically below
    }
  }

  if (configuredSinks === 0 || deliveredSinks === 0) {
    return jsonResponse(
      {
        ok: false,
        captured: false,
        error: "Unable to process your enquiry right now. Please retry or email info@mysterling.in.",
      },
      503,
      headers
    );
  }

  return jsonResponse(
    {
      ok: true,
      captured: true,
      ref,
      channel,
      emailConfirmationSent,
      channels,
    },
    200,
    headers
  );
}

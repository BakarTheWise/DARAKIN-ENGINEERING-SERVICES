const recipient = "info@darakinengineering.com";

type ContactField =
  | "name"
  | "email"
  | "organization"
  | "phone"
  | "subject"
  | "projectLocation"
  | "message"
  | "website";

const fieldLimits: Record<ContactField, number> = {
  name: 120,
  email: 254,
  organization: 160,
  phone: 40,
  subject: 160,
  projectLocation: 160,
  message: 10000,
  website: 200,
};

function readField(
  body: Record<string, unknown>,
  field: ContactField
): string | null {
  const value = body[field];

  if (typeof value !== "string") {
    return null;
  }

  const trimmedValue = value.trim();
  return trimmedValue.length <= fieldLimits[field]
    ? trimmedValue
    : null;
}

function readOptionalField(
  body: Record<string, unknown>,
  field: ContactField
): string | null {
  return body[field] === undefined
    ? ""
    : readField(body, field);
}

export async function POST(request: Request) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return Response.json(
      { error: "Please submit the form again with valid details." },
      { status: 400 }
    );
  }

  if (
    typeof payload !== "object" ||
    payload === null ||
    Array.isArray(payload)
  ) {
    return Response.json(
      { error: "Please submit the form again with valid details." },
      { status: 400 }
    );
  }

  const body = payload as Record<string, unknown>;
  const name = readField(body, "name");
  const email = readField(body, "email");
  const organization = readOptionalField(body, "organization");
  const phone = readOptionalField(body, "phone");
  const subject = readOptionalField(body, "subject");
  const projectLocation = readOptionalField(body, "projectLocation");
  const message = readField(body, "message");
  const website = readOptionalField(body, "website");

  if (
    name === null ||
    email === null ||
    organization === null ||
    phone === null ||
    subject === null ||
    projectLocation === null ||
    message === null ||
    website === null
  ) {
    return Response.json(
      { error: "Please check your details and try again." },
      { status: 400 }
    );
  }

  if (website) {
    return Response.json(
      { error: "This submission could not be accepted." },
      { status: 400 }
    );
  }

  if (
    !name ||
    !email ||
    !message ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return Response.json(
      {
        error:
          "Please provide your name, a valid email address, and a message.",
      },
      { status: 400 }
    );
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;

  if (!apiKey || !from) {
    console.error(
      "Contact form email is not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL."
    );
    return Response.json(
      {
        error:
          "The contact form is temporarily unavailable. Please email us directly.",
      },
      { status: 503 }
    );
  }

  const safeSubject = (subject || "General enquiry")
    .replace(/[\r\n]+/g, " ")
    .trim();
  const text = [
    "New enquiry from the Darakin Engineering website",
    "",
    `Name: ${name}`,
    `Email: ${email}`,
    `Organisation: ${organization || "Not provided"}`,
    `Phone: ${phone || "Not provided"}`,
    `Subject: ${safeSubject}`,
    `Project location: ${projectLocation || "Not provided"}`,
    "",
    "Message:",
    message,
  ].join("\n");

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [recipient],
        reply_to: email,
        subject: `Website enquiry: ${safeSubject}`,
        text,
      }),
    });

    if (!response.ok) {
      console.error(
        `Resend rejected the contact form email with status ${response.status}.`
      );
      return Response.json(
        { error: "We could not send your enquiry right now. Please try again later." },
        { status: 502 }
      );
    }
  } catch (error) {
    console.error("Unable to reach Resend while sending a contact enquiry.", error);
    return Response.json(
      { error: "We could not send your enquiry right now. Please try again later." },
      { status: 502 }
    );
  }

  return Response.json({ message: "Your enquiry has been sent." });
}

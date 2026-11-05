import nodemailer from "nodemailer";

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

  const host = process.env.ZOHO_SMTP_HOST;
  const port = Number(process.env.ZOHO_SMTP_PORT);
  const username = process.env.ZOHO_SMTP_USER;
  const password = process.env.ZOHO_SMTP_PASSWORD;

  if (!host || !Number.isInteger(port) || !username || !password) {
    console.error(
      "Contact form email is not configured. Set ZOHO_SMTP_HOST, ZOHO_SMTP_PORT, ZOHO_SMTP_USER, and ZOHO_SMTP_PASSWORD."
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
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: {
        user: username,
        pass: password,
      },
    });

    await transporter.sendMail({
      from: username,
      to: recipient,
      replyTo: email,
      subject: `Website enquiry: ${safeSubject}`,
      text,
    });
  } catch (error) {
    console.error(
      "Unable to send contact enquiry through Zoho SMTP.",
      error instanceof Error ? error.message : "Unknown SMTP error."
    );
    return Response.json(
      {
        error:
          "We could not send your enquiry right now. Please try again later.",
      },
      { status: 502 }
    );
  }

  return Response.json({ message: "Your enquiry has been sent." });
}

import nodemailer from "nodemailer";

export async function sendMail({
  to,
  subject,
  html,
}: {
  to: string;
  subject: string;
  html: string;
}) {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.EMAIL_FROM;

  console.log("📨 sendMail START", { to, subject });

  if (!host || !port || !user || !pass || !from) {
    console.warn("❌ SMTP no configurado correctamente", {
      host,
      port,
      user,
      pass: pass ? "***" : undefined,
      from,
    });
    return;
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: {
        user,
        pass,
      },
    });

    console.log("📨 sending email...");

    await transporter.sendMail({
      from,
      to,
      subject,
      html,
    });

    console.log("✅ EMAIL SENT");
  } catch (err) {
    console.error("❌ EMAIL ERROR:", err);
  }
}

/**
 * Envio estricto para verificaciones de identidad.
 * No registra destinatarios, credenciales ni tokens.
 */
export async function sendVerificationMail({
  to,
  subject,
  html,
}: {
  to: string;
  subject: string;
  html: string;
}): Promise<void> {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.EMAIL_FROM;

  if (
    !host || !user || !pass || !from ||
    !Number.isInteger(port) ||
    port < 1 || port > 65535
  ) {
    throw new Error("SMTP_NOT_CONFIGURED");
  }

  if (
    to.length > 254 ||
    !/^[^\\s@,;<>]+@[^\\s@,;<>]+\\.[^\\s@,;<>]+$/.test(to)
  ) {
    throw new Error("INVALID_RECIPIENT");
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  try {
    const result = await transporter.sendMail({
      from,
      to,
      subject,
      html,
    });

    if (
      result.accepted.length !== 1 ||
      result.rejected.length !== 0
    ) {
      throw new Error("RECIPIENT_NOT_ACCEPTED");
    }
  } catch {
    throw new Error("VERIFICATION_EMAIL_FAILED");
  } finally {
    transporter.close();
  }
}

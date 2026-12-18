function getAppOrigin(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://snvora.vercel.app"
  ).replace(/\/$/, "");
}

interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export async function sendTransactionalEmail(
  input: SendEmailInput
): Promise<{ sent: boolean; provider: "resend" | "dev_log" }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.RESEND_FROM_EMAIL?.trim() || "SNVIBE <onboarding@resend.dev>";

  if (!apiKey) {
    if (process.env.NODE_ENV !== "production") {
      console.info(
        JSON.stringify({
          event: "dev_email_preview",
          subject: input.subject,
          preview: input.text,
        })
      );
    } else {
      console.warn(
        "RESEND_API_KEY is not configured; transactional email skipped."
      );
    }
    return { sent: false, provider: "dev_log" };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [input.to],
      subject: input.subject,
      html: input.html,
      text: input.text,
    }),
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error("Resend email delivery failed:", res.status, errText.slice(0, 200));
    return { sent: false, provider: "resend" };
  }

  return { sent: true, provider: "resend" };
}

export async function sendVerificationEmail(
  email: string,
  fullName: string,
  rawToken: string
) {
  const verifyUrl = `${getAppOrigin()}/verify-email?token=${encodeURIComponent(rawToken)}`;
  return sendTransactionalEmail({
    to: email,
    subject: "Verify your SNVIBE email address",
    text: `Hello ${fullName},\n\nWelcome to SNVIBE! Verify your email to book, review, or pay:\n${verifyUrl}\n\nThis link expires in 24 hours.`,
    html: `<p>Hello ${fullName},</p><p>Welcome to <strong>SNVIBE</strong>! Please verify your email address before submitting bookings, reviews, or payments:</p><p><a href="${verifyUrl}">Verify Email Address</a></p><p>This single-use link expires in 24 hours.</p>`,
  });
}

export async function sendPasswordResetEmail(
  email: string,
  fullName: string,
  rawToken: string
) {
  const resetUrl = `${getAppOrigin()}/reset-password?token=${encodeURIComponent(rawToken)}`;
  return sendTransactionalEmail({
    to: email,
    subject: "Reset your SNVIBE password",
    text: `Hello ${fullName},\n\nWe received a password reset request for your SNVIBE account. Reset your password here:\n${resetUrl}\n\nThis single-use link expires in 30 minutes. If you did not request this, you can safely ignore this email.`,
    html: `<p>Hello ${fullName},</p><p>We received a request to reset your SNVIBE password. Click below to choose a new password:</p><p><a href="${resetUrl}">Reset Password</a></p><p>This single-use link expires in <strong>30 minutes</strong>. If you did not request this, ignore this email.</p>`,
  });
}

export async function sendAlreadyRegisteredEmail(email: string) {
  const loginUrl = `${getAppOrigin()}/login`;
  const forgotUrl = `${getAppOrigin()}/forgot-password`;
  return sendTransactionalEmail({
    to: email,
    subject: "You already have a SNVIBE account",
    text: `Hello,\n\nSomeone tried to register on SNVIBE using this email address, and you already have an account with us.\n\nSign in here: ${loginUrl}\nForgot your password? Reset it here: ${forgotUrl}`,
    html: `<p>Hello,</p><p>Someone tried to create a SNVIBE account with this email address, and <strong>you already have an account</strong>.</p><p><a href="${loginUrl}">Sign In to SNVIBE</a> or <a href="${forgotUrl}">Reset Your Password</a>.</p>`,
  });
}

/* eslint-disable no-console */
// E-mail küldés (pl. az e-mail cím megerősítő levele, lásd lib/auth.ts).
//
// Környezeti változók (.env), mind opcionális:
//   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS – az SMTP szerver adatai
//   SMTP_FROM                                   – feladó, pl. "Next Backend <noreply@pelda.hu>"
// Ha az SMTP_HOST nincs megadva, a levél NEM megy ki, hanem a szerver konzoljára íródik
// (fejlesztéshez így nem kell levelezőszerver: a megerősítő linket a terminálból másolhatod ki).

import nodemailer from "nodemailer";

export type Email = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

const host = process.env["SMTP_HOST"];

const transporter = host
  ? nodemailer.createTransport({
      host,
      port: Number(process.env["SMTP_PORT"] ?? 587),
      secure: process.env["SMTP_PORT"] === "465", // 465: TLS kapcsolat, 587: STARTTLS
      auth: process.env["SMTP_USER"]
        ? { user: process.env["SMTP_USER"], pass: process.env["SMTP_PASS"] }
        : undefined,
    })
  : null;

export async function sendEmail(email: Email) {
  if (!transporter) {
    console.log(
      `\n[email] SMTP_HOST nincs megadva, a levél csak a konzolra kerül:\n` +
        `  Címzett: ${email.to}\n  Tárgy:   ${email.subject}\n\n${email.text}\n`,
    );
    return;
  }
  await transporter.sendMail({
    from: process.env["SMTP_FROM"] ?? process.env["SMTP_USER"],
    ...email,
  });
}

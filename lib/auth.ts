// Better Auth szerver konfiguráció: e-mail + jelszavas belépés e-mail-megerősítéssel, szerepkörök,
// Bearer token.
// A Route Handler: app/api/auth/[...all]/route.ts – végpontjai: /api/auth/sign-up/email,
// /api/auth/sign-in/email, /api/auth/verify-email, /api/auth/sign-out, /api/auth/get-session,
// /api/auth/admin/... stb.
//
// Környezeti változók (.env):
//   BETTER_AUTH_SECRET – legalább 32 karakteres véletlen titok (a session tokenek aláírásához)
//   BETTER_AUTH_URL    – az API nyilvános címe, pl. http://localhost:3000 (Vercelen a saját domain)
//   SMTP_...           – e-mail küldés (opcionális, lásd lib/email.ts)

import { betterAuth } from "better-auth";
import { admin, bearer } from "better-auth/plugins";
import { Pool } from "pg";

import { sendEmail } from "@/lib/email";

export const auth = betterAuth({
  // A Better Auth a Prisma 8-at nem ismeri, ezért közvetlenül, egy pg Pool-on keresztül éri el
  // ugyanazt az adatbázist. A táblái (user, session, account, verification) a Prisma contractban
  // is szerepelnek, így a db:update hozza létre őket, és a db:verify is ellenőrzi.
  database: new Pool({ connectionString: process.env["DATABASE_URL"] }),

  emailAndPassword: {
    enabled: true,
    // Megerősítetlen e-mail címmel nem lehet bejelentkezni (403 EMAIL_NOT_VERIFIED),
    // és a regisztráció sem ad vissza tokent.
    requireEmailVerification: true,
  },

  emailVerification: {
    sendOnSignUp: true, // regisztrációkor kiküldi a megerősítő levelet
    sendOnSignIn: true, // megerősítetlen címmel próbált belépéskor újra kiküldi
    autoSignInAfterVerification: true, // a link megnyitása után be is jelentkezteti (süti)
    // A url a /api/auth/verify-email?token=...&callbackURL=... végpontra mutat. A token egy aláírt,
    // 1 óráig érvényes JWT. A callbackURL a regisztráció törzséből jön (alapértelmezés: "/").
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "E-mail cím megerősítése",
        text: `Kedves ${user.name}!\n\nA regisztráció befejezéséhez nyisd meg ezt a linket:\n${url}\n\nA link 1 óráig érvényes.`,
        html: `<p>Kedves ${escapeHtml(user.name)}!</p><p>A regisztráció befejezéséhez kattints ide: <a href="${url}">e-mail cím megerősítése</a></p><p>A link 1 óráig érvényes.</p>`,
      });
    },
  },

  plugins: [
    // Szerepkörök: a user tábla role mezője. Az új felhasználó "user" szerepkört kap,
    // az "admin" szerepkörűek elérik a /api/auth/admin/... végpontokat (pl. set-role, ban-user).
    admin({ defaultRole: "user", adminRoles: ["admin"] }),

    // Mobilalkalmazás (és más, cookie-t nem kezelő kliens) támogatása: a bejelentkezés válaszának
    // set-auth-token fejlécében (és a törzs token mezőjében) kapott tokent a kliens
    // "Authorization: Bearer <token>" fejlécként küldi vissza.
    bearer(),
  ],
});

export type Session = typeof auth.$Infer.Session;

// A felhasználó által megadott név ne kerülhessen HTML-ként a levélbe
function escapeHtml(text: string) {
  return text.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}

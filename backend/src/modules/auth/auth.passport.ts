import passport from "passport";
import { Strategy as GoogleStrategy, Profile } from "passport-google-oauth20";
import { env, features } from "../../config/env";
import { GoogleOAuthProfile } from "./auth.service";

export function configurePassport(): void {
  if (!features.googleOAuth) {
    return;
  }

  passport.use(
    new GoogleStrategy(
      {
        clientID: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        callbackURL: env.GOOGLE_CALLBACK_URL,
      },
      (_accessToken: string, _refreshToken: string, profile: Profile, done) => {
        const primaryEmail = profile.emails?.[0];
        const json = profile._json as { email_verified?: boolean; picture?: string } | undefined;
        const emailVerified =
          Boolean(json?.email_verified) ||
          Boolean((primaryEmail as { verified?: boolean } | undefined)?.verified);

        const mapped: GoogleOAuthProfile = {
          providerAccountId: profile.id,
          email: primaryEmail?.value ?? "",
          emailVerified,
          name: profile.displayName || primaryEmail?.value?.split("@")[0] || "NEXUS User",
          avatarUrl: json?.picture ?? profile.photos?.[0]?.value ?? null,
        };

        done(null, mapped);
      }
    )
  );
}

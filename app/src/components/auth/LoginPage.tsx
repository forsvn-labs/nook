import React, { useState, useEffect } from "react";
import { signIn, useSession } from "@/lib/auth-client";
import { useRoute } from "@/lib/router";
import { Button } from "@/components/ui/button";
import { Input, Label, ErrorText } from "@/components/ui/input";
import {
  IconBrandGoogle,
  IconLoader2,
  IconArrowLeft,
  IconMail,
} from "@tabler/icons-react";
import { isSafeRedirect } from "@/lib/safe-redirect";
import { LogoMark } from "@/components/shared/LogoMark";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

const LINK_SEND_ERROR = "We couldn't send that link. Try again in a moment.";

export function LoginPage() {
  const { searchParams, navigate } = useRoute();
  const { data: session } = useSession();

  const rawNext = searchParams.get("next") ?? searchParams.get("redirect") ?? "/";
  const next = isSafeRedirect(rawNext) ? rawNext : "/";

  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [linkSentTo, setLinkSentTo] = useState<string | null>(null);

  useEffect(() => {
    if (session) navigate(next);
  }, [session, next, navigate]);

  async function handleSendLink(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const callbackURL = window.location.origin + next;
      const result = await signIn.magicLink({ email, callbackURL });
      if (result.error) {
        setError(LINK_SEND_ERROR);
      } else {
        setLinkSentTo(email);
      }
    } catch {
      setError(LINK_SEND_ERROR);
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setError("");
    setGoogleLoading(true);
    try {
      await signIn.social({
        provider: "google",
        callbackURL: window.location.origin + next,
      });
    } catch {
      setError("Google sign-in didn't go through. try again or use email.");
      setGoogleLoading(false);
    }
  }

  return (
    <div className="min-h-dvh bg-background text-foreground flex items-center justify-center p-4">
      <div className="w-full max-w-[380px] motion-safe:animate-modal-enter">
        <div className="text-center mb-6 flex flex-col items-center gap-3">
          <LogoMark className="h-10 w-10" />
          <h1 className="font-[family-name:var(--font-display)] font-medium text-[2rem] leading-tight text-foreground">
            save your work?
          </h1>
          <p className="font-[family-name:var(--font-body)] text-base text-muted-foreground max-w-xs">
            we'll keep your boards in the cloud so they're with you on any device.
          </p>
        </div>

        <Card raised className="p-6">
          {linkSentTo ? (
            <CardContent className="p-0 flex flex-col items-center gap-3 text-center">
              <IconMail className="w-8 h-8 text-foreground" />
              <p className="text-base text-foreground">check your inbox.</p>
              <p className="text-sm text-muted-foreground">
                we sent a sign-in link to <span className="text-foreground">{linkSentTo}</span>.
                it expires in 10 minutes.
              </p>
              <button
                type="button"
                onClick={() => {
                  setLinkSentTo(null);
                  setEmail("");
                }}
                className="mt-2 text-sm text-muted-foreground underline-offset-4 hover:underline hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
              >
                use a different email
              </button>
            </CardContent>
          ) : (
            <CardContent className="p-0 space-y-4">
              <Button
                type="button"
                variant="outline"
                size="default"
                className="w-full gap-2"
                onClick={handleGoogleSignIn}
                disabled={googleLoading}
              >
                {googleLoading ? (
                  <IconLoader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <IconBrandGoogle className="w-4 h-4" />
                )}
                continue with Google
              </Button>

              <div className="relative">
                <Separator />
                <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-card px-3 text-xs uppercase tracking-wider text-muted-foreground">
                  or
                </span>
              </div>

              <form onSubmit={handleSendLink} className="space-y-3">
                <div>
                  <Label htmlFor="login-email">email</Label>
                  <Input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    name="email"
                    autoComplete="email"
                    placeholder="you@somewhere.com"
                    required
                  />
                </div>

                {error && <ErrorText>{error}</ErrorText>}

                <Button type="submit" size="default" className="w-full" disabled={loading}>
                  {loading ? <IconLoader2 className="w-4 h-4 animate-spin" /> : "email me a link"}
                </Button>
              </form>
            </CardContent>
          )}
        </Card>

        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm px-1"
          >
            <IconArrowLeft className="w-3.5 h-3.5" />
            continue as guest
          </button>
        </div>
      </div>
    </div>
  );
}

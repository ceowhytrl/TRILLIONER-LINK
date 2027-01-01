import React, { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Users, Sparkles, Shield, Zap } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { firebaseConfigured, signInWithGoogle } from "@/lib/firebase";

const benefits = [
  { icon: Users, title: "Connect Globally", text: "Meet creators and communities worldwide" },
  { icon: Sparkles, title: "Express Yourself", text: "Share your unique content and ideas" },
  { icon: Shield, title: "Stay Safe", text: "Your privacy and security matter" },
  { icon: Zap, title: "Earn Money", text: "Explore ways to monetize your content and grow" },
];

export default function SignUp() {
  const [, setLocation] = useLocation();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const exchangeFirebaseToken = trpc.auth.exchangeFirebaseToken.useMutation();

  // Email signup lives in Login's signup mode; mode=signup opens that form
  // directly instead of the "Welcome Back" sign-in form.
  const handleEmailSignUp = () => setLocation("/login?mode=signup&returnTo=/verify");
  const handleSignIn = () => setLocation("/login");

  const handleGoogleSignUp = async () => {
    setError("");
    setLoading(true);
    try {
      if (!firebaseConfigured) {
        throw new Error("Google sign-up is not configured yet. Please create an account with email instead.");
      }
      const credential = await signInWithGoogle();
      await exchangeFirebaseToken.mutateAsync({ idToken: await credential.user.getIdToken() });
      setLocation("/verify");
    } catch (err) {
      const raw = err instanceof Error ? err.message : "";
      setError(
        /popup-closed-by-user/i.test(raw)
          ? "Google sign-up was cancelled."
          : /popup-blocked/i.test(raw)
            ? "Your browser blocked the Google sign-up popup. Allow popups for TRILLIONER LINK and try again."
            : raw && !/auth\/|firebase|failed to fetch|not valid json/i.test(raw)
              ? raw
              : "Google sign-up failed. Please try again, or create an account with email."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-background via-background to-muted flex items-center justify-center p-4 text-foreground">
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className="absolute top-0 right-0 w-96 h-96 bg-primary/10 rounded-full filter blur-3xl animate-blob"></div>
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-primary/10 rounded-full filter blur-3xl animate-blob animation-delay-2000"></div>
        <div className="absolute top-1/2 left-1/2 w-96 h-96 bg-blue-500/10 rounded-full filter blur-3xl animate-blob animation-delay-4000"></div>
      </div>

      <div className="relative z-10 w-full max-w-6xl">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          {/* Left side - Benefits */}
          <div className="hidden md:flex flex-col justify-center space-y-8">
            <div>
              <h1 className="text-5xl font-bold bg-gradient-to-r from-[#0866ff] via-[#0866ff] to-blue-600 bg-clip-text text-transparent mb-4">
                Join TRILLIONER LINK
              </h1>
              <p className="text-xl text-muted-foreground">
                Be part of a growing community of creators and innovators
              </p>
            </div>

            <div className="space-y-4">
              {benefits.map(({ icon: Icon, title, text }) => (
                <div
                  key={title}
                  className="flex items-center space-x-4 p-4 bg-card text-card-foreground border border-border rounded-lg shadow-md hover:shadow-lg transition transform hover:scale-105"
                >
                  <Icon className="w-8 h-8 text-[#3ea6ff] flex-shrink-0" />
                  <div>
                    <h3 className="font-semibold text-foreground">{title}</h3>
                    <p className="text-sm text-muted-foreground">{text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right side - Signup Form */}
          <Card className="w-full max-w-md mx-auto p-8 shadow-2xl border border-border bg-card text-card-foreground">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-foreground mb-2">Create Account</h2>
              <p className="text-muted-foreground">Start connecting with creators and communities</p>
            </div>

            <div className="space-y-4">
              {error && (
                <div className="p-4 bg-destructive/10 border border-destructive/30 rounded-lg" role="alert">
                  <p className="text-destructive text-sm font-medium">{error}</p>
                </div>
              )}

              <Button
                onClick={handleEmailSignUp}
                className="w-full bg-[#0866ff] hover:bg-[#0756d6] text-white font-semibold py-3 rounded-lg transition"
              >
                Create account with Email
              </Button>

              <div className="flex items-center gap-3 text-sm" aria-hidden="true">
                <div className="flex-1 border-t border-border"></div>
                <span className="text-muted-foreground">Or sign up with</span>
                <div className="flex-1 border-t border-border"></div>
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={handleGoogleSignUp}
                disabled={loading}
                className="w-full py-3 border border-border bg-secondary/30 text-foreground rounded-lg hover:bg-secondary/50 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
                {loading ? "Connecting to Google..." : "Continue with Google"}
              </Button>

              <div className="mt-6 text-center">
                <p className="text-muted-foreground">
                  Already have an account?{" "}
                  <Button
                    variant="link"
                    onClick={handleSignIn}
                    className="p-0 h-auto text-[#3ea6ff] font-semibold hover:text-[#3ea6ff] transition"
                  >
                    Sign in
                  </Button>
                </p>
              </div>

              <div className="mt-6 text-center text-xs text-muted-foreground">
                <p>
                  By signing up, you agree to our{" "}
                  <a href="/terms" className="text-[#3ea6ff] hover:underline">
                    Terms of Service
                  </a>{" "}
                  and{" "}
                  <a href="/privacy" className="text-[#3ea6ff] hover:underline">
                    Privacy Policy
                  </a>
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <style>{`
        @keyframes blob {
          0%, 100% { transform: translate(0, 0) scale(1); }
          33% { transform: translate(30px, -50px) scale(1.1); }
          66% { transform: translate(-20px, 20px) scale(0.9); }
        }
        .animate-blob { animation: blob 7s infinite; }
        .animation-delay-2000 { animation-delay: 2s; }
        .animation-delay-4000 { animation-delay: 4s; }
      `}</style>
    </div>
  );
}

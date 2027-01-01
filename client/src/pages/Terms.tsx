import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const sections: Array<[string, string]> = [
  [
    "Using TRILLIONER LINK",
    "TRILLIONER LINK is a social and creator platform operated by WHYTRL. By creating an account or using the service, you agree to these basic terms. If you do not agree, please do not use the service.",
  ],
  [
    "Your account",
    "You are responsible for your account, your password, and activity under your account. Provide accurate information, keep your login details private, and tell us through the app if you believe your account has been used without your permission. Some features, such as monetization, may require identity or age verification.",
  ],
  [
    "Your content",
    "You keep ownership of the content you post. By posting, you give TRILLIONER LINK permission to store, display, and share that content within the service so other users can see it as you intended. Only post content you have the right to share.",
  ],
  [
    "Acceptable use",
    "Do not use the service to break the law, harass or threaten others, post spam or scams, infringe copyright, impersonate others, or try to disrupt, hack, or gain unauthorized access to the service or other accounts. We may remove content or restrict accounts that break these rules.",
  ],
  [
    "Marketplace and payments",
    "Buying, selling, and creator earnings features may have additional rules shown in the app. Prices, availability, and payouts depend on those features and on third-party payment providers, and are not guaranteed.",
  ],
  [
    "Service availability",
    "We work to keep TRILLIONER LINK available and improving, but the service is provided as-is and may change, pause, or have errors. Features described in the app may be updated or removed over time.",
  ],
  [
    "Ending use",
    "You may stop using the service at any time. We may suspend or close accounts that seriously or repeatedly break these terms, or where required for safety or legal reasons.",
  ],
  [
    "Changes to these terms",
    "These are basic terms for a growing service and may be updated. When they change, the updated version will be posted on this page.",
  ],
];

export default function Terms() {
  const [, setLocation] = useLocation();
  return (
    <div className="min-h-screen bg-background text-foreground px-4 py-10">
      <div className="mx-auto w-full max-w-3xl">
        <p className="whitespace-nowrap text-xl font-bold text-[#0866ff]">TRILLIONER LINK</p>
        <h1 className="mt-4 text-3xl font-bold sm:text-4xl">Terms of Service</h1>
        <p className="mt-2 text-sm text-muted-foreground">Last updated: January 2027</p>

        <Card className="mt-6 border border-border bg-card p-6 text-card-foreground sm:p-8">
          <div className="space-y-6">
            {sections.map(([title, body]) => (
              <section key={title}>
                <h2 className="text-lg font-semibold text-foreground">{title}</h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">{body}</p>
              </section>
            ))}
          </div>
        </Card>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={() => setLocation("/")}>Go home</Button>
          <Button variant="outline" className="border-border bg-card" onClick={() => setLocation("/privacy")}>
            Privacy Policy
          </Button>
          <Button variant="outline" className="border-border bg-card" onClick={() => setLocation("/signup")}>
            Create account
          </Button>
        </div>
      </div>
    </div>
  );
}

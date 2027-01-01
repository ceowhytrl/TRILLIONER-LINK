import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const sections: Array<[string, string]> = [
  [
    "What we collect",
    "To run your account we collect the information you give us, such as your email address, profile details, posts, videos, messages, and settings. If you sign in with Google, we receive basic account information from Google to sign you in. If you use verification or monetization features, we may collect the identity, age, or payment information those features ask for. We also collect basic technical information, such as device and usage data, to keep the service working and secure.",
  ],
  [
    "How we use it",
    "We use your information to provide and improve TRILLIONER LINK: signing you in, showing your content to the audience you choose, running creator and marketplace features, preventing abuse and fraud, and fixing problems with the service.",
  ],
  [
    "What other users can see",
    "Content you post publicly, and profile information you make public, can be seen by other users. Content you send privately, such as direct messages, is intended for the people you send it to. Please think before sharing sensitive personal information in posts or messages.",
  ],
  [
    "Service providers",
    "We use third-party providers to operate the service, for example for sign-in (such as Google/Firebase), hosting, databases, and payments. Those providers process information only as needed to provide their part of the service, under their own privacy terms.",
  ],
  [
    "Security",
    "We use reasonable technical measures to protect accounts and data, but no online service can guarantee perfect security. Use a strong, unique password and never share your password or one-time codes with anyone.",
  ],
  [
    "Your choices",
    "You can update your profile and settings in the app, and you may stop using the service at any time. For account or privacy questions, contact us through the support options in the app.",
  ],
  [
    "Children",
    "TRILLIONER LINK is not intended for children below the minimum age required in their country to use social media services. Age verification may be required for some features.",
  ],
  [
    "Changes to this policy",
    "This is a basic privacy policy for a growing service and may be updated as features change. When it changes, the updated version will be posted on this page.",
  ],
];

export default function Privacy() {
  const [, setLocation] = useLocation();
  return (
    <div className="min-h-screen bg-background text-foreground px-4 py-10">
      <div className="mx-auto w-full max-w-3xl">
        <p className="whitespace-nowrap text-xl font-bold text-[#0866ff]">TRILLIONER LINK</p>
        <h1 className="mt-4 text-3xl font-bold sm:text-4xl">Privacy Policy</h1>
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
          <Button variant="outline" className="border-border bg-card" onClick={() => setLocation("/terms")}>
            Terms of Service
          </Button>
          <Button variant="outline" className="border-border bg-card" onClick={() => setLocation("/signup")}>
            Create account
          </Button>
        </div>
      </div>
    </div>
  );
}

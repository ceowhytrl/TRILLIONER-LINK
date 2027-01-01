import { RefreshCw, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function UpdateAppPrompt() {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    let disposed = false;
    const watchRegistration = (registration: ServiceWorkerRegistration) => {
      const checkForUpdate = () => {
        if (registration.waiting && navigator.serviceWorker.controller) setWaitingWorker(registration.waiting);
      };
      checkForUpdate();
      registration.addEventListener("updatefound", () => {
        const worker = registration.installing;
        if (!worker) return;
        worker.addEventListener("statechange", () => {
          if (!disposed && worker.state === "installed" && navigator.serviceWorker.controller) setWaitingWorker(worker);
        });
      });
      const timer = window.setInterval(() => void registration.update(), 60_000);
      return () => window.clearInterval(timer);
    };
    const cleanupPromise = navigator.serviceWorker.ready.then(watchRegistration);
    return () => { disposed = true; void cleanupPromise; };
  }, []);

  const updateNow = () => {
    if (!waitingWorker) return;
    const onControllerChange = () => window.location.reload();
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange, { once: true });
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
  };

  if (!waitingWorker || dismissed) return null;
  return <div className="fixed inset-x-4 bottom-4 z-[60] sm:left-auto sm:max-w-sm"><Card className="border-border bg-card/95 p-4 shadow-2xl backdrop-blur-xl"><div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-secondary text-[#3ea6ff]"><RefreshCw className="h-5 w-5" /></span><div className="min-w-0 flex-1"><p className="font-semibold text-foreground">New TRILLIONER LINK update</p><p className="mt-1 text-sm text-muted-foreground">A newer version is ready. Update now to use the latest features.</p><div className="mt-3 flex flex-wrap gap-2"><Button onClick={updateNow} className="bg-[#0866ff] text-white hover:bg-[#0756d6]">Update now</Button><Button variant="outline" onClick={() => setDismissed(true)} className="border-border bg-transparent text-foreground">Later</Button></div></div><button aria-label="Close update prompt" onClick={() => setDismissed(true)} className="rounded-full p-1 text-muted-foreground hover:bg-accent hover:text-foreground"><X className="h-4 w-4" /></button></div></Card></div>;
}

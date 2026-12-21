import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { CheckCircle2, Download, Share, Wifi } from "lucide-react";
import { Modal } from "./core";
import "./install.css";

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
type Installation = {
  state: "available" | "requesting" | "accepted" | "installed";
  install: () => void;
};
const InstallContext = createContext<Installation | null>(null);

function portalManifest(role: string) {
  // Never derive the launch address from a fragment, query, or owner setup key.
  const path = location.pathname;
  if (!role || !window.isSecureContext) return "";
  if (role === "Student" && ["/", "/student.platform"].includes(path))
    return "/manifest.webmanifest";
  const key = path.match(/^\/s\/([\w-]{24})$/)?.[1];
  return key ? "/api?manifest=" + key : "";
}

const standalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

export function InstallProvider({
  role,
  children,
}: {
  role: string;
  children: ReactNode;
}) {
  const href = portalManifest(role);
  const [state, setState] = useState<Installation["state"]>(() =>
    standalone() ? "installed" : "available",
  );
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [guide, setGuide] = useState(false);

  useEffect(() => {
    if (!href) return;
    const mode = window.matchMedia("(display-mode: standalone)");
    const ready = (event: Event) => {
      event.preventDefault();
      if (standalone()) return;
      setPrompt(event as InstallPrompt);
      setState("available");
    };
    const installed = () => {
      setPrompt(null);
      setGuide(false);
      setState("installed");
    };
    const changed = () => {
      if (standalone()) installed();
      else setState("available");
    };
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", installed);
    mode.addEventListener?.("change", changed);
    // Attach only once the server has confirmed the current portal. Keep it
    // mounted while moving from the launch screen through sign-in to Settings.
    const link = document.createElement("link");
    link.rel = "manifest";
    link.href = href;
    document.head.append(link);
    return () => {
      link.remove();
      window.removeEventListener("beforeinstallprompt", ready);
      window.removeEventListener("appinstalled", installed);
      mode.removeEventListener?.("change", changed);
    };
  }, [href]);

  async function install() {
    if (state !== "available") return;
    if (!prompt) {
      setGuide(true);
      return;
    }
    // The browser accepts each prompt only once, during a user gesture.
    setPrompt(null);
    setGuide(false);
    setState("requesting");
    try {
      await prompt.prompt();
      const { outcome } = await prompt.userChoice;
      setState((s) =>
        s === "installed"
          ? s
          : outcome === "accepted"
            ? "accepted"
            : "available",
      );
    } catch {
      setState("available");
      setGuide(true);
    }
  }

  return (
    <InstallContext.Provider value={href ? { state, install } : null}>
      {children}
      {guide && href && (
        <Modal title="Install SkillTrail" close={() => setGuide(false)}>
          <div className="installGuide">
            <div className="installPreview">
              <img width="56" height="56" alt="" src="/brand/app-192.png" />
              <div>
                <strong>SkillTrail</strong>
                <small>{role} portal · KIT Coimbatore</small>
              </div>
            </div>
            {prompt ? (
              <button type="button" className="primary" onClick={install}>
                <Download aria-hidden="true" /> Install now
              </button>
            ) : (
              <InstallSteps />
            )}
            <p className="installHint">
              <Wifi aria-hidden="true" />
              Open this portal from your app icon. Sign-in and campus data need
              an internet connection.
            </p>
          </div>
        </Modal>
      )}
    </InstallContext.Provider>
  );
}

function InstallSteps() {
  const ua = navigator.userAgent;
  const apple =
    /iPhone|iPad|iPod/.test(ua) ||
    (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua);
  const safari =
    /Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome/.test(ua);
  return (
    <ol>
      {apple ? (
        <>
          <li>
            Open this portal in <strong>Safari</strong> on your iPhone or iPad.
          </li>
          <li>
            Tap <Share aria-label="Share icon" /> <strong>Share</strong>, then{" "}
            <strong>Add to Home Screen</strong>.
          </li>
          <li>
            Turn on <strong>Open as Web App</strong> if shown, then tap{" "}
            <strong>Add</strong>.
          </li>
        </>
      ) : android ? (
        <>
          <li>
            Open this portal in <strong>Chrome</strong> outside WhatsApp or
            Gmail.
          </li>
          <li>
            Tap the <strong>⋮</strong> menu and choose{" "}
            <strong>Add to Home screen</strong> or <strong>Install app</strong>.
          </li>
          <li>
            Choose <strong>Install</strong> if offered, then confirm.
          </li>
        </>
      ) : safari ? (
        <>
          <li>
            In Safari, open the <strong>File</strong> menu.
          </li>
          <li>
            Select <strong>Add to Dock</strong> and confirm with{" "}
            <strong>Add</strong>.
          </li>
        </>
      ) : (
        <>
          <li>
            Open this portal in a regular <strong>Chrome</strong> or{" "}
            <strong>Edge</strong> window.
          </li>
          <li>
            Select the install icon in the address bar. In Chrome you can also
            open{" "}
            <strong>⋮ → Cast, save, and share → Install page as app</strong>.
          </li>
          <li>
            Confirm with <strong>Install</strong>. If the option is missing,
            check your apps for SkillTrail.
          </li>
        </>
      )}
    </ol>
  );
}

export function InstallButton({ settings = false }: { settings?: boolean }) {
  const app = useContext(InstallContext);
  if (!app) return null;
  if (app.state === "installed" || app.state === "accepted")
    return settings ? (
      <span className="installStatus" role="status">
        <CheckCircle2 aria-hidden="true" />
        {app.state === "installed" ? "App installed" : "Installation requested"}
      </span>
    ) : null;
  return (
    <button
      className="installApp"
      type="button"
      onClick={app.install}
      disabled={app.state === "requesting"}
    >
      <Download aria-hidden="true" />
      {settings ? "Install SkillTrail" : "Install app"}
    </button>
  );
}

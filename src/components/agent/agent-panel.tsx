"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUp, Mic, MicOff, Sparkles, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { cn } from "@/lib/utils";

type Block = { type: string; text?: string };
type Msg = { role: "user" | "assistant"; content: string | Block[] };

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

const STORE = "studio-agent-conv";
const LANGS = [
  { code: "fr-FR", label: "FR" },
  { code: "ar-MA", label: "دارجة" },
];

function visible(messages: Msg[]) {
  const out: { role: "user" | "assistant"; text: string }[] = [];
  for (const m of messages) {
    if (typeof m.content === "string") {
      if (m.content.trim()) out.push({ role: m.role, text: m.content });
      continue;
    }
    const text = m.content
      .filter((b) => b.type === "text" && b.text)
      .map((b) => b.text)
      .join("\n")
      .trim();
    if (text) out.push({ role: m.role, text });
  }
  return out;
}

function lastAssistantText(messages: Msg[]) {
  const v = visible(messages);
  const last = v[v.length - 1];
  return last?.role === "assistant" ? last.text : "";
}

function Avatar({ logoUrl, size = 28 }: { logoUrl: string | null; size?: number }) {
  return logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={logoUrl} alt="" width={size} height={size} className="shrink-0 rounded-md object-cover" style={{ width: size, height: size }} />
  ) : (
    <span className="grid shrink-0 place-items-center rounded-md bg-fg text-bg" style={{ width: size, height: size }}>
      <Sparkles className="size-[60%]" strokeWidth={2} aria-hidden />
    </span>
  );
}

export function AgentPanel({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [lang, setLang] = useState(LANGS[0].code);
  const [speak, setSpeak] = useState(false);
  const recRef = useRef<Recognition | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const loaded = useRef(false);

  function openPanel() {
    if (!loaded.current) {
      loaded.current = true;
      try {
        const saved = sessionStorage.getItem(STORE);
        if (saved) setMessages(JSON.parse(saved) as Msg[]);
        setSpeak(localStorage.getItem("studio-agent-speak") === "1");
        setLang(localStorage.getItem("studio-agent-lang") ?? LANGS[0].code);
      } catch {}
    }
    setOpen(true);
  }

  useEffect(() => {
    if (!loaded.current) return;
    try {
      sessionStorage.setItem(STORE, JSON.stringify(messages));
    } catch {}
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, busy]);

  function say(text: string) {
    if (!speak || !text || typeof window === "undefined" || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "fr-FR";
    window.speechSynthesis.speak(u);
  }

  async function send(text: string) {
    const t = text.trim();
    if (!t || busy) return;
    const next: Msg[] = [...messages, { role: "user", content: t }];
    setMessages(next);
    setInput("");
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      const data = (await res.json()) as { messages?: Msg[]; navigate?: string; changed?: boolean; error?: string };
      if (!res.ok || !data.messages) {
        setError(data.error ?? "Erreur.");
        return;
      }
      setMessages(data.messages);
      say(lastAssistantText(data.messages));
      if (data.navigate) router.push(data.navigate);
      else if (data.changed) router.refresh();
    } catch {
      setError("Pas de réseau.");
    } finally {
      setBusy(false);
    }
  }

  function toggleMic() {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      setError("Micro non disponible sur ce navigateur (utilise Chrome ou Safari).");
      return;
    }
    const rec = new Ctor();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = false;
    let finalText = "";
    rec.onresult = (e) => {
      let interim = "";
      finalText = "";
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      setInput((finalText + interim).trim());
    };
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
      if (finalText.trim()) void send(finalText);
    };
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setError(null);
    setListening(true);
    rec.start();
  }

  function reset() {
    setMessages([]);
    setError(null);
    window.speechSynthesis?.cancel();
  }

  const shown = visible(messages);
  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={openPanel}
          aria-label={`Parler à ${name}`}
          className="fixed right-4 bottom-[84px] z-40 flex items-center gap-2 rounded-full border border-line-strong bg-surface py-2 pr-4 pl-2 text-[13.5px] font-medium text-fg shadow-[0_8px_24px_rgba(0,0,0,.5)] hover:bg-raised md:right-6 md:bottom-6"
        >
          <Avatar logoUrl={logoUrl} size={30} />
          {name}
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 md:bg-black/30" onClick={() => setOpen(false)}>
          <section
            role="dialog"
            aria-label={name}
            onClick={(e) => e.stopPropagation()}
            className="flex h-dvh w-full flex-col border-l border-line bg-panel md:w-[420px]"
          >
            <header className="flex items-center gap-2.5 border-b border-line px-4 py-3 pt-[max(12px,env(safe-area-inset-top))]">
              <Avatar logoUrl={logoUrl} />
              <p className="min-w-0 flex-1 truncate font-display text-[15px] font-semibold">{name}</p>
              <button
                type="button"
                onClick={() => {
                  const v = !speak;
                  setSpeak(v);
                  localStorage.setItem("studio-agent-speak", v ? "1" : "0");
                  if (!v) window.speechSynthesis?.cancel();
                }}
                aria-label={speak ? "Couper la voix" : "Lire les réponses à voix haute"}
                className="grid size-9 place-items-center rounded-md text-mute hover:bg-raised hover:text-fg"
              >
                {speak ? <Volume2 className="size-[18px]" /> : <VolumeX className="size-[18px]" />}
              </button>
              <button type="button" onClick={reset} aria-label="Nouvelle conversation" className="grid size-9 place-items-center rounded-md text-mute hover:bg-raised hover:text-fg">
                <Trash2 className="size-[17px]" />
              </button>
              <button type="button" onClick={() => setOpen(false)} aria-label="Fermer" className="grid size-9 place-items-center rounded-md text-mute hover:bg-raised hover:text-fg">
                <X className="size-[19px]" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-4 py-4">
              {shown.length === 0 && (
                <div className="mt-10 grid justify-items-center gap-3 text-center">
                  <Avatar logoUrl={logoUrl} size={44} />
                  <p className="text-[14px] text-mute">Goul liya chno bghiti. Ex. :</p>
                  <div className="grid w-full gap-2">
                    {["Fin wslo les projets ?", "Créé projet test walkthrough, plafond 50", "Zid f journal : idée…"].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => (s.endsWith("…") ? setInput(s.slice(0, -1)) : send(s))}
                        className="rounded-lg border border-line bg-surface px-3 py-2.5 text-left text-[13.5px] text-fg hover:bg-raised"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="grid gap-3">
                {shown.map((m, i) => (
                  <div
                    key={i}
                    className={cn(
                      "max-w-[88%] rounded-xl px-3.5 py-2.5 text-[14px] leading-relaxed whitespace-pre-wrap",
                      m.role === "user" ? "justify-self-end bg-raised text-fg" : "justify-self-start border border-line bg-surface text-fg",
                    )}
                  >
                    {m.text}
                  </div>
                ))}
                {busy && <div className="justify-self-start rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[14px] text-mute">…</div>}
                {error && <p className="text-[13px] text-bad">{error}</p>}
                <div ref={endRef} />
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send(input);
              }}
              className="grid gap-2 border-t border-line p-3 pb-[max(12px,env(safe-area-inset-bottom))]"
            >
              <div className="flex items-end gap-2">
                <button
                  type="button"
                  onClick={toggleMic}
                  aria-label={listening ? "Arrêter le micro" : "Parler"}
                  className={cn(
                    "grid size-11 shrink-0 place-items-center rounded-full border",
                    listening ? "border-bad/40 bg-bad/15 text-bad" : "border-line bg-surface text-fg hover:bg-raised",
                  )}
                >
                  {listening ? <MicOff className="size-[19px]" /> : <Mic className="size-[19px]" />}
                </button>
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void send(input);
                    }
                  }}
                  rows={1}
                  placeholder={listening ? "Kantsenna…" : "Kteb wla dwi…"}
                  className="max-h-32 min-h-11 flex-1 resize-none rounded-xl border border-line bg-bg px-3 py-2.5 text-[15px] text-fg placeholder:text-faint focus:border-acc focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy || !input.trim()}
                  aria-label="Envoyer"
                  className="grid size-11 shrink-0 place-items-center rounded-full bg-acc text-white hover:bg-acc-hover disabled:opacity-40"
                >
                  <ArrowUp className="size-[19px]" />
                </button>
              </div>
              <div className="flex items-center gap-1 text-[12px] text-faint">
                Micro :
                {LANGS.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => {
                      setLang(l.code);
                      localStorage.setItem("studio-agent-lang", l.code);
                    }}
                    className={cn("rounded px-1.5 py-0.5", lang === l.code ? "bg-raised text-fg" : "hover:text-fg")}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

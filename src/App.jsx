import { useMemo, useState, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";

/* Clients & env */
const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);
const WORKER_URL = import.meta.env.VITE_WORKER_URL;

export default function App() {
  const [step, setStep] = useState("start"); 
  const [count, setCount] = useState("");
  const [time, setTime] = useState("");

  // Per-person flow
  const [idx, setIdx] = useState(0);
  const [people, setPeople] = useState([]);

  
  const [q1, setQ1] = useState("");
  const [era, setEra] = useState("");     
  const [mood, setMood] = useState("");   
  const [q4, setQ4] = useState("");

  // Results
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]); 
  const [pickIndex, setPickIndex] = useState(0);

  // Posters
  const [posterUrl, setPosterUrl] = useState(null);
  const [posterLoading, setPosterLoading] = useState(false);

  const eraChips = useMemo(() => ["New", "Classic"], []);
  const moodChips = useMemo(() => ["Fun", "Serious", "Inspiring", "Scary"], []);

  /* -------- Page title (tab) -------- */
  useEffect(() => {
    if (step === "result" && results?.[pickIndex]) {
      const m = results[pickIndex];
      document.title = `${m.title} (${m.release_year}) – PopChoice`;
    } else {
      document.title = "PopChoice";
    }
  }, [step, results, pickIndex]);

  /* -------- Worker helpers -------- */
  async function getEmbedding(text) {
    const r = await fetch(`${WORKER_URL}/embed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!r.ok) throw new Error(`Embedding failed: ${r.status} ${await r.text().catch(() => "")}`);
    const { embedding } = await r.json();
    return embedding;
  }

  async function getPoster(title, year) {
    try {
      setPosterLoading(true);
      const r = await fetch(`${WORKER_URL}/poster`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, year }),
      });
      if (!r.ok) { setPosterUrl(null); return null; }
      const { image } = await r.json();
      setPosterUrl(image || null);
      return image || null;
    } finally {
      setPosterLoading(false);
    }
  }

  /* ---------- Views ---------- */
  if (step === "start") {
    return (
      <div className="shell">
        <main className="app" data-step={step}>
          <header className="brand">
            <img className="logo" src="/popcorn.png" alt="PopChoice" />
            <h1 className="app-title">PopChoice</h1>
          </header>

          <section className="card">
            <input
              className="input"
              placeholder="How many people?"
              value={count}
              onChange={(e) => setCount(e.target.value)}
            />
            <input
              className="input"
              style={{ marginTop: 12 }}
              placeholder="How much time do you have?"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
            <button
              className="cta"
              onClick={() => {
                const n = parseInt(count, 10);
                if (!n || n < 1) return alert("Enter a number of people");
                setPeople([]); setIdx(0);
                setQ1(""); setEra(""); setMood(""); setQ4("");
                setStep("q");
              }}
            >
              Start
            </button>
          </section>
        </main>
      </div>
    );
  }

  if (step === "q") {
    const n = parseInt(count, 10);
    const isLast = idx === n - 1;

    return (
      <div className="shell">
        <main className="app" data-step={step}>
          <header className="brand">
            <img className="logo" src="/popcorn.png" alt="PopChoice" />
            <div className="person-number">{idx + 1}</div>
          </header>

          <section className="card">
            <label>What’s your favorite movie and why?</label>
            <textarea
              className="textarea"
              placeholder="The Shawshank Redemption..."
              value={q1}
              onChange={(e) => setQ1(e.target.value)}
            />

            <label>Are you in the mood for something new or a classic?</label>
            <div className="chip-row">
              {eraChips.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`chip${era === c ? " active" : ""}`}
                  onClick={() => setEra(c)}
                >
                  {c}
                </button>
              ))}
            </div>

            <label>What are you in the mood for?</label>
            <div className="chip-row">
              {moodChips.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`chip${mood === c ? " active" : ""}`}
                  onClick={() => setMood(c)}
                >
                  {c}
                </button>
              ))}
            </div>

            <label>Which famous film person would you love to be stranded on an island with and why?</label>
            <textarea
              className="textarea"
              placeholder="Tom Hanks because..."
              value={q4}
              onChange={(e) => setQ4(e.target.value)}
            />

            <button
              className="cta"
              disabled={loading}
              onClick={async () => {
                if (!q1 || !era || !mood || !q4) return alert("Please answer all fields.");

                const next = [...people, { q1, era, mood, q4 }];
                setPeople(next);

                if (!isLast) {
                  setIdx((i) => i + 1);
                  setQ1(""); setEra(""); setMood(""); setQ4("");
                  return;
                }

                try {
                  setLoading(true);
                  const vibeLines = next
                    .map((p, i) => `Person ${i + 1}: Fav=${p.q1} | Era=${p.era} | Mood=${p.mood} | Island=${p.q4}`)
                    .join("\n");
                  const prompt = `People: ${count}\nTime: ${time}\n${vibeLines}`;

                  const embedding = await getEmbedding(prompt);
                  const { data, error } = await supabase.rpc("match_movies", {
                    query_embedding: embedding,
                    match_count: 5,
                  });
                  if (error) throw error;
                  if (!data?.length) throw new Error("No match found.");

                  await getPoster(data[0].title, data[0].release_year);

                  setResults(data);
                  setPickIndex(0);
                  setStep("result");
                } catch (e) {
                  alert(e.message || "Something went wrong.");
                  console.error(e);
                } finally {
                  setLoading(false);
                }
              }}
            >
              {isLast ? "Get Movie" : "Next Person"}
            </button>
          </section>
        </main>
      </div>
    );
  }

  // ===== Result view =====
  const current = results[pickIndex];

  return (
    <div className="shell">
      <main className="app" data-step={step}>
        <section className="card">
          <h1 className="result-title">
            {current?.title} ({current?.release_year})
          </h1>

          {/* Poster from TMDB via Worker */}
          {posterLoading ? (
            <div style={{opacity:.8}}>Loading poster…</div>
          ) : posterUrl ? (
            <img className="poster" src={posterUrl} alt={`${current?.title} poster`} />
          ) : null}

          {/* Only the synopsis now */}
          <p className="result-desc">{current?.content}</p>

          <button
            className="cta"
            onClick={async () => {
              const nextIndex = (pickIndex + 1) % results.length;
              setPickIndex(nextIndex);

              // update poster for the newly selected title
              await getPoster(results[nextIndex].title, results[nextIndex].release_year);
            }}
          >
            Next Movie
          </button>
        </section>
      </main>
    </div>
  );
}

PopChoice – AI Movie Recommender (React + Vite)

Helps groups pick a movie fast. You answer a few simple questions → we turn your answers into an embedding, search a Supabase vector index of movies, and show the best match with a short AI explanation and poster.

We implemented the required 3 questions and added one optional “fun” question (toggleable) for extra personalization.

✨ Features

Start → Questions → Result

OpenAI embeddings (via Cloudflare Worker) + Supabase vector search

Movie poster fetch (via Worker)

AI explanation (“why this movie fits you”)

Next Movie cycles through the top 5 matches

🧰 Tech

React + Vite

Supabase (RPC match_movies over a vector column)

Cloudflare Workers (exposes /embed, /explain, /poster routes; keeps API keys off the client)

Plain CSS

📁 Project Structure
popchoice/
├─ public/
├─ src/
│ ├─ App.jsx
│ ├─ index.css
│ ├─ main.jsx
│ └─ lib/
│ └─ supabase.js
├─ .env
├─ .env.example
├─ .gitignore
├─ package.json
├─ index.html
└─ README.md

🔐 Environment Variables

Create .env (do not commit) from this template and fill in your values:

.env.example

# Supabase

VITE_SUPABASE_URL=your-supabase-url
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key

# Cloudflare Worker that calls OpenAI/Poster APIs on your behalf

VITE_WORKER_URL=https://your-worker.workers.dev

I keep secrets in the Worker, not the browser. If you ever call OpenAI directly from the UI, you’d add VITE_OPENAI_API_KEY=... and accept the security trade-off. Not required here.

🧪 Local Development

# 1) install deps

npm install

# 2) create and fill your env file

cp .env.example .env

# edit .env with your values

# 3) run the app

npm run dev

Open the printed http://localhost:\*\*\*\*.

▶️ How It Works (Flow)

User answers 3 required questions
(optional 4th “fun” question is hidden behind a small toggle).

Answers are concatenated into one string.

Worker → OpenAI text-embedding-3-small → embedding.

Supabase RPC match_movies(query_embedding, match_count) returns top 5.

Worker → generates a friendly explanation for the top pick.

Worker → fetches a poster for the title/year.

Result card shows title + year, poster, short description, Next Movie.

🧱 Database & Seeding (Movies)

The app expects a Supabase table with:

Movie metadata (title, release_year, description)

An RPC function match_movies(query_embedding vector, match_count int) that returns nearest neighbors (cosine similarity)

You can seed from your content.js by:

Creating embeddings for each movie (one-off script or your Worker).

Inserting rows with the embedding into Supabase.

Ensuring the match_movies function exists and uses the same embedding dimension as your model.

(Small catalog is fine for the assignment.)

🖼️ Screenshots :

![start-view](start-view.png)
![questions-view-first-person](questions-view-first-person.png)
![questions-view-first-person-rest](questions-view-first-person-rest.png)
![questions-view-second-person](questions-view-second-person.png)
![questions-view-second-person-rest](questions-view-second-person-rest.png)
![movie-output-view.png](movie-output-view.png)
![movie-output-view-rest](movie-output-view-rest.png)

🚀 Deploy

Frontend: Vercel or Netlify (Vite)

Worker: Cloudflare Workers
Routes used by the app:

POST /embed → { text } → { embedding }

POST /explain → { answers, movie } → { explanation }

POST /poster → { title, year } → { image }

Supabase: hosted project; set VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY in your frontend .env.

🔄 Scripts
npm run dev # start Vite (HMR)
npm run build # production build
npm run preview # preview production build locally

📝 Reflection

Building PopChoice connected several pieces: prompt design, embeddings, vector similarity, and UI state management. The main challenge was securely calling OpenAI; I solved this by proxying through a Cloudflare Worker so no keys live in the browser.

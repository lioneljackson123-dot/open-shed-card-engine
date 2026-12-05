# Session 7 and 8 First-day questions practice app

## Session 9 chatbot

Run `node start.mjs` and open `/practice/chatbot.html` on the printed local address. Practice mode matches fixture keywords in `questions.csv` and makes no model request. Ask “Where can I find stationery?” and “Where can I check payroll?” to compare a saved answer with a no-match result.

For approved live use, set `OPENAI_MODEL` and `OPENAI_API_KEY` privately and start with `node --env-file=.env.local start.mjs`. The live option also needs the existing private Supabase connection. OpenAI gets the question and candidate IDs and questions. The server reads the answer from the matched saved row and displays its source, configured and reported models, and a local trace ID. Trace steps contain outcomes and do not log question or answer text.

## Local Session 7 proposal review

Run `node --test review.test.mjs` to reproduce the write-guard checks. Run `node start.mjs` and open the **Local proposal review** URL it prints. The reviewer code is generated for that server run. Enter it in the review page and keep it out of evidence.

Create and decline one proposal, then create and approve a fresh one. To check a stale proposal, restart the server, create two drafts against the original value, approve one, and try to approve the other. Compare the saved answer and write count after each decision.

The review uses a separate fictional record in a loopback-only, in-memory store. The existing Supabase route uses read-only access. Restarting clears the practice state and creates a new reviewer code. A shared deployment would need authenticated reviewer roles and a transactional version check, decision record and update in its shared store.

Open the classroom browser demo from the Hub to try the exercises. It uses a saved copy of the 12 fictional questions from Session 6.

## Connect the local app

Open this extracted folder in Codex. Follow the Session 6 setup in START-HERE.md if you need to connect your own Supabase practice project. You can reuse the project, table and approved connection from Session 6. Add the connection to your own ignored connection.local.json using connection.example.json as a template. Start with Node 20 or later and run `node start.mjs`. Open the address that Codex shows. The default port is 4866. If you already have a server running there, set APP_PORT to a spare port for this copy. The site reads the live practice table after connection.

Keep the First-day questions website open. Select **Session 7 · Chat** to ask “Where can I find stationery?” or check a missing answer. Try a direct change and inspect the review draft. Compare the answer with the Session 6 website and table.

Choose **Session 8 · Evidence and trace** to test Clear, Cropped, Conflict and Unsupported. Use the files in the evidence ZIP if you want to compare the sources manually. Open **Trace this run** and check which LangGraph steps ran. The trace uses the Langfuse SDK in the browser. The demo prepares drafts for review and reads the existing app data.

The starting answer in the sample CSV is “In the supply cupboard.” The new classroom sources say “At the front desk.” If you changed or removed your own stationery example in Session 6, use your actual saved answer and record what you observed.

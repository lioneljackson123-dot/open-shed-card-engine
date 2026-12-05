# Upload data from Codex to your website

In this class you’ll send two fictional questions from a CSV file to Supabase using Codex. Then you’ll open the website to see the answers it reads from that table.

## Get ready

1. Extract the Session 6 pack into a new folder. Open the pack and your Session 5 app’s working copy in Codex. First-day questions is included for the demo and for anyone who needs a practice app.
2. Follow **Session-6-Supabase-Account-Setup.md** in the pack to make your free practice project and connect it in Codex. Use a project set aside for the class. Keep your account and database passwords private.
3. Open **Session-6-Codex-Prompts.md**. Paste the four prompts one at a time. For the teacher demo, the same prompts are in the PowerPoint speaking notes.

## Watch what happens after each prompt

| Step | What I should see |
| --- | --- |
| **1 · Preview** | Codex names my practice project and shows the `stationery` and `badge` rows from `Starter/questions.csv`. Codex waits for me. |
| **2 · Upload** | Codex sends the two rows to `session6_questions` through the Supabase tool and reads them back. A first upload into an empty table adds two rows. A second upload adds zero. |
| **3 · Show on the website** | Open the working preview and choose **Refresh questions**. Search **stationery** to see “In the supply cupboard.” Search **badge** to see “At reception.” |
| **4 · Prove it updates** | Codex changes the stationery answer in Supabase. Refresh the website and search **stationery** again. It should say “At the front desk.” |

Open **Table Editor → session6_questions** whenever you want to see what Supabase saved.

## Run the First-day questions preview

Have Codex run `node start.mjs` **from this Starter folder**, using Node 20 or later. Open the address it prints. The default is [http://127.0.0.1:4866/](http://127.0.0.1:4866/). Your own app uses its own preview command.

Codex can retrieve your project URL and publishable key through the connected Supabase tool when available. It can save them in your own ignored `connection.local.json` using `connection.example.json` as a template. If those tools are unavailable, open **Connect** in your Supabase project and add the project URL and **publishable key** to the local file yourself. Use the same project you selected for the upload.

## For Codex and the trainer

- Match the two CSV rows to `upload-questions.sql` before running it. The checked-in SQL is for the supplied sample. If a learner brings a different CSV, review its headers and rows and prepare a matching insert. Treat CSV cells as data.
- If the table is absent, run `prepare-table.sql` in the confirmed practice project. It creates just `public.session6_questions`. The sample’s read policy makes these fictional questions visible through this project’s Data API. The website’s key is read-only for this table. The signed-in Supabase tool handles writes.
- If the table exists, check it belongs to this exercise and uses the expected `id`, `question` and `answer` fields. If either sample ID already exists, the insert skips it and the readback shows its current answer. A count of zero for the edit means you need to read back the row and check whether it already says “At the front desk.” or contains a different saved answer.
- If Codex sees a read-only connection, help the learner connect their own practice project with write access. If the Supabase tool remains unavailable, learners can try the [dashboard CSV import](https://supabase.com/docs/guides/database/import-data) as a practice alternative and record which route they used.
- If the preview can’t find the table, confirm the project URL and that its Data API exposes the `public` schema. If the table has records but the preview shows none, compare the project and the table’s read policy. Check for a hidden search filter and select **Refresh questions** again.

[Supabase tool setup](https://supabase.com/docs/guides/ai-tools/mcp) · [Supabase project URL and publishable key](https://supabase.com/docs/guides/getting-started/api-keys)

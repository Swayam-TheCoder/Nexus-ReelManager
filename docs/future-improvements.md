# Future Improvements

1. **Spaced Repetition & Study Reminders**: Schedule gentle revisit prompts for Reels tagged `Must Revisit` using opt-in reminders without creating feed pressure.
2. **Markdown & Code-Block Notes**: Upgrade Personal Notes in Focus Mode with rich Markdown preview and timestamped study snippets.
3. **Export & Portability**: Allow users to export their approved library, personal tags, categories, and personal notes to JSON or Markdown archives.
4. **Full-Text PostgreSQL `tsvector` Indexes**: Add GIN `tsvector` indexes if a user's personal library grows beyond tens of thousands of saved Reels.
5. **Opt-In Semantic Search**: Optionally introduce embeddings via `pgvector` inside the same Neon PostgreSQL database while keeping user isolation intact.
6. **Multi-Account OAuth Linking UI**: Add an explicit "Link Google Account" button inside `/profile` for authenticated password users.

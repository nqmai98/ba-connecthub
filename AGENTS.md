<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Data access goes through the browser client with RLS + DB triggers (roles, notifications, status forcing) as the security boundary; UI hiding is cosmetic.
- Uploaded images live in a private storage bucket and are stored as long-lived signed URLs, because public buckets are blocked in this workspace.
- Student login intent lives in tab-scoped sessionStorage, validates return paths, and is claimed once by the student navigation's replay component through the existing idempotent follow/favorite mutations; this preserves OAuth intent without changing management login flows.

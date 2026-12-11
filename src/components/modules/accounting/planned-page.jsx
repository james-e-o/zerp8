import { getTab, OVERVIEW } from './sections'

// A page whose database side is not built yet. It says what the page is for and what feeds it,
// and shows no figures, so nothing here can be mistaken for real accounting data.
// mode: 'list' (default), 'new' or 'detail'.
export default function PlannedPage({ scope, section, tab, mode = 'list' }) {
  const entry = section === 'overview' ? OVERVIEW[scope] : getTab(scope, section, tab)
  if (!entry) return null

  const heading =
    mode === 'new' ? `New ${entry.title.toLowerCase().replace(/s$/, '')}` : mode === 'detail' ? entry.title.replace(/s$/, '') : entry.title

  return (
    <div className="max-w-3xl space-y-3 font-sans">
      <div className="rounded-xl border border-dashed border-gray-200 bg-white p-5">
        <div className="mb-1 flex items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-900">{heading}</h2>
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-500">Not live yet</span>
        </div>
        <p className="text-xs text-gray-500">{entry.description}</p>

        {mode === 'list' && (
          <>
            <p className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-gray-400">What this page will do</p>
            <ul className="mt-1.5 space-y-1">
              {entry.bullets.map((line) => (
                <li key={line} className="flex gap-2 text-xs text-slate-700">
                  <span className="mt-1.5 size-1 shrink-0 rounded-full bg-core" />
                  {line}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[11px] text-gray-400">Fed by: {entry.fed}</p>
          </>
        )}

        {mode !== 'list' && (
          <p className="mt-4 text-xs text-gray-500">
            The {mode === 'new' ? 'form' : 'detail view'} arrives with the accounting database. Nothing can be saved here yet.
          </p>
        )}
      </div>
    </div>
  )
}

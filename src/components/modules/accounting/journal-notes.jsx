'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'

import supabase from '@/config/supabaseClient'

// Notes on one posted journal. Notes are added, never edited or removed, and work in any period.
// Usage: <JournalNotes journalId={journal.id} />
export default function JournalNotes({ journalId }) {
  const [notes, setNotes] = useState([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!journalId) return
    const { data, error } = await supabase.rpc('acct_journal_notes_list', { p_journal: journalId })
    if (error) { toast.error(error.message || 'Could not load the notes'); setNotes([]); return }
    setNotes(data || [])
  }, [journalId])
  useEffect(() => { load() }, [load])

  async function add() {
    if (!text.trim()) return toast.error('Write the note first')
    setBusy(true)
    const { error } = await supabase.rpc('acct_add_journal_note', { p_journal: journalId, p_note: text })
    setBusy(false)
    if (error) return toast.error(error.message || 'Could not add the note')
    toast.success('Note added')
    setText('')
    load()
  }

  return (
    <div className="space-y-2 rounded-lg border border-gray-100 bg-white p-3">
      <p className="text-xs font-semibold text-slate-900">Notes</p>
      {notes.length === 0 ? (
        <p className="text-[11px] text-gray-400">No notes yet.</p>
      ) : (
        <ul className="space-y-1.5">
          {notes.map((n) => (
            <li key={n.id} className="text-xs text-gray-700">
              <span className="whitespace-pre-line">{n.note}</span>
              <span className="ml-2 text-[11px] text-gray-400">
                {n.by_me ? 'You' : n.by_name || 'A colleague'} · {new Date(n.created_at).toLocaleString()}
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-end gap-2">
        <textarea
          className="min-h-[34px] flex-1 rounded-md border border-gray-200 px-2 py-1 text-xs"
          rows={2}
          maxLength={1000}
          placeholder="Add a note. It cannot be edited or removed later, and it does not change the journal."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="button" disabled={busy || !text.trim()} onClick={add}
          className="h-7 rounded-md bg-core px-3 text-xs text-white hover:bg-core/90 disabled:opacity-50">
          Add note
        </button>
      </div>
    </div>
  )
}

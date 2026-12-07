import { Bold, Italic, List } from 'lucide-react'
import { useRef, useState } from 'react'
import { safeHtml } from '@/lib/safeHtml'

/**
 * Bold, italics, paragraphs and bullet lists, as on the storefront. The box keeps its own text while typing
 * (so the cursor never jumps) and reports cleaned HTML on every change.
 */
export function RichTextEditor({ value, onChange, label }: { value: string; onChange: (html: string) => void; label: string }) {
  const boxRef = useRef<HTMLDivElement>(null)
  // Only the first value is written into the box; after that it is the source of truth.
  const [initial] = useState(() => safeHtml(value))
  const report = () => { if (boxRef.current) onChange(safeHtml(boxRef.current.innerHTML)) }
  const format = (command: 'bold' | 'italic' | 'insertUnorderedList') => {
    boxRef.current?.focus()
    document.execCommand(command)
    report()
  }
  const tool = 'inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-extrabold text-muted-foreground hover:bg-white hover:text-foreground'

  return <div className="overflow-hidden rounded-xl border border-border bg-[#FAFAFA] focus-within:border-secondary focus-within:ring-2 focus-within:ring-secondary/10">
    <div role="toolbar" aria-label="Formatting" className="flex gap-1 border-b border-border bg-[#F3F3F3] p-1.5">
      <button type="button" aria-label="Bold" onMouseDown={event => event.preventDefault()} onClick={() => format('bold')} className={tool}><Bold size={14}/></button>
      <button type="button" aria-label="Italic" onMouseDown={event => event.preventDefault()} onClick={() => format('italic')} className={tool}><Italic size={14}/></button>
      <button type="button" aria-label="Bullet list" onMouseDown={event => event.preventDefault()} onClick={() => format('insertUnorderedList')} className={tool}><List size={14}/>List</button>
    </div>
    <div
      ref={boxRef}
      role="textbox"
      aria-multiline="true"
      aria-label={label}
      contentEditable
      suppressContentEditableWarning
      onInput={report}
      dangerouslySetInnerHTML={{ __html: initial }}
      className="rich-copy min-h-[140px] px-4 py-3 text-xs leading-6 text-foreground outline-none"
    />
  </div>
}

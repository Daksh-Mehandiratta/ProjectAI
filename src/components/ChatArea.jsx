import { useState } from 'react'
import { Sparkles, User, Globe, Copy, Check, RotateCcw } from 'lucide-react'

// ── Inline Markdown Renderer ──────────────────────────────────────────────────
function isSafeUrl(url) {
  return /^(https?:\/\/|mailto:)/i.test(url.trim())
}

function renderInline(text, keyPrefix = 'in') {
  if (!text) return null
  const parts = []
  const pattern = /(<br\s*\/?>|`[^`]+`|\[[^\]]+\]\([^)]+\)|\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|~~[^~]+~~|\*[^*\n]+\*)/gi
  let last = 0
  let match
  let key = 0

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) {
      parts.push(text.slice(last, match.index))
    }
    const raw = match[0]
    const k = `${keyPrefix}-${key++}`

    if (/^<br\s*\/?>$/i.test(raw)) {
      parts.push(<br key={k} />)
    } else if (raw.startsWith('`')) {
      parts.push(
        <code key={k} className="md-code">
          {raw.slice(1, -1)}
        </code>
      )
    } else if (raw.startsWith('[')) {
      const linkMatch = raw.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
      if (linkMatch && isSafeUrl(linkMatch[2])) {
        parts.push(
          <a
            key={k}
            href={linkMatch[2].trim()}
            target="_blank"
            rel="noopener noreferrer"
            className="md-link"
          >
            {renderInline(linkMatch[1], k)}
          </a>
        )
      } else {
        parts.push(raw)
      }
    } else if (raw.startsWith('***')) {
      parts.push(
        <strong key={k}>
          <em>{renderInline(raw.slice(3, -3), k)}</em>
        </strong>
      )
    } else if (raw.startsWith('**')) {
      parts.push(<strong key={k}>{renderInline(raw.slice(2, -2), k)}</strong>)
    } else if (raw.startsWith('~~')) {
      parts.push(<del key={k}>{renderInline(raw.slice(2, -2), k)}</del>)
    } else if (raw.startsWith('*')) {
      parts.push(<em key={k}>{renderInline(raw.slice(1, -1), k)}</em>)
    }
    last = match.index + raw.length
  }

  if (last < text.length) {
    parts.push(text.slice(last))
  }
  return parts
}

// ── Copyable Code Block ───────────────────────────────────────────────────────
function CodeBlock({ lang, code }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // Fallback ignored if clipboard blocked
    }
  }

  return (
    <div className="md-code-block">
      <div className="md-code-header">
        <span className="md-code-lang">{lang || 'code'}</span>
        <button className="md-code-copy" onClick={handleCopy} title="Copy code">
          {copied ? <><Check size={12} /> Copied</> : <><Copy size={12} /> Copy code</>}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  )
}

// ── GFM Table Helpers ─────────────────────────────────────────────────────────
function splitTableRow(row) {
  const trimmed = row.trim().replace(/^\|/, '').replace(/\|$/, '')
  return trimmed.split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, '|'))
}

function isTableSeparator(line) {
  if (!line || !line.includes('|') && !line.includes('-')) return false
  const cells = splitTableRow(line)
  return cells.length > 0 && cells.every(c => /^:?-{3,}:?$/.test(c))
}

function getColumnAlignment(cell) {
  const trimmed = cell.trim()
  if (trimmed.startsWith(':') && trimmed.endsWith(':')) return 'center'
  if (trimmed.endsWith(':')) return 'right'
  return 'left'
}

// ── List Helper (supports nested indentation) ─────────────────────────────────
function getListItem(line) {
  const ulMatch = line.match(/^(\s*)([*\-•])\s+(.+)$/)
  if (ulMatch) {
    return { type: 'ul', indent: ulMatch[1].length, text: ulMatch[3] }
  }
  const olMatch = line.match(/^(\s*)\d+\.\s+(.+)$/)
  if (olMatch) {
    return { type: 'ol', indent: olMatch[1].length, text: olMatch[2] }
  }
  return null
}

function renderList(items, keyPrefix) {
  const root = []
  const stack = []

  items.forEach((item, idx) => {
    const node = { ...item, children: [], key: `${keyPrefix}-${idx}` }
    while (stack.length > 0 && item.indent <= stack[stack.length - 1].indent) {
      stack.pop()
    }
    if (stack.length === 0) {
      root.push(node)
    } else {
      stack[stack.length - 1].children.push(node)
    }
    stack.push(node)
  })

  const buildNodes = (nodes, depth = 0) => {
    if (nodes.length === 0) return null
    const groups = []
    let current = null

    nodes.forEach(node => {
      if (!current || current.type !== node.type) {
        current = { type: node.type, items: [] }
        groups.push(current)
      }
      current.items.push(node)
    })

    return groups.map((group, gi) => {
      const Tag = group.type
      return (
        <Tag
          key={`${keyPrefix}-d${depth}-g${gi}`}
          className={Tag === 'ul' ? 'md-ul' : 'md-ol'}
        >
          {group.items.map(item => (
            <li key={item.key}>
              {renderInline(item.text, item.key)}
              {item.children.length > 0 && buildNodes(item.children, depth + 1)}
            </li>
          ))}
        </Tag>
      )
    })
  }

  return buildNodes(root)
}

// ── Block Markdown Renderer ───────────────────────────────────────────────────
function MarkdownBlock({ content }) {
  const lines = String(content || '').replace(/\r\n/g, '\n').split('\n')
  const output = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    // Code fence
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim()
      const codeLines = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i])
        i++
      }
      output.push(<CodeBlock key={`code-${i}`} lang={lang} code={codeLines.join('\n')} />)
      i++
      continue
    }

    // Markdown table
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableRow(line)
      const aligns = splitTableRow(lines[i + 1]).map(getColumnAlignment)
      const rows = []
      i += 2
      while (i < lines.length && lines[i].trim() !== '' && lines[i].includes('|')) {
        rows.push(splitTableRow(lines[i]))
        i++
      }
      output.push(
        <div key={`table-${i}`} className="md-table-wrap">
          <table className="md-table">
            <thead>
              <tr>
                {headers.map((h, ci) => (
                  <th key={ci} style={{ textAlign: aligns[ci] || 'left' }}>
                    {renderInline(h, `th-${i}-${ci}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, ri) => (
                <tr key={ri}>
                  {headers.map((_, ci) => (
                    <td key={ci} style={{ textAlign: aligns[ci] || 'left' }}>
                      {renderInline(row[ci] ?? '', `td-${i}-${ri}-${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
      continue
    }

    // Headings (h1 - h4)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/)
    if (headingMatch) {
      const level = headingMatch[1].length
      const text = headingMatch[2]
      const Tag = `h${level}`
      output.push(
        <Tag key={`h-${i}`} className={`md-h${level}`}>
          {renderInline(text, `h-${i}`)}
        </Tag>
      )
      i++
      continue
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      output.push(<hr key={`hr-${i}`} className="md-hr" />)
      i++
      continue
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''))
        i++
      }
      output.push(
        <blockquote key={`bq-${i}`} className="md-blockquote">
          <MarkdownBlock content={quoteLines.join('\n')} />
        </blockquote>
      )
      continue
    }

    // Bullet / Numbered list (with nesting)
    if (getListItem(line)) {
      const listItems = []
      while (i < lines.length) {
        const parsed = getListItem(lines[i])
        if (parsed) {
          listItems.push(parsed)
          i++
          continue
        }
        // Allow single blank line between list items of the same list
        if (lines[i].trim() === '' && i + 1 < lines.length && getListItem(lines[i + 1])) {
          i++
          continue
        }
        break
      }
      output.push(
        <div key={`list-${i}`} className="md-list-wrap">
          {renderList(listItems, `list-${i}`)}
        </div>
      )
      continue
    }

    // Blank line
    if (trimmed === '') {
      i++
      continue
    }

    // Paragraph (group consecutive plain lines)
    const paraLines = []
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('>') &&
      !/^#{1,4}\s+/.test(lines[i].trim()) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim()) &&
      !getListItem(lines[i]) &&
      !(lines[i].includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      paraLines.push(lines[i])
      i++
    }
    output.push(
      <p key={`p-${i}`} className="md-p">
        {paraLines.map((pl, pi) => (
          <span key={pi}>
            {pi > 0 && <br />}
            {renderInline(pl, `p-${i}-${pi}`)}
          </span>
        ))}
      </p>
    )
  }

  return <div className="md-body">{output}</div>
}

// ── Assistant Message Action Bar ──────────────────────────────────────────────
function MessageActions({ content, modelName, onRegenerate, canRegenerate }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // ignore
    }
  }

  return (
    <div className="msg-actions">
      <button className="msg-action-btn" onClick={handleCopy} title="Copy response">
        {copied ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy</>}
      </button>
      {canRegenerate && (
        <button className="msg-action-btn" onClick={onRegenerate} title="Regenerate response">
          <RotateCcw size={13} /> Retry
        </button>
      )}
      {modelName && <span className="msg-model-tag">{modelName}</span>}
    </div>
  )
}

// ── ChatArea ──────────────────────────────────────────────────────────────────
export default function ChatArea({ messages, isTyping, isSearching, models = [], onRegenerate }) {
  const getModelName = (modelId) => {
    if (!modelId) return ''
    return models.find(m => m.id === modelId)?.name || modelId
  }

  return (
    <div className="chat-container anim-1">
      {messages.map((msg, idx) => (
        <div key={idx} className={`chat-bubble-wrapper ${msg.role}`}>
          <div className="chat-avatar">
            {msg.role === 'user' ? (
              <div className="user-avatar-small"><User size={13} /></div>
            ) : (
              <div className="ai-avatar-small"><Sparkles size={14} color="white" /></div>
            )}
          </div>
          <div className={`chat-content-col ${msg.role}`}>
            <div className={`chat-bubble ${msg.role}`}>
              {msg.role === 'assistant'
                ? <MarkdownBlock content={msg.content} />
                : msg.content
              }
            </div>
            {msg.role === 'assistant' && !msg.content.startsWith('❌') && (
              <MessageActions
                content={msg.content}
                modelName={getModelName(msg.model)}
                canRegenerate={Boolean(onRegenerate) && !isTyping}
                onRegenerate={() => onRegenerate(idx)}
              />
            )}
          </div>
        </div>
      ))}

      {isTyping && (
        <div className="chat-bubble-wrapper assistant">
          <div className="chat-avatar">
            <div className="ai-avatar-small">
              {isSearching ? <Globe size={14} color="white" /> : <Sparkles size={14} color="white" />}
            </div>
          </div>
          <div className="chat-bubble assistant typing">
            <span className="typing-dots">
              <span /><span /><span />
            </span>
            <span className="typing-label">
              {isSearching ? 'Searching the web...' : 'Thinking...'}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

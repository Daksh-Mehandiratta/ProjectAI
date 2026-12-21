import { useState, useMemo } from 'react'
import {
  Plus, Search, MessageSquare, Wrench, Settings,
  ChevronsLeft, Clock, Library, Trash2, Bookmark
} from 'lucide-react'

const NAV_ICONS = { MessageSquare, Wrench, Settings }

function groupChatsByDate(chats) {
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startOfYesterday = startOfToday - 86400000
  const startOfLast7Days = startOfToday - 7 * 86400000

  const groups = {
    today: [],
    yesterday: [],
    previous: [],
    older: [],
  }

  const sorted = [...chats].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
  for (const chat of sorted) {
    const ts = chat.updatedAt || chat.createdAt || 0
    if (ts >= startOfToday) groups.today.push(chat)
    else if (ts >= startOfYesterday) groups.yesterday.push(chat)
    else if (ts >= startOfLast7Days) groups.previous.push(chat)
    else groups.older.push(chat)
  }

  return groups
}

function matchesSearch(chat, query) {
  const q = query.trim().toLowerCase()
  if (!q) return true
  if ((chat.title || '').toLowerCase().includes(q)) return true
  if (Array.isArray(chat.messages)) {
    return chat.messages.some(m => String(m.content || '').toLowerCase().includes(q))
  }
  return false
}

export default function Sidebar({
  config,
  collapsed,
  onToggleCollapse,
  activeNav,
  onNavChange,
  onNewChat,
  conversations = [],
  activeChatId,
  onLoadHistory,
  onDeleteChat,
  onToggleSaveChat,
  onClearHistory,
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const [activeSection, setActiveSection] = useState('history') // 'history' | 'library'
  const { sidebarNav } = config

  const filteredChats = useMemo(() => {
    const base = activeSection === 'library'
      ? conversations.filter(c => c.saved)
      : conversations
    return base.filter(c => matchesSearch(c, searchQuery))
  }, [conversations, activeSection, searchQuery])

  const grouped = useMemo(() => groupChatsByDate(filteredChats), [filteredChats])

  const renderGroup = (label, items) => {
    if (items.length === 0) return null
    return (
      <div className="history-group">
        <div className="history-group-label">{label}</div>
        {items.map(item => (
          <HistoryItem
            key={item.id}
            item={item}
            isActive={item.id === activeChatId}
            onLoadHistory={onLoadHistory}
            onDeleteChat={onDeleteChat}
            onToggleSaveChat={onToggleSaveChat}
          />
        ))}
      </div>
    )
  }

  return (
    <aside className={`sidebar${collapsed ? ' collapsed' : ''}`}>

      {/* Header */}
      <div className="sidebar-header">
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">AI</div>
          <span className="sidebar-logo-text">Project-AI</span>
        </div>
        <button className="sidebar-collapse-btn" onClick={onToggleCollapse} title="Collapse">
          <ChevronsLeft size={15} />
        </button>
      </div>

      {/* New Chat */}
      <button className="new-chat-btn" onClick={onNewChat}>
        <Plus size={14} /> New Chat
      </button>

      {/* Section tabs: History / Library */}
      <div className="sidebar-tabs">
        <button
          className={`sidebar-tab${activeSection === 'history' ? ' active' : ''}`}
          onClick={() => setActiveSection('history')}
        >
          <Clock size={13} /> History
        </button>
        <button
          className={`sidebar-tab${activeSection === 'library' ? ' active' : ''}`}
          onClick={() => setActiveSection('library')}
        >
          <Library size={13} /> Library
        </button>
      </div>

      {/* Search */}
      <div className="sidebar-search">
        <Search size={13} className="sidebar-search-icon" />
        <input
          className="sidebar-search-input"
          placeholder={activeSection === 'history' ? 'Search chats...' : 'Search library...'}
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
        />
      </div>

      {/* Content */}
      <div className="sidebar-content">
        {filteredChats.length > 0 ? (
          <>
            {renderGroup('Today', grouped.today)}
            {renderGroup('Yesterday', grouped.yesterday)}
            {renderGroup('Previous 7 days', grouped.previous)}
            {renderGroup('Older', grouped.older)}

            {activeSection === 'history' && !searchQuery && conversations.length > 0 && (
              <div className="history-clear-wrap">
                <button className="history-clear-btn" onClick={onClearHistory}>
                  <Trash2 size={12} /> Clear history
                </button>
              </div>
            )}
          </>
        ) : searchQuery ? (
          <div className="sidebar-empty">
            No chats matching "{searchQuery}"
          </div>
        ) : activeSection === 'library' ? (
          <div className="library-empty">
            <Bookmark size={24} style={{ color: '#B0B7C3', marginBottom: 10 }} />
            <div>Bookmark any chat to save it here</div>
          </div>
        ) : (
          <div className="sidebar-empty">
            <Clock size={22} style={{ color: '#B0B7C3', marginBottom: 10 }} />
            <div>No chats yet</div>
            <div style={{ fontSize: 11.5, marginTop: 4, opacity: 0.8 }}>
              Your conversations are saved automatically
            </div>
          </div>
        )}
      </div>

      {/* Bottom Nav */}
      <nav className="sidebar-nav">
        {sidebarNav.map(item => {
          const NavIcon = NAV_ICONS[item.icon]
          return (
            <div
              key={item.id}
              className={`nav-item${activeNav === item.id ? ' active' : ''}`}
              onClick={() => onNavChange(item.id)}
            >
              {NavIcon && <NavIcon size={15} />}
              {item.label}
            </div>
          )
        })}
      </nav>

    </aside>
  )
}

function HistoryItem({ item, isActive, onLoadHistory, onDeleteChat, onToggleSaveChat }) {
  const [hover, setHover] = useState(false)
  return (
    <div
      className={`history-item${isActive ? ' active' : ''}`}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={() => onLoadHistory && onLoadHistory(item)}
      title={item.title}
    >
      <span className="history-item-text">{item.title || 'New Chat'}</span>
      {(hover || item.saved) && (
        <div className="history-item-actions">
          <button
            className={`history-item-action${item.saved ? ' saved' : ''}`}
            onClick={e => {
              e.stopPropagation()
              onToggleSaveChat && onToggleSaveChat(item.id)
            }}
            title={item.saved ? 'Remove from Library' : 'Save to Library'}
          >
            <Bookmark size={12} fill={item.saved ? 'currentColor' : 'none'} />
          </button>
          {hover && (
            <button
              className="history-item-action delete"
              onClick={e => {
                e.stopPropagation()
                onDeleteChat && onDeleteChat(item.id)
              }}
              title="Delete chat"
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>
      )}
    </div>
  )
}

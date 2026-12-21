// src/config.js — All app data & environment settings

// Uses same-origin API when deployed/served by server.js; localhost:5000 during Vite dev
export const API_BASE =
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000' : '')

const config = {
  app: {
    name: 'Project-AI',
    tagline: 'What can I help you with?',
    subtitle: 'How can I help you today?',
    disclaimer: 'Project-AI can make mistakes. Consider checking important information.',
    user: {
      name: 'User',
      plan: 'Free Plan',
      email: '',
      initials: 'U',
    },
    subscription: {
      plan: 'Free',
      resetDate: 'June 30, 2026',
    },
  },

  models: [
    { id: 'openai/gpt-oss-120b', name: 'GPT OSS 120B', badge: 'Best', desc: 'Flagship reasoning & chat (131K)' },
    { id: 'openai/gpt-oss-20b',  name: 'GPT OSS 20B',  badge: 'Fast', desc: 'Lightweight & super fast (131K)'  },
    { id: 'qwen/qwen3.8-27b',    name: 'Qwen 3.8 27B', badge: 'Qwen', desc: 'Coding & multilingual (131K)'     },
  ],

  featureCards: [
    { id: 'write',    label: 'Write',    icon: 'PenLine',    desc: 'Create text content'            },
    { id: 'code',     label: 'Code',     icon: 'Code2',      desc: 'Generate code, debug, explain'  },
    { id: 'analyze',  label: 'Analyze',  icon: 'BarChart3',  desc: 'Analyze data, files, docs'      },
    { id: 'design',   label: 'Design',   icon: 'Image',      desc: 'Create images, UI ideas'        },
    { id: 'research', label: 'Research', icon: 'Search',     desc: 'Get information and insights'   },
    { id: 'summarize',label: 'Summarize',icon: 'FileText',   desc: 'Summarize long content'         },
  ],

  examplePrompts: [
    'Create a landing page',
    'Explain quantum computing',
    'Create a Python function',
    'Summarize this document',
    'Write a marketing email',
    'Debug my React code',
  ],

  sidebarNav: [
    { id: 'models',   label: 'Chat',     icon: 'MessageSquare' },
    { id: 'tools',    label: 'Tools',    icon: 'Wrench'        },
    { id: 'settings', label: 'Settings', icon: 'Settings'      },
  ],

  theme: {
    defaultDark: false,
  },
}

export default config

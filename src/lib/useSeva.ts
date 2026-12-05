import { useState } from 'react'
import { uid, useStore, type SevaMsg, type State } from '../store'
import { askSeva } from './seva'

/** Conversation id of a message; older messages without one are grouped by day. */
export const chatOf = (m: SevaMsg) => m.chat ?? 'day-' + (m.at ?? '').slice(0, 10)

/** Conversations, newest first, with the time of their last message. */
export function chatList(msgs: SevaMsg[]): { id: string; last: string }[] {
  const last = new Map<string, string>()
  msgs.forEach(m => last.set(chatOf(m), m.at ?? ''))
  return [...last].map(([id, at]) => ({ id, last: at })).reverse()
}

/** The id of the open conversation: the chosen one, or the latest if none was chosen. */
export function openChatId(s: State): string {
  if (s.sevaChatId) return s.sevaChatId
  const list = chatList(s.sevaChat)
  return list[0]?.id ?? ''
}

/** Messages and a send() for the open conversation, shared by the Seva page and the Seva bubble. */
export function useSeva(page: string) {
  const { state, update } = useStore()
  const [busy, setBusy] = useState(false)
  const [partial, setPartial] = useState('')
  const chatId = openChatId(state)
  const messages = chatId ? state.sevaChat.filter(m => chatOf(m) === chatId) : []

  const send = async (text: string) => {
    if (!text.trim() || busy) return
    const id = chatId || uid()
    const mine: SevaMsg = { from: 'me', text, at: new Date().toISOString(), chat: id }
    const history = [...messages, mine]
    update(s => ({ ...s, sevaChatId: id, sevaChat: [...s.sevaChat, mine] }))
    setBusy(true)
    const reply = await askSeva(history, page, state, setPartial)
    update(s => ({ ...s, sevaChat: [...s.sevaChat, { from: 'seva', text: reply, at: new Date().toISOString(), chat: id }] }))
    setBusy(false); setPartial('')
  }
  const newChat = () => update(s => ({ ...s, sevaChatId: 'new-' + uid() }))
  const openChat = (id: string) => update(s => ({ ...s, sevaChatId: id }))
  return { messages, chatId, send, busy, partial, newChat, openChat }
}

"use client"

/**
 * One WebSocket per browser tab to the SafetyAI service. It brings the status (pushed when it
 * changes) and the frames of the cameras currently on screen. Reconnects by itself.
 */
import { useEffect, useState } from "react"

const SOCKET = "ws://localhost:5000/ws"
const API = "http://localhost:5000/api"
const STALE_AFTER = 12000 // ms without any message (the service sends one at least every 5 s)

type FrameListener = (jpeg: Blob) => void
type Live<S> = { status: S | null; online: boolean | null }

const feeds = new Set<{ id: string; fps: number; onFrame: FrameListener }>()
const watchers = new Set<() => void>()
let state: Live<unknown> = { status: null, online: null }
let ws: WebSocket | null = null
let retryIn = 1000
let lastMessage = 0
let users = 0
let reconnect: ReturnType<typeof setTimeout> | undefined
let closeLater: ReturnType<typeof setTimeout> | undefined
let watchQueued = false

function publish(next: Partial<Live<unknown>>) {
  state = { ...state, ...next }
  watchers.forEach((w) => w())
}

/** Tell the service which cameras are on screen, once per batch of changes. Nothing while the tab is hidden. */
function sendWatch() {
  if (watchQueued) return
  watchQueued = true
  queueMicrotask(() => {
    watchQueued = false
    if (ws?.readyState !== WebSocket.OPEN) return
    const cameras: Record<string, number> = {}
    if (document.visibilityState === "visible") feeds.forEach(({ id, fps }) => { cameras[id] = Math.max(cameras[id] ?? 0, fps) })
    ws.send(JSON.stringify({ type: "watch", cameras }))
  })
}

function connect() {
  clearTimeout(reconnect)
  const socket = new WebSocket(SOCKET)
  ws = socket
  socket.binaryType = "arraybuffer"
  socket.onopen = () => { retryIn = 1000; lastMessage = Date.now(); sendWatch() }
  socket.onmessage = ({ data }) => {
    lastMessage = Date.now()
    if (typeof data === "string") {
      const message = JSON.parse(data)
      if (message.type === "status") {
        const { type: _, ...status } = message
        publish({ status, online: true })
      }
      return
    }
    // One byte with the length of the camera id, the id, then the JPEG.
    const bytes = new Uint8Array(data as ArrayBuffer)
    const id = new TextDecoder().decode(bytes.subarray(1, 1 + bytes[0]))
    const jpeg = new Blob([bytes.subarray(1 + bytes[0])], { type: "image/jpeg" })
    feeds.forEach((f) => { if (f.id === id) f.onFrame(jpeg) })
  }
  socket.onclose = () => {
    if (ws !== socket) return
    ws = null
    publish({ online: false })
    if (users > 0) {
      reconnect = setTimeout(connect, retryIn)
      retryIn = Math.min(retryIn * 2, 5000)
    }
  }
}

if (typeof window !== "undefined") {
  document.addEventListener("visibilitychange", sendWatch)
  // A frozen service may never close the connection, so give up on one that has gone quiet.
  setInterval(() => {
    if (ws?.readyState === WebSocket.OPEN && Date.now() - lastMessage > STALE_AFTER) {
      const stale = ws
      ws = null
      stale.close()
      publish({ online: false })
      reconnect = setTimeout(connect, 1000)
    }
  }, 2000)
}

/** The live status, and whether the service is reachable (null while the first connection is tried). */
export function useLive<S>(): Live<S> {
  const [live, setLive] = useState(state as Live<S>)
  useEffect(() => {
    const update = () => setLive(state as Live<S>)
    watchers.add(update)
    users += 1
    clearTimeout(closeLater)
    if (!ws) connect()
    update()
    return () => {
      watchers.delete(update)
      users -= 1
      // Wait a moment, so moving between pages does not drop and reopen the connection.
      closeLater = setTimeout(() => {
        if (users === 0) { clearTimeout(reconnect); ws?.close(); ws = null }
      }, 1000)
    }
  }, [])
  return live
}

/** Fetch the status straight away, e.g. after adding a location, instead of waiting for the next push. */
export async function refreshStatus() {
  const res = await fetch(`${API}/status`, { cache: "no-store" })
  if (res.ok) publish({ status: await res.json() })
}

/** Receive the frames of one camera at up to `fps` a second. Returns a function that stops them. */
export function watchCamera(id: string, fps: number, onFrame: FrameListener) {
  const feed = { id, fps, onFrame }
  feeds.add(feed)
  sendWatch()
  return () => { feeds.delete(feed); sendWatch() }
}

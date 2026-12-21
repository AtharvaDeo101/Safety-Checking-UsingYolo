"use client"

import { Suspense, useEffect, useState, type FormEvent, type ReactNode } from "react"
import { GeistSans } from "geist/font/sans"
import { Bell, ChevronRight, Folder, FolderOpen, LayoutGrid, Plus, Shield, Trash2, VideoOff } from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { focus } from "@/lib/styles"

const API = "http://localhost:5000/api"

type Camera = {
  id: string
  name: string
  status: "connecting" | "live" | "offline"
  address: string | null
  people: number
  without_gear: number
  missing: string[]
}
type Location = { id: string; name: string; cameras: Camera[] }
type Alert = { id: string; camera_id: string; missing: string[]; time: number }
type Status = { detector_ok: boolean; locations: Location[]; alerts: Alert[] }

// ── Shared bits ────────────────────────────────────────────────────
const button = `inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold transition-colors disabled:opacity-50 ${focus}`
const primary = `${button} bg-white text-neutral-950 hover:bg-neutral-200`
const quiet = `${button} border border-neutral-700 hover:border-neutral-500 hover:bg-neutral-900`
const input = `w-full rounded-md border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm placeholder:text-neutral-500 focus-visible:border-white focus-visible:outline-none`

/** One colour per situation, the same ones the landing page explains. */
function describe(camera: Camera, detectorOk: boolean) {
  if (camera.status === "offline") return { tone: "border-neutral-600 bg-neutral-700 text-white", title: "Camera offline", text: "Reconnecting every few seconds" }
  if (camera.status === "connecting") return { tone: "border-neutral-600 bg-neutral-700 text-white", title: "Connecting", text: camera.address ?? "" }
  if (!detectorOk) return { tone: "border-[#F9A800] bg-[#F9A800] text-black", title: "Detector offline", text: "Nobody is being checked" }
  if (camera.missing.length) {
    const who = camera.people ? `${camera.without_gear} of ${camera.people} ${camera.people === 1 ? "person" : "people"}` : "Check the picture"
    return { tone: "border-[#C8102E] bg-[#C8102E] text-white", title: `${camera.missing.join(", ")} missing`, text: who }
  }
  if (camera.people) return { tone: "border-[#1B7A48] bg-[#1B7A48] text-white", title: "No missing gear", text: `${camera.people} ${camera.people === 1 ? "person" : "people"} in view` }
  return { tone: "border-[#005387] bg-[#005387] text-white", title: "Monitoring", text: "No one in view" }
}

async function send(path: string, method: "POST" | "DELETE", body?: object) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "The SafetyAI service did not accept that.")
  return res.status === 204 ? null : res.json()
}

/** Asks for a fresh picture as soon as the last one has loaded, so a slow camera never queues up requests. */
function Feed({ camera, every }: { camera: Camera; every: number }) {
  const [n, setN] = useState(0)
  const [ok, setOk] = useState(false)
  const live = camera.status === "live"
  useEffect(() => setOk(false), [camera.id])
  if (!live) {
    return (
      <div className="flex h-full items-center justify-center text-neutral-500">
        <VideoOff className="h-10 w-10" aria-hidden="true" />
      </div>
    )
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`${API}/cameras/${camera.id}/snapshot?n=${n}`}
      alt={`Live picture from ${camera.name}`}
      className={`h-full w-full object-contain ${ok ? "" : "invisible"}`}
      onLoad={() => { setOk(true); setTimeout(() => setN((x) => x + 1), every) }}
      onError={() => { setOk(false); setTimeout(() => setN((x) => x + 1), 1000) }}
    />
  )
}

function StatusBar({ camera, detectorOk, large }: { camera: Camera; detectorOk: boolean; large?: boolean }) {
  const s = describe(camera, detectorOk)
  return (
    <div className={`flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-3 py-2 ${s.tone} ${large ? "px-5 py-4" : ""}`}>
      <p className={`font-bold ${large ? "text-2xl" : "text-base"}`}>{s.title}</p>
      <p className={large ? "text-base" : "text-sm"}>{s.text}</p>
    </div>
  )
}

function Tile({ camera, detectorOk, place }: { camera: Camera; detectorOk: boolean; place?: string }) {
  return (
    <Link
      href={`?camera=${camera.id}`}
      className={`group block overflow-hidden rounded-md border-2 bg-black ${describe(camera, detectorOk).tone.split(" ")[0]} ${focus}`}
    >
      <div className="relative aspect-video">
        <Feed camera={camera} every={400} />
        <p className="absolute left-2 top-2 rounded bg-black/70 px-2 py-1 text-sm font-semibold text-white group-hover:underline">
          {camera.name}
          {place && <span className="font-normal text-neutral-300"> in {place}</span>}
        </p>
      </div>
      <StatusBar camera={camera} detectorOk={detectorOk} />
    </Link>
  )
}

function Crumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1 text-sm text-neutral-400">
      {items.map(({ label, href }, i) => (
        <span key={label + i} className="flex items-center gap-1">
          {i > 0 && <ChevronRight className="h-4 w-4" aria-hidden="true" />}
          {href ? <Link href={href} className={`hover:text-white hover:underline ${focus}`}>{label}</Link> : <span className="text-white">{label}</span>}
        </span>
      ))}
    </nav>
  )
}

function InlineForm({ label, fields, submit, onSubmit, onCancel }: {
  label: string
  fields: { name: string; label: string; placeholder: string; hint?: string }[]
  submit: string
  onSubmit: (values: Record<string, string>) => Promise<void>
  onCancel?: () => void
}) {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  async function handle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    setBusy(true)
    setError(null)
    try {
      await onSubmit(Object.fromEntries(new FormData(form)) as Record<string, string>)
      form.reset()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={handle} aria-label={label} className="space-y-3 rounded-md border border-neutral-700 bg-neutral-900/60 p-4">
      {fields.map((f, i) => (
        <div key={f.name} className="space-y-1">
          <label htmlFor={`${label}-${f.name}`} className="text-sm font-semibold">{f.label}</label>
          <input id={`${label}-${f.name}`} name={f.name} placeholder={f.placeholder} required autoFocus={i === 0} autoComplete="off" className={input} />
          {f.hint && <p className="text-xs leading-relaxed text-neutral-400">{f.hint}</p>}
        </div>
      ))}
      {error && <p role="alert" className="rounded border border-[#C8102E] bg-[#C8102E]/20 px-3 py-2 text-sm">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className={primary}>{busy ? "Saving..." : submit}</button>
        {onCancel && <button type="button" onClick={onCancel} className={quiet}>Cancel</button>}
      </div>
    </form>
  )
}

const cameraFields = [
  { name: "name", label: "Camera name", placeholder: "Turnstile" },
  {
    name: "url",
    label: "RTSP link",
    placeholder: "rtsp://user:password@192.168.1.20:554/stream1",
    hint: "Find the stream path in your camera or recorder manual. Test it in VLC under Media, Open Network Stream first. The login is stored on this computer only and never shown on screen.",
  },
]

// ── Page ───────────────────────────────────────────────────────────
function ControlRoom() {
  const params = useSearchParams()
  const router = useRouter()
  const [status, setStatus] = useState<Status | null>(null)
  const [online, setOnline] = useState<boolean | null>(null)
  const [adding, setAdding] = useState<"location" | "camera" | null>(null)
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    let stop = false
    async function poll() {
      try {
        const res = await fetch(`${API}/status`, { cache: "no-store" })
        if (!res.ok) throw new Error()
        const data = (await res.json()) as Status
        if (!stop) { setStatus(data); setOnline(true) }
      } catch {
        if (!stop) setOnline(false)
      }
      if (!stop) setTimeout(poll, 1000)
    }
    poll()
    const clock = setInterval(() => setNow(new Date()), 1000)
    return () => { stop = true; clearInterval(clock) }
  }, [])

  // Without the service nothing is known, so never show its last counts as if they were current.
  const locations = (status?.locations ?? []).map((l) =>
    online ? l : { ...l, cameras: l.cameras.map((c) => ({ ...c, status: "connecting" as const, people: 0, without_gear: 0, missing: [] })) })
  const detectorOk = online === true && (status?.detector_ok ?? false)
  const cameras = locations.flatMap((l) => l.cameras.map((c) => ({ camera: c, location: l })))
  const locationId = params.get("location")
  const cameraId = params.get("camera")
  const location = locations.find((l) => l.id === locationId)
  const selected = cameras.find((c) => c.camera.id === cameraId)
  const openLocation = location ?? selected?.location

  const alerting = (list: Camera[]) => list.filter((c) => c.status === "live" && c.missing.length).length
  const offline = cameras.filter((c) => c.camera.status !== "live").length

  useEffect(() => setAdding(null), [locationId, cameraId])

  async function refresh() {
    const res = await fetch(`${API}/status`, { cache: "no-store" })
    if (res.ok) setStatus(await res.json())
  }

  async function deleteLocation(l: Location) {
    const extra = l.cameras.length ? ` and its ${l.cameras.length} camera${l.cameras.length === 1 ? "" : "s"}` : ""
    if (!window.confirm(`Delete ${l.name}${extra}?${extra ? " You will need the RTSP links to add them again." : ""}`)) return
    await send(`/locations/${l.id}`, "DELETE").catch((e) => window.alert(e.message))
    router.push("/dashboard")
    refresh()
  }

  async function deleteCamera(c: Camera, l: Location) {
    if (!window.confirm(`Delete ${c.name}? You will need its RTSP link to add it again.`)) return
    await send(`/cameras/${c.id}`, "DELETE").catch((e) => window.alert(e.message))
    router.push(`?location=${l.id}`)
    refresh()
  }

  // ── Main area: locations, one location, all cameras, or one camera ──
  let main: ReactNode
  if (online === null) {
    main = <p className="text-neutral-400">Connecting to the SafetyAI service...</p>
  } else if (!status) {
    main = <p className="text-neutral-400">Your locations and cameras will appear here once the SafetyAI service is running.</p>
  } else if (selected) {
    const { camera, location: l } = selected
    const recent = (status?.alerts ?? []).filter((a) => a.camera_id === camera.id)
    main = (
      <>
        <Crumbs items={[{ label: "Locations", href: "/dashboard" }, { label: l.name, href: `?location=${l.id}` }, { label: camera.name }]} />
        <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_18rem]">
          <div className={`overflow-hidden rounded-md border-2 bg-black ${describe(camera, detectorOk).tone.split(" ")[0]}`}>
            <div className="aspect-video max-h-[70vh] w-full">
              <Feed camera={camera} every={80} />
            </div>
            <StatusBar camera={camera} detectorOk={detectorOk} large />
          </div>
          <aside className="space-y-6">
            <dl className="grid grid-cols-2 gap-4 2xl:grid-cols-1">
              {[
                ["People in view", camera.people],
                ["Without safety gear", camera.without_gear],
                ["Camera address", camera.address ?? "Unknown"],
              ].map(([label, value]) => (
                <div key={label} className="flex flex-col-reverse">
                  <dt className="text-sm text-neutral-400">{label}</dt>
                  <dd className="text-2xl font-bold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
            <section>
              <h2 className="mb-2 font-bold">Alerts from this camera</h2>
              {recent.length ? <AlertList alerts={recent} cameras={cameras} /> : <p className="text-sm text-neutral-400">None since the service started.</p>}
            </section>
            <button type="button" onClick={() => deleteCamera(camera, l)} className={quiet}>
              <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete camera
            </button>
          </aside>
        </div>
      </>
    )
  } else if (locationId === "all") {
    main = (
      <>
        <Crumbs items={[{ label: "Locations", href: "/dashboard" }, { label: "All cameras" }]} />
        {cameras.length ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-4">
            {cameras.map(({ camera, location: l }) => <Tile key={camera.id} camera={camera} detectorOk={detectorOk} place={l.name} />)}
          </div>
        ) : (
          <p className="text-neutral-400">No cameras yet. Open a location and add one.</p>
        )}
      </>
    )
  } else if (location) {
    main = (
      <>
        <Crumbs items={[{ label: "Locations", href: "/dashboard" }, { label: location.name }]} />
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold tracking-tight">{location.name}</h1>
          <div className="flex gap-2">
            <button type="button" onClick={() => setAdding("camera")} className={primary}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Add camera
            </button>
            <button type="button" onClick={() => deleteLocation(location)} className={quiet}>
              <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete location
            </button>
          </div>
        </div>
        {(adding === "camera" || !location.cameras.length) && (
          <div className="mb-6 max-w-xl">
            {!location.cameras.length && <p className="mb-3 text-neutral-300">No cameras here yet. Add the first CCTV camera for {location.name}.</p>}
            <InlineForm
              label="Add camera"
              fields={cameraFields}
              submit="Add camera"
              onCancel={location.cameras.length ? () => setAdding(null) : undefined}
              onSubmit={async (v) => { await send(`/locations/${location.id}/cameras`, "POST", v); setAdding(null); await refresh() }}
            />
          </div>
        )}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-4">
          {location.cameras.map((c) => <Tile key={c.id} camera={c} detectorOk={detectorOk} />)}
        </div>
      </>
    )
  } else {
    main = (
      <>
        <Crumbs items={[{ label: "Locations" }]} />
        <h1 className="mb-5 text-3xl font-bold tracking-tight">Locations</h1>
        {!locations.length && (
          <p className="mb-5 max-w-[60ch] text-neutral-300">
            Start by adding a location, such as a site entrance or a workshop. Then open it and add the CCTV cameras that cover it.
          </p>
        )}
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-4">
          {locations.map((l) => {
            const bad = alerting(l.cameras)
            const down = l.cameras.filter((c) => c.status !== "live").length
            return (
              <li key={l.id}>
                <Link href={`?location=${l.id}`} className={`flex h-full flex-col gap-3 rounded-md border-2 p-4 transition-colors hover:bg-neutral-900 ${bad ? "border-[#C8102E]" : "border-neutral-800"} ${focus}`}>
                  <Folder className={`h-10 w-10 ${bad ? "text-[#FF4D5E]" : "text-[#F9A800]"}`} aria-hidden="true" />
                  <span className="text-lg font-bold">{l.name}</span>
                  <span className="text-sm text-neutral-400">{l.cameras.length} camera{l.cameras.length === 1 ? "" : "s"}</span>
                  <span className={`text-sm font-semibold ${bad ? "text-[#FF4D5E]" : down ? "text-neutral-300" : "text-[#4CC38A]"}`}>
                    {bad ? `${bad} camera${bad === 1 ? "" : "s"} showing missing gear` : !l.cameras.length ? "No cameras yet" : down ? `${down} not live` : "All clear"}
                  </span>
                </Link>
              </li>
            )
          })}
          <li>
            {adding === "location" || params.get("add") === "location" ? (
              <InlineForm
                label="Add location"
                fields={[{ name: "name", label: "Location name", placeholder: "North gate" }]}
                submit="Add location"
                onCancel={() => { setAdding(null); router.push("/dashboard") }}
                onSubmit={async (v) => { const { id } = await send("/locations", "POST", v); router.push(`?location=${id}`); await refresh() }}
              />
            ) : (
              <button type="button" onClick={() => setAdding("location")} className={`flex h-full min-h-40 w-full flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed border-neutral-700 text-neutral-300 hover:border-neutral-500 hover:text-white ${focus}`}>
                <Plus className="h-8 w-8" aria-hidden="true" />
                Add location
              </button>
            )}
          </li>
        </ul>
      </>
    )
  }

  return (
    <div className={`${GeistSans.className} flex min-h-screen flex-col bg-neutral-950 text-neutral-100`}>
      <div className="hazard-stripe h-1.5" aria-hidden="true" />

      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-neutral-800 px-5 py-3">
        <Link href="/dashboard" className={`flex items-center gap-2 text-lg font-bold ${focus}`}>
          <Shield className="h-6 w-6" aria-hidden="true" />
          SafetyAI control room
        </Link>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
          {status && <span>{cameras.length} camera{cameras.length === 1 ? "" : "s"}</span>}
          {offline > 0 && <span className="text-neutral-300">{offline} not live</span>}
          {alerting(cameras.map((c) => c.camera)) > 0 && (
            <span className="font-semibold text-[#FF4D5E]">{alerting(cameras.map((c) => c.camera))} showing missing gear</span>
          )}
          <time className="tabular-nums text-neutral-300" suppressHydrationWarning>{now?.toLocaleTimeString()}</time>
          <Link href="/" className={`text-neutral-300 hover:text-white hover:underline ${focus}`}>Home</Link>
        </div>
      </header>

      {online === false && (
        <div role="alert" className="bg-[#F9A800] px-5 py-3 text-black">
          <p className="font-bold">Cannot reach the SafetyAI service</p>
          <p className="text-sm">
            Nothing is being monitored. Start it from the project folder with{" "}
            <code className="rounded bg-black/10 px-1">.\.venv\Scripts\python.exe backend\app.py</code>
          </p>
        </div>
      )}
      {online && !status?.detector_ok && cameras.length > 0 && (
        <div role="alert" className="bg-[#F9A800] px-5 py-3 font-bold text-black">Detector offline. Cameras are connected but nobody is being checked.</div>
      )}

      <div className="grid flex-1 lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)_17rem]">
        {/* ── Location tree ── */}
        <nav aria-label="Locations" className="border-b border-neutral-800 p-3 lg:border-b-0 lg:border-r">
          <Link href="?location=all" className={`mb-2 flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-neutral-900 ${locationId === "all" ? "bg-neutral-800 font-semibold" : ""} ${focus}`}>
            <LayoutGrid className="h-4 w-4" aria-hidden="true" /> All cameras
          </Link>
          <p className="mb-1 px-2 text-xs font-semibold text-neutral-400">Locations</p>
          <ul className="space-y-0.5">
            {locations.map((l) => {
              const open = openLocation?.id === l.id
              const bad = alerting(l.cameras)
              const Icon = open ? FolderOpen : Folder
              return (
                <li key={l.id}>
                  <Link
                    href={`?location=${l.id}`}
                    aria-current={location?.id === l.id ? "page" : undefined}
                    className={`flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-neutral-900 ${location?.id === l.id ? "bg-neutral-800 font-semibold" : ""} ${focus}`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${bad ? "text-[#FF4D5E]" : "text-[#F9A800]"}`} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{l.name}</span>
                    {bad > 0 ? (
                      <span className="rounded bg-[#C8102E] px-1.5 text-xs font-bold text-white" title="Cameras showing missing gear">{bad}</span>
                    ) : (
                      <span className="text-xs text-neutral-500">{l.cameras.length}</span>
                    )}
                  </Link>
                  {open && l.cameras.length > 0 && (
                    <ul className="ml-5 border-l border-neutral-800 pl-2">
                      {l.cameras.map((c) => {
                        const tone = c.status !== "live" ? "bg-neutral-500" : c.missing.length ? "bg-[#FF4D5E]" : "bg-[#4CC38A]"
                        return (
                          <li key={c.id}>
                            <Link
                              href={`?camera=${c.id}`}
                              aria-current={selected?.camera.id === c.id ? "page" : undefined}
                              className={`flex items-center gap-2 rounded px-2 py-1 text-sm text-neutral-300 hover:bg-neutral-900 hover:text-white ${selected?.camera.id === c.id ? "bg-neutral-800 text-white" : ""} ${focus}`}
                            >
                              <span className={`h-2 w-2 shrink-0 rounded-full ${tone}`} aria-hidden="true" />
                              <span className="truncate">{c.name}</span>
                            </Link>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
          <Link href="?add=location" className={`mt-3 flex items-center gap-2 rounded px-2 py-1.5 text-sm text-neutral-300 hover:bg-neutral-900 hover:text-white ${focus}`}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Add location
          </Link>
        </nav>

        <main className="min-w-0 p-5">{main}</main>

        {/* ── Alert log ── */}
        <aside aria-label="Alerts" className="border-t border-neutral-800 p-4 xl:border-l xl:border-t-0">
          <h2 className="mb-3 flex items-center gap-2 font-bold">
            <Bell className="h-4 w-4" aria-hidden="true" /> Alerts
          </h2>
          {status?.alerts.length ? (
            <AlertList alerts={status.alerts} cameras={cameras} />
          ) : (
            <p className="text-sm leading-relaxed text-neutral-400">
              No alerts yet. When any camera keeps seeing missing gear for a moment, it is listed here.
            </p>
          )}
        </aside>
      </div>
    </div>
  )
}

function AlertList({ alerts, cameras }: { alerts: Alert[]; cameras: { camera: Camera; location: Location }[] }) {
  return (
    <ol className="space-y-2">
      {alerts.map((a) => {
        const found = cameras.find((c) => c.camera.id === a.camera_id)
        const body = (
          <>
            <span className="flex justify-between gap-2 text-xs text-neutral-400">
              <time className="tabular-nums">{new Date(a.time * 1000).toLocaleTimeString()}</time>
              {found && <span className="truncate">{found.location.name}</span>}
            </span>
            <span className="block font-semibold">{found?.camera.name ?? "Deleted camera"}</span>
            <span className="block text-[#FF8A95]">{a.missing.join(", ")} missing</span>
          </>
        )
        return (
          <li key={a.id}>
            {found ? (
              <Link href={`?camera=${a.camera_id}`} className={`block rounded border-l-4 border-[#C8102E] bg-neutral-900 px-3 py-2 text-sm hover:bg-neutral-800 ${focus}`}>{body}</Link>
            ) : (
              <div className="rounded border-l-4 border-neutral-600 bg-neutral-900 px-3 py-2 text-sm">{body}</div>
            )}
          </li>
        )
      })}
    </ol>
  )
}

export default function Dashboard() {
  return (
    <Suspense>
      <ControlRoom />
    </Suspense>
  )
}

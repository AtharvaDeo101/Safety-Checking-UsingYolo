"use client"

import { useState, useEffect, useCallback } from "react"
import { GeistSans } from "geist/font/sans"
import { Camera, Monitor, Shield, Smartphone, Video } from "lucide-react"
import Link from "next/link"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { focus, primaryButton, textLink } from "@/lib/styles"

const API_BASE_URL = "http://localhost:5000"

type CameraType = "webcam" | "phone" | "cctv"

interface DetectionStats {
  total_persons: number
  persons_without_safety_gear: number
  percentage_without_gear: number
}

export default function Dashboard() {
  const [isRunning, setIsRunning] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null)

  // ── Camera source state ──────────────────────────────────────────
  const [cameraType, setCameraType] = useState<CameraType>("webcam")
  const [phoneUrl, setPhoneUrl] = useState("http://192.168.1.x:8080/video")
  const [rtspUrl, setRtspUrl] = useState("rtsp://admin:password@192.168.1.x:554/stream1")
  const [sourceError, setSourceError] = useState<string | null>(null)

  const [stats, setStats] = useState<DetectionStats>({
    total_persons: 0,
    persons_without_safety_gear: 0,
    percentage_without_gear: 0,
  })

  // ── Health check on mount ────────────────────────────────────────
  useEffect(() => {
    const checkHealth = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/health`)
        if (res.ok) {
          const data = await res.json()
          setBackendOnline(true)
          setIsRunning(data.camera_active ?? false)
          // Sync source type shown in UI with actual backend state
          if (data.source) setCameraType(data.source as CameraType)
        } else {
          setBackendOnline(false)
        }
      } catch {
        setBackendOnline(false)
      }
    }
    checkHealth()
  }, [])

  // ── Stats polling ────────────────────────────────────────────────
  const fetchStats = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/get_stats`)
      if (!response.ok) throw new Error("Failed to fetch stats")
      const result = await response.json()
      setStats(result)
      setError(null)
    } catch (err) {
      console.error("Error fetching stats:", err)
    }
  }, [])

  useEffect(() => {
    let interval: NodeJS.Timeout
    if (isRunning) {
      fetchStats()
      interval = setInterval(fetchStats, 2000)
    }
    return () => { if (interval) clearInterval(interval) }
  }, [isRunning, fetchStats])

  // ── Set source on backend ────────────────────────────────────────
  const setSource = async (): Promise<boolean> => {
    setSourceError(null)
    try {
      const body: Record<string, string> = { type: cameraType }
      if (cameraType === "phone") {
        if (!phoneUrl.trim()) { setSourceError("Phone camera URL is required."); return false }
        body.phone_url = phoneUrl.trim()
      }
      if (cameraType === "cctv") {
        if (!rtspUrl.trim()) { setSourceError("RTSP URL is required."); return false }
        body.rtsp_url = rtspUrl.trim()
      }

      const res = await fetch(`${API_BASE_URL}/set_source`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) {
        setSourceError(data?.detail || data?.status || "Failed to set source.")
        return false
      }
      return true
    } catch {
      setSourceError("Could not reach backend to set source.")
      return false
    }
  }

  // ── Start camera ─────────────────────────────────────────────────
  const startCamera = async () => {
    setIsLoading(true)
    setError(null)

    // Step 1: push source config to backend first
    const sourceOk = await setSource()
    if (!sourceOk) { setIsLoading(false); return }

    // Step 2: start camera
    try {
      const response = await fetch(`${API_BASE_URL}/start_camera`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result?.detail || result?.status || "Failed to start camera")

      const successStatuses = ["Camera started", "Camera already running"]
      if (successStatuses.includes(result.status)) {
        setIsRunning(true)
      } else {
        throw new Error(result.status || "Unexpected response from server")
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to start camera"
      setError(
        message.includes("fetch")
          ? "Cannot reach backend. Make sure Flask is running on port 5000."
          : message
      )
    } finally {
      setIsLoading(false)
    }
  }

  // ── Stop camera ──────────────────────────────────────────────────
  const stopCamera = async () => {
    setIsLoading(true)
    setError(null)
    try {
      const response = await fetch(`${API_BASE_URL}/stop_camera`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result?.status || "Failed to stop camera")

      const successStatuses = ["Camera stopped", "Camera not running"]
      if (successStatuses.includes(result.status)) {
        setIsRunning(false)
        setStats({ total_persons: 0, persons_without_safety_gear: 0, percentage_without_gear: 0 })
      } else {
        throw new Error(result.status || "Unexpected response from server")
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to stop camera"
      setError(message)
    } finally {
      setIsLoading(false)
    }
  }

  // ── Source option config ─────────────────────────────────────────
  const sourceOptions = [
    { type: "webcam", label: "Webcam",       icon: Monitor,    desc: "Built-in or USB camera" },
    { type: "phone",  label: "Phone Camera", icon: Smartphone, desc: "IP Webcam app, same Wi-Fi" },
    { type: "cctv",   label: "CCTV / NVR",   icon: Video,      desc: "RTSP stream URL" },
  ] as const
  const sourceLabel = sourceOptions.find((s) => s.type === cameraType)?.label

  // ── Alert bar: one state at a time, in safety-sign colours ───────
  const people = stats.total_persons
  const missing = stats.persons_without_safety_gear
  const peopleText = `${people} ${people === 1 ? "person" : "people"}`
  const alert =
    backendOnline === false
      ? { border: "border-[#F9A800]", bar: "bg-[#F9A800] text-black", title: "Detector offline", text: "Start the backend, then refresh this page" }
      : !isRunning
        ? { border: "border-neutral-800", bar: "bg-neutral-800 text-white", title: "Camera off", text: "Choose a camera to start monitoring" }
        : missing > 0
          ? { border: "border-[#C8102E]", bar: "bg-[#C8102E] text-white", title: "Safety gear missing", text: `${missing} of ${peopleText} ${missing === 1 ? "needs" : "need"} attention` }
          : people > 0
            ? { border: "border-[#1B7A48]", bar: "bg-[#1B7A48] text-white", title: "No missing gear found", text: `${peopleText} in view` }
            : { border: "border-[#005387]", bar: "bg-[#005387] text-white", title: "Monitoring", text: "No one in view" }

  const hint = "text-sm leading-relaxed text-neutral-600 dark:text-neutral-400"

  return (
    <div className={`${GeistSans.className} min-h-screen bg-white text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50`}>
      <div className="hazard-stripe h-4" aria-hidden="true" />

      <header className="container mx-auto flex items-center justify-between px-5 py-5">
        <Link href="/" className={`flex items-center gap-2 text-xl font-bold ${focus}`}>
          <Shield className="h-7 w-7" />
          SafetyAI
        </Link>
        <Link href="/" className={`font-medium ${textLink}`}>Back to Home</Link>
      </header>

      <main className="container mx-auto px-5">
        <section className="mb-8 mt-4 flex flex-col md:flex-row md:items-center md:justify-between">
          <h1 className="text-5xl font-bold leading-tight tracking-tighter md:pr-8 md:text-7xl">Live monitor.</h1>
          <p className="mt-3 max-w-sm text-lg">
            Detect safety equipment like hardhats, masks, and safety vests in real-time.
          </p>
        </section>

        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_21rem]">
          {/* ── Video feed and alert bar ── */}
          <section aria-label="Camera feed" className={`overflow-hidden rounded-lg border-4 ${alert.border}`}>
            <div className="flex aspect-[4/3] max-h-[65vh] w-full items-center justify-center bg-black">
              {isRunning ? (
                <img src={`${API_BASE_URL}/video_feed`} alt="Live camera feed with detections" className="h-full w-full object-contain" />
              ) : (
                <Camera className="h-16 w-16 text-white/50" aria-hidden="true" />
              )}
            </div>
            <div role="status" className={`flex flex-col gap-1 px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${alert.bar}`}>
              <p className="text-2xl font-bold tracking-tight md:text-3xl">{alert.title}</p>
              <p className="text-base md:text-lg">{alert.text}</p>
            </div>
          </section>

          {/* ── Camera controls ── */}
          <section>
            <fieldset disabled={isRunning || isLoading}>
              <legend className="mb-4 text-3xl leading-snug">Camera source</legend>
              <div className="flex flex-col gap-3">
                {sourceOptions.map(({ type, label, icon: Icon, desc }) => (
                  <label
                    key={type}
                    className={`flex items-center gap-4 rounded-lg border-2 p-3 transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 ${
                      cameraType === type
                        ? "border-[#005387] bg-[#005387] text-white"
                        : "border-neutral-200 hover:border-neutral-400 dark:border-neutral-800 dark:hover:border-neutral-600"
                    } ${isRunning ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
                  >
                    <input
                      type="radio"
                      name="camera-source"
                      className="sr-only"
                      checked={cameraType === type}
                      onChange={() => { setCameraType(type); setSourceError(null); setError(null) }}
                    />
                    <Icon className="h-6 w-6 shrink-0" aria-hidden="true" />
                    <span>
                      <span className="block font-bold">{label}</span>
                      <span className="block text-sm">{desc}</span>
                    </span>
                  </label>
                ))}
              </div>

              {cameraType === "phone" && (
                <div className="mt-5 space-y-2">
                  <Label htmlFor="phone-url">IP Webcam URL</Label>
                  <Input id="phone-url" value={phoneUrl} onChange={(e) => setPhoneUrl(e.target.value)} placeholder="http://192.168.1.x:8080/video" />
                  <p className={hint}>
                    Install <strong>IP Webcam</strong> (Android) or <strong>IP Camera Lite</strong> (iOS), start the server
                    and enter the URL it shows. Your phone and PC must be on the same Wi-Fi.
                  </p>
                </div>
              )}

              {cameraType === "cctv" && (
                <div className="mt-5 space-y-2">
                  <Label htmlFor="rtsp-url">RTSP Stream URL</Label>
                  <Input id="rtsp-url" value={rtspUrl} onChange={(e) => setRtspUrl(e.target.value)} placeholder="rtsp://admin:password@192.168.1.x:554/stream1" />
                  <p className={hint}>
                    Check your camera&apos;s manual for the stream path. Test it first in VLC under Media, Open Network Stream.
                  </p>
                </div>
              )}
            </fieldset>

            <button
              type="button"
              onClick={isRunning ? stopCamera : startCamera}
              disabled={isLoading || backendOnline === false}
              className={`mt-5 w-full disabled:pointer-events-none disabled:opacity-50 ${primaryButton}`}
            >
              {isLoading ? "Processing..." : isRunning ? "Stop Camera" : `Start ${sourceLabel}`}
            </button>
            {isRunning && <p className={`mt-3 ${hint}`}>Stop the camera to change source.</p>}

            {(error || sourceError) && (
              <p role="alert" className="mt-5 rounded-lg border-2 border-[#C8102E] p-4 font-medium">{sourceError || error}</p>
            )}
            {backendOnline === false && (
              <p className={`mt-5 ${hint}`}>
                To start the backend, run this in the project folder:
                <code className="mt-2 block break-all rounded bg-neutral-100 p-3 text-neutral-950 dark:bg-neutral-900 dark:text-neutral-50">
                  .\.venv\Scripts\python.exe backend\app.py
                </code>
              </p>
            )}
          </section>
        </div>
      </main>

      {/* ── Stats ── */}
      <section className="mt-16 border-y border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900">
        <dl className="container mx-auto grid grid-cols-1 gap-x-6 gap-y-10 px-5 py-14 sm:grid-cols-3">
          {[
            ["Total Persons", people],
            ["Without Safety Gear", missing],
            ["Non-Compliance Rate", `${stats.percentage_without_gear.toFixed(1)}%`],
          ].map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-lg text-neutral-600 dark:text-neutral-300">{label}</dt>
              <dd className="text-5xl font-bold tabular-nums tracking-tighter lg:text-6xl">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ── Legend ── */}
      <section className="container mx-auto px-5 py-14">
        <h2 className="mb-6 text-3xl font-bold tracking-tighter lg:text-4xl">Detection Legend</h2>
        <ul className="flex flex-col gap-4 text-lg md:flex-row md:gap-12">
          <li className="flex items-center gap-3">
            <span className="h-7 w-7 shrink-0 border-4 border-[#00FF00]" aria-hidden="true" />
            Green box: person or safety equipment found
          </li>
          <li className="flex items-center gap-3">
            <span className="h-7 w-7 shrink-0 border-4 border-[#FF0000]" aria-hidden="true" />
            Red box: safety equipment missing
          </li>
        </ul>
      </section>
    </div>
  )
}

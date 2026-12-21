import type { ReactNode } from "react"
import { GeistSans } from "geist/font/sans"
import { AlertTriangle, ClipboardCheck, Folder, LayoutGrid, Plus, Shield, Video } from "lucide-react"
import Link from "next/link"
import { SiteCamera } from "@/components/site-camera"
import { focus, primaryButton, textLink } from "@/lib/styles"

/** Blue circle = "you must wear this", as on real site signage. */
function MandatorySign({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <svg viewBox="0 0 120 120" className="w-16 sm:w-24 lg:w-28" aria-hidden="true">
        <circle cx="60" cy="60" r="58" fill="#fff" />
        <circle cx="60" cy="60" r="53" fill="#005387" />
        <g fill="#fff">{children}</g>
      </svg>
      <span className="text-sm font-bold text-white sm:text-base">{label}</span>
    </div>
  )
}

function Feature({ title, cover, coverClass, className, children }: { title: string; cover: ReactNode; coverClass: string; className?: string; children: ReactNode }) {
  return (
    <article className={className}>
      <div className={`mb-5 flex items-center justify-center rounded-lg ${coverClass}`}>{cover}</div>
      <h3 className="mb-2 text-2xl leading-snug">{title}</h3>
      <p className="max-w-[65ch] text-base leading-relaxed">{children}</p>
    </article>
  )
}

// Same colours and wording as the bar under each camera in the control room.
const alerts = [
  { bar: "bg-[#C8102E] text-white", title: "Safety gear missing", text: "Someone in view has no hard hat, mask or vest. The bar shows how many people need attention, and red boxes on the video show what is missing." },
  { bar: "bg-[#1B7A48] text-white", title: "No missing gear found", text: "People are in view and nothing is flagged. Keep working, the check carries on in the background." },
  { bar: "bg-[#005387] text-white", title: "Monitoring", text: "The camera is running and no one is in view. The bar changes as soon as someone is detected." },
  { bar: "bg-[#F9A800] text-black", title: "Detector offline", text: "The detection service has stopped, so nobody is being checked. Restart it and monitoring can continue." },
  { bar: "bg-neutral-700 text-white", title: "Camera offline", text: "The camera stopped sending pictures. SafetyAI keeps trying to reconnect on its own, so it comes back as soon as the camera does." },
]

const cameras = [
  { icon: Folder, title: "Grouped by location", text: "Add a folder for each place you need to watch, such as a site entrance, a storage yard or a workshop. A folder turns red the moment any camera inside it sees missing gear." },
  { icon: LayoutGrid, title: "Many cameras at once", text: "Open a location to see all its cameras side by side, or show every camera on site in one wall. Click any picture to watch that camera full size." },
  { icon: Video, title: "Your existing CCTV", text: "Add any IP camera or recorder that provides an RTSP link, which most do. The cameras stay where they are and keep recording as usual." },
]

const questions = [
  ["What can it detect?", "Hard hats, masks and safety vests, and when any of them is missing. It also recognises people, safety cones, machinery and vehicles."],
  ["Does it save my video?", "No. Each picture is checked as it arrives and is not recorded. The alert list is kept only until the service restarts."],
  ["Where does the detection run?", "On your own computer. Camera footage is not sent to an outside service."],
  ["Do I need a powerful computer?", "A graphics card from NVIDIA makes detection faster. Without one it still runs on the processor, only slower."],
  ["Where should I put the camera?", "Somewhere that shows people from the head to the waist, close enough to make out a hard hat. Very distant, dark or crowded views make mistakes more likely."],
  ["Can I watch several cameras at once?", "Yes. Open a location to see all of its cameras together, or choose All cameras to see every camera on site in one view."],
  ["Which cameras work?", "Any IP CCTV camera or network video recorder (NVR) that provides an RTSP stream. You will find the link format in the camera or recorder manual."],
  ["What happens if a camera goes offline?", "Its picture turns grey with Camera offline, and SafetyAI keeps reconnecting by itself. Nothing is shown as safe while a camera is down."],
  ["Does it replace a safety officer?", "No. It can miss things or flag the wrong person, so use it to help the people responsible for safety, not instead of them."],
]

const stats = [
  ["3", "Types of safety gear checked"],
  ["10", "Detection categories"],
  ["30", "Frames per second in the full camera view"],
]

export default function LandingPage() {
  return (
    <div className={`${GeistSans.className} min-h-screen bg-white text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50`}>
      <div className="hazard-stripe h-4" aria-hidden="true" />

      <header className="container mx-auto max-w-6xl flex items-center justify-between px-5 py-5">
        <Link href="/" className={`flex items-center gap-2 text-xl font-bold ${focus}`}>
          <Shield className="h-7 w-7" />
          SafetyAI
        </Link>
        <nav className="flex items-center gap-6 font-medium">
          <a href="#features" className={`hidden md:inline ${textLink}`}>Features</a>
          <a href="#cameras" className={`hidden md:inline ${textLink}`}>Cameras</a>
          <a href="#questions" className={`hidden md:inline ${textLink}`}>Questions</a>
          <Link href="/dashboard" className={`font-bold ${textLink}`}>Control Room</Link>
        </nav>
      </header>

      <main>
        <div className="container mx-auto max-w-6xl px-5">
          <section className="mb-10 mt-8 flex flex-col md:mt-12 md:flex-row md:items-center md:justify-between">
            <h1 className="text-5xl font-bold leading-tight tracking-tighter md:pr-8 md:text-6xl">Safety alert.</h1>
            <p className="mt-3 max-w-sm text-base md:mt-5">
              AI-powered safety detection that watches your CCTV cameras and flags workers without the right gear. See who needs attention while they are still on site, not in a report afterwards.
            </p>
          </section>

          <section>
            <SiteCamera />
            <div className="mb-16 mt-8 gap-x-16 md:mb-20 md:mt-10 md:grid md:grid-cols-2 lg:gap-x-8">
              <h2 className="mb-6 text-balance text-3xl leading-tight lg:text-4xl lg:leading-tight">
                Revolutionizing Safety with Real-Time AI Detection
              </h2>
              <div>
                <p className="mb-4 max-w-[60ch] text-base leading-relaxed">
                  Integrate seamlessly into your existing systems for enhanced compliance and protection. Detect safety
                  equipment violations instantly with our end-to-end AI solution.
                </p>
                <p className="mb-8 max-w-[60ch] text-base leading-relaxed">
                  SafetyAI looks at the live picture, finds each person in it and checks for a hard hat, a mask and a safety
                  vest. Anything missing is outlined in red on the video, and the alert bar tells you how many people it
                  affects.
                </p>
                <Link href="/dashboard" className={primaryButton}>Open Control Room</Link>
              </div>
            </div>
          </section>          <section className="mb-16 gap-x-8 md:mb-20 md:grid md:grid-cols-2">
            <h2 className="mb-6 text-balance text-3xl font-bold leading-tight tracking-tighter lg:text-4xl lg:leading-tight">
              Nobody can watch every worker all day
            </h2>
            <div className="max-w-[60ch] space-y-4 text-base leading-relaxed">
              <p>
                On a busy site, people come and go, gear comes off during a break and does not always go back on. A supervisor
                doing rounds sees one area at a time, and a wall of camera screens is hard to concentrate on for hours.
              </p>
              <p>
                SafetyAI keeps looking at the same spot without getting tired or distracted. It does the repetitive part,
                checking each person again and again, so your safety team can spend its time talking to people and fixing the
                cause.
              </p>
              <p>
                Use it at a site entrance, around machinery, in a workshop or anywhere else protective gear is required and a
                camera has a clear view.
              </p>
            </div>
          </section>

          <section id="features" className="scroll-mt-8">
            <h2 className="mb-4 text-4xl font-bold leading-tight tracking-tighter md:text-5xl">Powerful Features</h2>
            <p className="mb-10 max-w-[65ch] text-base leading-relaxed">
              Advanced AI capabilities designed for industrial safety compliance. Each one is built around a simple job: notice
              missing gear early and make it obvious to the person who can act on it.
            </p>
            <div className="mb-16 grid grid-cols-1 gap-y-16 md:mb-20 md:grid-cols-2 md:gap-x-10 md:gap-y-14">
              <Feature
                className="md:col-span-2"
                title="Real-Time Detection"
                coverClass="bg-[#005387] px-4 py-8 md:py-10"
                cover={
                  <div className="flex gap-6 sm:gap-14 lg:gap-24">
                    <MandatorySign label="Hard hat">
                      <path d="M24 64Q24 58 31 58 33 30 54 27V46H66V27Q87 30 89 58 96 58 96 64V68H24Z" />
                      <path d="M36 74H84Q82 98 60 98T36 74Z" />
                    </MandatorySign>
                    <MandatorySign label="Mask">
                      <path d="M34 54Q34 22 60 22T86 54Z" />
                      <path d="M34 60Q60 50 86 60V76Q80 98 60 98T34 76ZM44 69V73H76V69ZM46 80V84H74V80Z" fillRule="evenodd" />
                      <path d="M22 54L34 62V68L20 59ZM98 54L86 62V68L100 59Z" />
                    </MandatorySign>
                    <MandatorySign label="Safety vest">
                      <path d="M36 26L50 22 58 46V98H32V56Q40 44 36 26ZM84 26L70 22 62 46V98H88V56Q80 44 84 26Z" />
                      <path d="M32 66H58V73H32ZM62 66H88V73H62ZM32 81H58V88H32ZM62 81H88V88H62Z" fill="#005387" />
                    </MandatorySign>
                  </div>
                }
              >
                Instantly detect safety equipment like hardhats, masks, and safety vests using advanced computer vision.
                Every item found gets a labelled box on the video, with a score showing how sure the system is. Green means
                the item is there and red means it is missing, so you can see exactly what was flagged and on whom.
              </Feature>
              <Feature
                title="Seamless Integration"
                coverClass="h-48 bg-[#F9A800] text-black"
                cover={<AlertTriangle className="h-2/3 w-2/3" />}
              >
                Easy API integration with existing security systems, CCTV networks, and enterprise software through a REST API and a live WebSocket connection. Your own software can add or remove cameras, show the marked-up pictures and
                read the live status of every camera, so alerts can appear in the tools your team already uses.
              </Feature>
              <Feature
                title="Compliance Assurance"
                coverClass="h-48 bg-[#237F52] text-white"
                cover={<ClipboardCheck className="h-2/3 w-2/3" />}
              >
                Helps safety teams spot missing gear as it happens, with live counts of people who need attention. For every camera you see how many people are in view and how many are missing gear, updated the moment it changes,
                plus a list of alerts showing when and where each one happened.
              </Feature>
            </div>
          </section>
        </div>

        <section className="bg-neutral-900 text-white">
          <div className="container mx-auto max-w-6xl px-5 py-14 md:py-20">
            <h2 className="mb-4 text-4xl font-bold leading-tight tracking-tighter md:text-5xl">One colour tells you</h2>
            <p className="mb-10 max-w-[60ch] text-base leading-relaxed text-neutral-300">
              The bar under each camera changes colour with the situation, so you can read it from across the room. There are no menus to open and no charts to interpret. Put the control room on a
              screen in the site office and a glance at the wall is enough.
            </p>
            <ul className="flex flex-col gap-4">
              {alerts.map(({ bar, title, text }) => (
                <li key={title} className="grid items-center gap-x-10 gap-y-3 md:grid-cols-2">
                  <p className={`rounded-lg px-5 py-4 text-xl font-bold tracking-tight md:text-2xl ${bar}`}>{title}</p>
                  <p className="mb-4 text-base leading-relaxed md:mb-0">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="cameras" className="container mx-auto max-w-6xl scroll-mt-4 px-5 py-14 md:py-20">
          <h2 className="mb-4 text-4xl font-bold leading-tight tracking-tighter md:text-5xl">Every location, every camera</h2>
          <p className="mb-10 max-w-[65ch] text-base leading-relaxed">
            The control room is laid out like the CCTV systems site teams already use. There is no special hardware to buy. For the best results, place each
            camera where heads and upper bodies are clearly visible and the light is good.
          </p>
          <ul className="grid gap-10 md:grid-cols-3">
            {cameras.map(({ icon: Icon, title, text }) => (
              <li key={title} className="border-t-4 border-[#F9A800] pt-5">
                <Icon className="mb-4 h-10 w-10" aria-hidden="true" />
                <h3 className="mb-2 text-2xl leading-snug">{title}</h3>
                <p className="text-base leading-relaxed">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="border-t border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900">
          <dl className="container mx-auto max-w-6xl grid grid-cols-1 gap-x-6 gap-y-8 px-5 py-12 sm:grid-cols-3">
            {stats.map(([value, label]) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="text-base text-neutral-600 dark:text-neutral-300">{label}</dt>
                <dd className="text-3xl font-bold tracking-tighter lg:text-4xl">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="questions" className="scroll-mt-4 border-t border-neutral-200 dark:border-neutral-800">
          <div className="container mx-auto grid max-w-6xl gap-x-10 gap-y-8 px-5 py-14 md:grid-cols-[1fr_2fr] md:py-20">
            <div>
              <h2 className="text-4xl font-bold leading-tight tracking-tighter">Common questions</h2>
              <p className="mt-4 max-w-[40ch] text-base leading-relaxed">
                Short answers about what SafetyAI does, what it needs and where its limits are.
              </p>
            </div>
            <div>
              {questions.map(([question, answer]) => (
                <details key={question} className="group border-b border-neutral-200 first:border-t dark:border-neutral-800">
                  <summary className={`flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-xl [&::-webkit-details-marker]:hidden ${focus}`}>
                    {question}
                    <Plus className="h-5 w-5 shrink-0 transition-transform group-open:rotate-45" aria-hidden="true" />
                  </summary>
                  <p className="max-w-[65ch] pb-5 text-base leading-relaxed">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-neutral-200 dark:border-neutral-800">
        <div className="container mx-auto max-w-6xl px-5">
          <div className="flex flex-col gap-10 py-14 lg:flex-row lg:items-center lg:justify-between lg:py-16">
            <div className="max-w-2xl">
              <h2 className="max-w-2xl text-balance text-3xl font-bold leading-tight tracking-tighter lg:text-4xl lg:leading-tight">
                AI-powered safety detection for the modern workplace.
              </h2>
              <p className="mt-4 max-w-[55ch] text-base leading-relaxed">
                Open the control room, add a location and paste the RTSP link of a CCTV camera. You will see what it detects within a few seconds.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-5">
              <Link href="/dashboard" className={primaryButton}>Open Control Room</Link>
              <a href="https://github.com/AtharvaDeo101" target="_blank" rel="noopener noreferrer" className={`font-bold ${textLink}`}>
                View on GitHub
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}

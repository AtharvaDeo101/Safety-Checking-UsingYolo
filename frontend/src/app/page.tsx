import type { ReactNode } from "react"
import { GeistSans } from "geist/font/sans"
import { AlertTriangle, ClipboardCheck, Shield } from "lucide-react"
import Link from "next/link"
import { SiteCamera } from "@/components/site-camera"
import { focus, primaryButton, textLink } from "@/lib/styles"

/** Blue circle = "you must wear this", as on real site signage. */
function MandatorySign({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <svg viewBox="0 0 120 120" className="w-20 sm:w-32 lg:w-40" aria-hidden="true">
        <circle cx="60" cy="60" r="58" fill="#fff" />
        <circle cx="60" cy="60" r="53" fill="#005387" />
        <g fill="#fff">{children}</g>
      </svg>
      <span className="text-sm font-bold text-white sm:text-xl">{label}</span>
    </div>
  )
}

function Feature({ title, cover, coverClass, className, children }: { title: string; cover: ReactNode; coverClass: string; className?: string; children: ReactNode }) {
  return (
    <article className={className}>
      <div className={`mb-5 flex items-center justify-center rounded-lg ${coverClass}`}>{cover}</div>
      <h3 className="mb-3 text-3xl leading-snug">{title}</h3>
      <p className="max-w-[65ch] text-lg leading-relaxed">{children}</p>
    </article>
  )
}

const stats = [
  ["99.2%", "Detection Accuracy"],
  ["<100ms", "Response Time"],
  ["24/7", "Monitoring"],
  ["5+", "Deployments"],
]

export default function LandingPage() {
  return (
    <div className={`${GeistSans.className} min-h-screen bg-white text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50`}>
      <div className="hazard-stripe h-4" aria-hidden="true" />

      <header className="container mx-auto flex items-center justify-between px-5 py-5">
        <Link href="/" className={`flex items-center gap-2 text-xl font-bold ${focus}`}>
          <Shield className="h-7 w-7" />
          SafetyAI
        </Link>
        <nav className="flex items-center gap-6 font-medium">
          <a href="#features" className={`hidden md:inline ${textLink}`}>Features</a>
          <a href="#contact" className={`hidden md:inline ${textLink}`}>Contact</a>
          <Link href="/dashboard" className={`font-bold ${textLink}`}>Live Demo</Link>
        </nav>
      </header>

      <main>
        <div className="container mx-auto px-5">
          <section className="mb-10 mt-8 flex flex-col md:mt-12 md:flex-row md:items-center md:justify-between">
            <h1 className="text-6xl font-bold leading-tight tracking-tighter md:pr-8 md:text-8xl">Safety alert.</h1>
            <p className="mt-3 max-w-sm text-lg md:mt-5">
              AI-powered safety detection that watches your cameras and flags workers without the right gear.
            </p>
          </section>

          <section>
            <SiteCamera />
            <div className="mb-20 mt-10 gap-x-16 md:mb-28 md:mt-14 md:grid md:grid-cols-2 lg:gap-x-8">
              <h2 className="mb-6 text-balance text-4xl leading-tight lg:text-6xl lg:leading-tight">
                Revolutionizing Safety with Real-Time AI Detection
              </h2>
              <div>
                <p className="mb-8 max-w-[60ch] text-lg leading-relaxed">
                  Integrate seamlessly into your existing systems for enhanced compliance and protection. Detect safety
                  equipment violations instantly with our end-to-end AI solution.
                </p>
                <Link href="/dashboard" className={primaryButton}>View Live Demo</Link>
              </div>
            </div>
          </section>

          <section id="features" className="scroll-mt-8">
            <h2 className="mb-4 text-5xl font-bold leading-tight tracking-tighter md:text-7xl">Powerful Features</h2>
            <p className="mb-10 text-lg">Advanced AI capabilities designed for industrial safety compliance</p>
            <div className="mb-24 grid grid-cols-1 gap-y-16 md:mb-32 md:grid-cols-2 md:gap-x-16 md:gap-y-20">
              <Feature
                className="md:col-span-2"
                title="Real-Time Detection"
                coverClass="bg-[#005387] px-4 py-12 md:py-16"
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
                Instantly detect safety equipment like hardhats, masks, and safety vests with 99.2% accuracy using advanced
                computer vision.
              </Feature>
              <Feature
                title="Seamless Integration"
                coverClass="aspect-video bg-[#F9A800] text-black"
                cover={<AlertTriangle className="h-2/3 w-2/3" />}
              >
                Easy API integration with existing security systems, CCTV networks, and enterprise software through RESTful
                APIs.
              </Feature>
              <Feature
                title="Compliance Assurance"
                coverClass="aspect-video bg-[#237F52] text-white"
                cover={<ClipboardCheck className="h-2/3 w-2/3" />}
              >
                Meet OSHA, ISO 45001, and industry-specific safety standards with automated reporting and audit trails.
              </Feature>
            </div>
          </section>

        </div>

        <section className="border-t border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900">
          <dl className="container mx-auto grid grid-cols-2 gap-x-6 gap-y-10 px-5 py-16 lg:grid-cols-4">
            {stats.map(([value, label]) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="text-lg text-neutral-600 dark:text-neutral-300">{label}</dt>
                <dd className="text-4xl font-bold tracking-tighter lg:text-5xl">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer id="contact" className="border-t border-neutral-200 dark:border-neutral-800">
        <div className="container mx-auto px-5">
          <div className="flex flex-col gap-10 py-20 lg:flex-row lg:items-center lg:justify-between lg:py-28">
            <h2 className="max-w-2xl text-balance text-4xl font-bold leading-tight tracking-tighter lg:text-5xl lg:leading-tight">
              AI-powered safety detection for the modern workplace.
            </h2>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-5">
              <Link href="/dashboard" className={primaryButton}>View Live Demo</Link>
              <a href="https://github.com/AtharvaDeo101" target="_blank" rel="noopener noreferrer" className={`font-bold ${textLink}`}>
                View on GitHub
              </a>
            </div>
          </div>
          <div className="flex flex-col gap-3 border-t border-neutral-200 py-8 dark:border-neutral-800 md:flex-row md:justify-between">
            <p>© 2024 SafetyAI. All rights reserved.</p>
            <p>Pune, India</p>
            <a href="mailto:atharva20051@gmail.com" className={textLink}>atharva20051@gmail.com</a>
          </div>
        </div>
      </footer>
    </div>
  )
}

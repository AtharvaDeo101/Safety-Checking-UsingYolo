// Illustrated camera view for the landing page. It is a drawing, not live output.

const OK = "#1B7A48"
const MISSING = "#C8102E"

function Worker({ x, skin, trousers, helmet = true }: { x: number; skin: string; trousers: string; helmet?: boolean }) {
  return (
    <g transform={`translate(${x} 630)`}>
      <ellipse cx="0" cy="2" rx="92" ry="12" fill="#000" opacity=".18" />
      {/* legs and boots */}
      <path d="M-44-170H44L50-14H10L0-120-10-14H-50Z" fill={trousers} />
      <path d="M-58-16H-8V0H-64Q-66-12-58-16ZM58-16H8V0H64Q66-12 58-16Z" fill="#2A211C" />
      {/* arms */}
      <path d="M-50-304Q-84-290-84-220L-78-160M50-304Q84-290 84-220L78-160" stroke="#39506B" strokeWidth="30" strokeLinecap="round" fill="none" />
      <circle cx="-78" cy="-150" r="15" fill={skin} />
      <circle cx="78" cy="-150" r="15" fill={skin} />
      {/* torso and vest */}
      <path d="M-58-300Q-54-322-22-324H22Q54-322 58-300L52-158H-52Z" fill="#39506B" />
      <path d="M-50-318L-16-324 0-280 16-324 50-318 54-158H-54Z" fill="#FF6A13" />
      <path d="M-53-222H53V-202H-53ZM-38-320H-22V-222H-38ZM22-320H38V-222H22Z" fill="#F4F1B8" />
      {/* head */}
      <rect x="-13" y="-344" width="26" height="28" fill={skin} />
      <ellipse cx="0" cy="-372" rx="33" ry="39" fill={skin} />
      <path d="M-30-368Q0-378 30-368V-352Q22-330 0-330T-30-352Z" fill="#F5F8FA" />
      <circle cx="-12" cy="-384" r="4" fill="#222" />
      <circle cx="12" cy="-384" r="4" fill="#222" />
      {helmet ? (
        <path d="M-50-392Q-50-400-40-400-38-442 0-444 38-442 40-400 50-400 50-392Z" fill="#F9B000" />
      ) : (
        <path d="M-34-378Q-42-420 0-420T34-378Q26-400 0-400T-34-378Z" fill="#2B1B14" />
      )}
    </g>
  )
}

function Detection({ x, y, w, h, label, color, className }: { x: number; y: number; w: number; h: number; label: string; color: string; className?: string }) {
  return (
    <g className={className}>
      <rect x={x} y={y} width={w} height={h} fill="none" stroke={color} strokeWidth="6" />
      <rect x={x - 3} y={y - 44} width={label.length * 15.5 + 26} height="44" fill={color} />
      <text x={x + 11} y={y - 13} fontSize="28" fontWeight="600" fill="#fff">
        {label}
      </text>
    </g>
  )
}

export function SiteCamera() {
  return (
    <figure>
      <div className="overflow-hidden rounded-lg border-4 border-[#C8102E]">
        <svg
          viewBox="0 0 1500 700"
          preserveAspectRatio="xMidYMid slice"
          className="block h-[50vh] max-h-[620px] min-h-[320px] w-full"
          role="img"
          aria-label="Illustrated camera view of a construction site. Two workers are wearing full safety gear. The worker in the middle is outlined in red because their hard hat is missing."
        >
          <rect width="1500" height="700" fill="#C9DDE6" />
          {/* tower crane */}
          <g stroke="#D99400" strokeWidth="9" fill="none">
            <path d="M1290 560V70M1330 560V70M1290 70H1330M1010 92H1450M1010 92L1310 30 1450 92M1290 130L1330 180 1290 230 1330 280 1290 330 1330 380 1290 430 1330 480 1290 530" />
            <path d="M1080 92V215" stroke="#50606A" strokeWidth="4" />
          </g>
          <rect x="1035" y="215" width="90" height="26" fill="#8C5A3C" />
          {/* building frame */}
          <g fill="#8EA5B1">
            <path d="M60 150H640V172H60ZM60 290H640V312H60ZM60 430H640V452H60Z" />
            <path d="M80 100H102V580H80ZM260 100H282V580H260ZM440 100H462V580H440ZM610 100H632V580H610Z" />
          </g>
          <path d="M0 560H1500V700H0Z" fill="#B9A58A" />
          <path d="M0 560H1500V572H0Z" fill="#9C8A70" />
          {/* cones */}
          {[560, 985].map((x) => (
            <g key={x} transform={`translate(${x} 640)`}>
              <path d="M-12-84H12L32-8H-32Z" fill="#F15A22" />
              <path d="M-21-52H21L26-32H-26Z" fill="#fff" />
              <path d="M-44-8H44V4H-44Z" fill="#C9430F" />
            </g>
          ))}
          <Worker x={350} skin="#8D5A3B" trousers="#2F3B45" />
          <Worker x={1170} skin="#E0AC82" trousers="#4A4238" />
          <Worker x={760} skin="#B97A50" trousers="#26384D" helmet={false} />

          <Detection x={240} y={172} w={220} h={470} label="Safety gear on" color={OK} />
          <Detection x={1060} y={172} w={220} h={470} label="Safety gear on" color={OK} />
          <Detection x={645} y={172} w={230} h={470} label="No hard hat" color={MISSING} className="alert-flash" />
        </svg>
        <div className="flex flex-col gap-1 bg-[#C8102E] px-5 py-4 text-white sm:flex-row sm:items-center sm:justify-between">
          <p className="text-2xl font-bold tracking-tight md:text-3xl">Hard hat missing</p>
          <p className="text-base md:text-lg">1 of 3 workers needs attention</p>
        </div>
      </div>
      <figcaption className="mt-3 text-sm text-neutral-600 dark:text-neutral-400">
        Illustration of a detection. Open the live demo to run it on your own camera.
      </figcaption>
    </figure>
  )
}

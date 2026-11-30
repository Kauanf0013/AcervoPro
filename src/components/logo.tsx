import Link from 'next/link'

interface LogoProps {
  href?: string
  light?: boolean
}

export function Logo({ href = '/', light = false }: LogoProps) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 select-none">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#3F4E3C] shadow-sm ring-1 ring-black/10">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-5 w-5"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M4 5.5C4 4.67157 4.67157 4 5.5 4H11V20H5.5C4.67157 20 4 19.3284 4 18.5V5.5Z"
            fill="#FFFFFF"
          />
          <path
            d="M13 4H18.5C19.3284 4 20 4.67157 20 5.5V18.5C20 19.3284 19.3284 20 18.5 20H13V4Z"
            fill="#2563EB"
          />
        </svg>
      </div>
      <span
        className={`text-xl font-bold tracking-tight ${
          light ? 'text-white' : 'text-[#3F4E3C]'
        }`}
      >
        Acervo<span className="text-[#2563EB]">Pro</span>
      </span>
    </Link>
  )
}

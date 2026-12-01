interface LogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
  subtitle?: string;
  [key: string]: unknown;
}

export function Logo({ size = "sm", className = "", subtitle }: LogoProps) {
  const isLarge = size === "lg";

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <div
        className={`flex items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-200 ${
          isLarge ? "h-14 w-14" : "h-10 w-10"
        }`}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={isLarge ? "h-8 w-8" : "h-5 w-5"}
        >
          <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
          <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
          <path d="M12 7v4" />
        </svg>
      </div>

      <div className="flex flex-col">
        <span
          className={`font-extrabold tracking-tight text-slate-900 leading-none ${
            isLarge ? "text-3xl sm:text-4xl" : "text-xl"
          }`}
        >
          Acervo<span className="text-indigo-600">Pro</span>
        </span>
        {(isLarge || subtitle) && (
          <span className="mt-1 text-xs font-medium uppercase tracking-widest text-indigo-600">
            {subtitle || "Plataforma Acadêmica Inteligente"}
          </span>
        )}
      </div>
    </div>
  );
}

export default Logo;
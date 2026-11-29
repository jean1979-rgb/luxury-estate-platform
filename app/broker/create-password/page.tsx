import Link from "next/link";

export const dynamic = "force-dynamic";

export default function CreatePasswordPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-950 px-6 py-12 text-white">
      <section className="w-full max-w-xl rounded-3xl border border-white/10 bg-white/[0.03] p-8 sm:p-10">
        <p className="mb-6 text-xs uppercase tracking-[0.28em] text-[#b69a61]">
          Private Estates Mexico
        </p>

        <h1 className="text-3xl font-light">
          Procedimiento de registro actualizado
        </h1>

        <p className="mt-5 text-sm leading-7 text-white/65">
          La creacion de contrasena mediante este enlace
          ya no esta disponible.
        </p>

        <p className="mt-3 text-sm leading-7 text-white/65">
          Si ya tienes una cuenta o recibiste una invitacion
          anterior, contacta con administracion para recuperar
          tu acceso. No necesitas crear una cuenta duplicada.
        </p>

        <div className="mt-8 grid gap-3">
          <Link
            href="/broker/login"
            className="rounded-xl bg-[#b69a61] px-5 py-3 text-center text-sm font-medium text-black"
          >
            Ir al inicio de sesion
          </Link>

          <Link
            href="/broker/register"
            className="rounded-xl border border-white/15 px-5 py-3 text-center text-sm text-white/70"
          >
            Registrar una cuenta nueva
          </Link>
        </div>
      </section>
    </main>
  );
}

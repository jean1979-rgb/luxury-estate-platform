import Link from "next/link";
import RegisterBrokerForm from "@/components/auth/RegisterBrokerForm";

export default function BrokerRegisterPage() {
  return (
    <main className="min-h-screen bg-neutral-950 px-4 py-10 text-white sm:px-6 sm:py-16">
      <div className="mx-auto w-full max-w-3xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs uppercase tracking-[0.28em] text-[#b69a61]">
            Private Estates Mexico
          </p>

          <Link
            href="/"
            className="text-sm text-white/60 transition hover:text-white"
          >
            Volver al inicio
          </Link>
        </div>

        <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 shadow-2xl sm:p-9">
          <h1 className="text-3xl font-light sm:text-4xl">
            Crea tu cuenta profesional
          </h1>

          <p className="mb-8 mt-4 text-sm leading-7 text-white/60">
            Registrate en Private Estates Mexico y solicita
            acceso a las categorias en las que deseas operar.
          </p>

          <RegisterBrokerForm />

          <div className="mt-8 border-t border-white/10 pt-5 text-center text-sm text-white/50">
            Ya tienes una cuenta?{" "}
            <Link
              href="/broker/login"
              className="text-[#d4bd8b]"
            >
              Iniciar sesion
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}

import Link from "next/link";
import { Logo } from "@/components/logo";
import { buttonClass } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh content-center justify-items-start gap-6 bg-via px-6 py-16 sm:justify-items-center sm:text-center">
      <Logo />
      <h1 className="text-4xl sm:text-5xl">Essa página não existe</h1>
      <p className="max-w-[44ch] text-lg">O endereço pode ter mudado, ou a tarefa que você procurava já terminou.</p>
      <Link href="/app" className={buttonClass()}>
        Ver tarefas abertas
      </Link>
    </main>
  );
}

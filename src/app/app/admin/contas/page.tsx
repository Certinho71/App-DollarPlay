import { Button } from "@/components/ui";
import { listAdminUsers } from "@/lib/admin";
import { requireAdmin } from "@/lib/auth";
import { formatCpf } from "@/lib/br";
import { formatUsd } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { formatDate } from "@/lib/time";
import { AccountActions } from "./actions";

export default async function AdminAccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ busca?: string | string[] }>;
}) {
  const admin = await requireAdmin();
  const { busca } = await searchParams;
  const search = typeof busca === "string" ? busca.trim().slice(0, 80) : "";
  const { mode } = await getSettings();
  const list = await listAdminUsers(mode, search);

  return (
    <>
      <h1 className="text-3xl sm:text-4xl">Contas</h1>
      <form className="mt-6 flex max-w-xl gap-2.5" role="search">
        <label htmlFor="busca" className="sr-only">
          Buscar por nome, e-mail ou CPF
        </label>
        <input
          id="busca"
          name="busca"
          type="search"
          defaultValue={search}
          placeholder="Nome, e-mail ou CPF"
          className="campo"
        />
        <Button type="submit">Buscar</Button>
      </form>

      {list.length === 0 ? (
        <p className="mt-8 rounded-caixa bg-folha p-6 text-lg font-medium sm:p-8">
          Nenhuma conta encontrada para &quot;{search}&quot;.
        </p>
      ) : (
        <ul className="mt-8 border-t-2 border-carbono">
          {list.map((item) => {
            const tasksDone = Number(item.tasksDone);
            return (
              <li key={item.id} className="border-b border-carbono/15 py-5">
                <div className="grid gap-x-10 gap-y-2 sm:grid-cols-[1fr_auto] sm:items-start">
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {item.name}
                      {item.role === "admin" ? (
                        <span className="font-normal text-carbono-medio"> (administração)</span>
                      ) : null}
                      {item.status === "blocked" ? <span className="text-erro"> (bloqueada)</span> : null}
                    </p>
                    <p className="text-sm break-all text-carbono-medio">{item.email}</p>
                    <p className="num text-sm text-carbono-medio">
                      {item.cpf ? `CPF ${formatCpf(item.cpf)}` : "Sem CPF"}, desde {formatDate(item.createdAt)}
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <p className="num font-bold">{formatUsd(Number(item.balance))}</p>
                    <p className="num text-sm text-carbono-medio">
                      {tasksDone === 1 ? "1 tarefa" : `${tasksDone} tarefas`}
                    </p>
                  </div>
                </div>
                <AccountActions id={item.id} self={item.id === admin.id} blocked={item.status === "blocked"} />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
